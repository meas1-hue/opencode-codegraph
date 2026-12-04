# opencode-codegraph

Invisible [CodeGraph](https://github.com/colbymchenry/codegraph) context injection
for [OpenCode](https://opencode.ai) 2 — the Claude Code `UserPromptSubmit` prompt
hook, adapted to OpenCode's native V2 plugin hooks.

When a prompt asks *how something works*, *where something lives*, or *what a
change affects*, the agent gets the relevant source, the call paths between the
symbols, and a blast-radius summary front-loaded — before it picks its first
tool. Nothing is persisted or shown in the conversation: the context is
transient system input for one model call.

```
prompt admission ──▶ codegraph prompt-hook        upstream gating:
                     {prompt, cwd} on stdin       • structural keyword/token → full graph explore
                                                  • prose ↔ symbol segments → symbol list
                                                  • anything else          → silence (no-op)
     next model call ──▶ context hook ──▶ event.system.push({type:"text", text})
```

## What gets installed

| Piece | Where | Role |
|---|---|---|
| `codegraph` CLI | `~/.local/bin/codegraph` | index + explore engine (upstream project) |
| MCP server entry | `~/.config/opencode/opencode.json` → `mcp.servers.codegraph` | native `codegraph_codegraph_explore` tool in-session |
| Instructions block | `~/.config/opencode/AGENTS.md` (marker-fenced) | steers subagents + shell fallback (`codegraph explore`) |
| Hook plugin | `~/.config/opencode/plugins/codegraph-hook.ts` | **this repo** — the front-load adapter |
| CodeGraph skill | `~/.config/opencode/skills/codegraph/SKILL.md` | catalogue entry — query craft, freshness rules, operations |

## Requirements

- OpenCode 2.x (verified on v2.4.4). Uses only documented V2 plugin APIs:
  `ctx.session.hook("prompt")` and `ctx.session.hook("context")`.
- No extra dependencies — the plugin uses `node:child_process` and `node:fs`
  only; the loader compiles it in-process.
- The `codegraph` CLI (the installer below fetches it if missing).

## Install

From a clone:

```bash
git clone https://github.com/meas1-hue/opencode-codegraph
cd opencode-codegraph
./install.sh
```

Or standalone (fetches the plugin from this repo):

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/meas1-hue/opencode-codegraph/main/install.sh)
```

The script is idempotent — re-run it any time (after updates, regeneration of
agent configs, or a fresh machine). It never force-overwrites: a differing
existing plugin file is backed up to `codegraph-hook.ts.bak-<timestamp>` first.

Then index a repo once:

```bash
cd <repo>
codegraph init --local-only    # builds .codegraph/ (git-clean), auto-syncs on every edit
```

Nothing else to do afterwards: structural prompts in that repo get context,
everything else stays a no-op.

## Verified measurements

- Non-structural prompt: **67 ms** end-to-end, 0 bytes (clean no-op)
- Structural prompt, cold cache: **~0.4 s**, 9.2k chars injected — 726-file C++ repo
- End-to-end receipt: one line per injection in
  `~/.local/state/opencode/codegraph-hook.log`

Larger indexes take longer cold. Upstream bounds itself (15 s daemon wait
before it gives up) and the plugin caps the whole call at 20 s — timeout means
*no injection*, never a broken or delayed prompt beyond that. Once a session's
CodeGraph MCP server is warm, its daemon answers in memory and this gets much
faster.

## Controls

- **Kill switch**: `CODEGRAPH_NO_PROMPT_HOOK=1` (plugin and upstream CLI both
  honor it; `CODEGRAPH_PROMPT_HOOK=0` also works)
- **Drip log**: `~/.local/state/opencode/codegraph-hook.log` — one line per
  delivered injection, rotates at 512 KB
- **Telemetry**: upstream's; disable with `codegraph telemetry off` (this
  repo's scripts already pass `DO_NOT_TRACK=1` to the installer)

## Uninstall

```bash
rm ~/.config/opencode/plugins/codegraph-hook.ts   # this adapter
codegraph uninstall --keep-cli                    # MCP entry + AGENTS.md block
codegraph uninit                                  # per repo: remove .codegraph/
```

## Durability

Design notes for staying alive across updates:

- The plugin uses only documented OpenCode V2 hook APIs, and registration is
  guarded: if a future OpenCode changes the API, the plugin idles and logs one
  line instead of breaking the location's plugin load.
- It is a flat file in `~/.config/opencode/plugins/` — the load pattern
  OpenCode discovers automatically and live-reloads on save; no config entry
  can rot.
- The `codegraph` skill ships in this repo and installs beside your other
  skills (the `skills.paths` directory), so the catalogue entry survives a
  rebuild of the machine too.
- If agent-config tooling ever regenerates `AGENTS.md`, the CodeGraph block
  self-heals via the installer, and the machine-specific capability-stack
  section can be re-appended from [`snippets/agents-stack.md`](snippets/agents-stack.md).
  The full `AGENTS.md` it belongs to, plus the config overlay that survives ECC
  rewrites, lives in the companion repo `meas1-hue/opencode-agent-stack` (private).
- The wire contract is upstream's `codegraph prompt-hook` — the *same* hook
  Claude Code and Codex CLI consume, so it evolves with the upstream project.
- Recovery from any state: re-run `install.sh`. If agent config tooling ever
  rewrites `AGENTS.md`, the marker-fenced block is re-added by
  `codegraph install --target=opencode --yes` (step 2 of the installer).
- Every installer step is surgical: the MCP entry uses upstream's
  comment-preserving JSONC editor, and this repo's script only ever writes its
  own plugin file (with backup).

## Conflicts

- Unique plugin id (`codegraph-hook`); touches no other plugin's state.
- Never mutates session text — injection is transient system context, so it
  cannot collide with input-transforming plugins (e.g. memory or
  system-prompt plugins). It composes: both simply push system parts.
- Subagent (child) sessions are skipped on purpose — they ride the AGENTS.md
  instructions block instead, matching how Claude Code scopes its hook.
- If upstream CodeGraph ever ships its own OpenCode prompt hook, remove this
  plugin to avoid double injection (`codegraph uninstall` does not know about
  this repo's file).

## License

MIT — see [LICENSE](LICENSE).
