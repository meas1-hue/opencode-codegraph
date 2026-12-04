// CodeGraph front-load for OpenCode 2 — the Claude Code `UserPromptSubmit`
// prompt hook, adapted to OpenCode's V2 hook surface.
//
// Source of truth: https://github.com/meas1-hue/opencode-codegraph
// (installed copy: ~/.config/opencode/plugins/codegraph-hook.ts)
//
// Claude Code pipes the user's prompt to `codegraph prompt-hook` and appends
// its stdout (a `<codegraph_context>` block, or nothing) to the agent's
// context. OpenCode has no external prompt hook, so this plugin runs the same
// flow in-process, invisibly — nothing here is persisted or shown to the user:
//
//   prompt admission -> start `codegraph prompt-hook` ({prompt,cwd} JSON on
//                       stdin; upstream gates, explores, prints or stays silent)
//   next model call  -> the "context" hook consumes the result once and pushes
//                       it as transient system context
//
// Upstream owns the policy: structural gating, the daemon fast path, the 9,000
// character cap, and its kill switches. Every failure path here is a silent
// no-op — the hook must never break a prompt or delay one beyond its timeout.
//
// Installed as a flat file in ~/.config/opencode/plugins/ because that is the
// load pattern verified on this server (see ecc.js for the same note).

import type { Plugin } from "@opencode/plugin";
import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** Upstream waits at most 15 s on the daemon; this bounds everything after that. */
const EXEC_TIMEOUT_MS = 20_000;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;

const CodeGraphHook: Plugin.Plugin = {
  id: "codegraph-hook",
  setup: async (ctx) => {
    const directory = ctx.location.directory;
    if (!directory) return;
    // The same kill switches the upstream CLI and its installer honor.
    if (process.env.CODEGRAPH_NO_PROMPT_HOOK === "1" || process.env.CODEGRAPH_PROMPT_HOOK === "0") return;

    const installed = join(homedir(), ".local", "bin", "codegraph");
    const cli = existsSync(installed) ? installed : "codegraph";

    // The server's stdout is /dev/null, so the hook keeps its own quiet drip
    // log next to the service state. One line per delivered injection; it
    // rotates at 512 KB and never throws.
    const stateDir = join(homedir(), ".local", "state", "opencode");
    const logPath = join(stateDir, "codegraph-hook.log");
    const logLine = (line: string) => {
      try {
        mkdirSync(stateDir, { recursive: true });
        try {
          if (statSync(logPath).size > 512 * 1024) renameSync(logPath, logPath + ".old");
        } catch {}
        appendFileSync(logPath, `${new Date().toISOString()} ${line}\n`);
      } catch {}
    };

    const sessions = new Map<string, Promise<unknown>>();
    const pending = new Map<string, Promise<string | null>>();
    let warnedMissingCli = false;

    // Read the session once and cache it, as the other location-owned plugins do.
    const sessionInfo = (id: string) => {
      let existing = sessions.get(id);
      if (!existing) {
        existing = ctx.session.get({ sessionID: id }).catch(() => undefined);
        sessions.set(id, existing);
        existing.catch(() => sessions.delete(id));
      }
      return existing;
    };

    // An index may sit at the repo root above the session's directory.
    const indexed = (from: string): boolean => {
      for (let d = from; ; ) {
        if (existsSync(join(d, ".codegraph"))) return true;
        const up = dirname(d);
        if (up === d) return false;
        d = up;
      }
    };

    const frontload = (prompt: string, cwd: string): Promise<string | null> =>
      new Promise((resolve) => {
        let child;
        try {
          child = execFile(
            cli,
            ["prompt-hook"],
            { cwd, timeout: EXEC_TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES },
            (error, stdout) => {
              if (error && (error as NodeJS.ErrnoException).code === "ENOENT" && !warnedMissingCli) {
                warnedMissingCli = true;
                logLine("codegraph CLI not found — hook stays idle until it is installed");
                console.warn("[codegraph-hook] codegraph CLI not found — hook stays idle until it is installed");
              }
              const text = typeof stdout === "string" ? stdout.trim() : "";
              resolve(error || !text ? null : text);
            },
          );
        } catch {
          resolve(null);
          return;
        }
        // The CLI reads {prompt, cwd} JSON on stdin until EOF. It can exit
        // before reading (kill-switch, TTY guards) — never bubble that up.
        child.stdin?.on("error", () => {});
        child.stdin?.end(JSON.stringify({ prompt, cwd }));
      });

    // Registered inside a guard: if a future OpenCode changes this API, the
    // plugin idles and says so instead of failing the location's plugin load.
    try {
      await ctx.session.hook("prompt", async (event) => {
        try {
          if (!event.prompt.text) return;
          const session = (await sessionInfo(event.sessionID)) as
            | { parentID?: string | null; location?: { directory?: string } }
            | undefined;
          if (!session) return;
          if (session.location?.directory !== directory) return; // another location owns it
          if (session.parentID) return; // subagents read the AGENTS.md block instead
          if (!indexed(directory)) return;
          // shortcut: a second prompt admitted before the first model call
          // replaces the pending entry — the newer prompt's context wins, which
          // is what the next model call answers. Queue instead if that matters.
          pending.set(event.sessionID, frontload(event.prompt.text, directory));
        } catch {
          // admission must not fail because of us
        }
      });

      await ctx.session.hook("context", async (event) => {
        try {
          const inflight = pending.get(event.sessionID);
          if (!inflight) return;
          pending.delete(event.sessionID); // one shot per user prompt, first model call only
          const text = await inflight;
          if (text) {
            event.system.push({ type: "text", text });
            logLine(`injected ${text.length} chars (${event.sessionID})`);
          }
        } catch {
          // additive context only; absence is a valid outcome
        }
      });
    } catch (error) {
      logLine(`hook registration failed (${String(error)}) — plugin idle until updated for this OpenCode API`);
      return;
    }

    return () => {
      sessions.clear();
      pending.clear();
    };
  },
};

export default CodeGraphHook;
