---
name: codegraph
description: "Use CodeGraph before grep/read loops in any repo indexed with a .codegraph/ knowledge graph: how/where/trace/impact questions answered in one call — codegraph_codegraph_explore (native MCP tool) or `codegraph explore` from the shell. Covers query craft, the invisible front-load hook, freshness rules, and indexing. Use when locating code, tracing call paths, assessing change impact, or orienting in a large codebase."
---

# CodeGraph — pre-built code knowledge graph

## When

Any repo with a `.codegraph/` directory at its root (or an ancestor of where you
are working). If absent, use built-in tools — indexing is the user's decision;
never run `codegraph init` unprompted. If CodeGraph cannot answer (mid-rebuild,
timeout, a miss), fall back to built-ins, and only escalate to subagents, docs
or memory when both fail.

## Three channels, in preference order

1. **Auto front-load (invisible).** In indexed repos, every structural prompt
   ("how does X work", "where is Y", "what calls Z", "what breaks if…") is
   front-loaded before your first tool call by the `codegraph-hook` plugin — a
   `<codegraph_context>` block arrives as transient system input. **Treat it as
   already read. Do not re-grep or re-read to verify it** — it is the same
   payload the MCP tool returns.
2. **MCP tool** — `codegraph_codegraph_explore` (native, not hidden behind code
   mode). One call returns the relevant symbols' verbatim source grouped by
   file, the call paths between them (dynamic-dispatch hops included), and a
   blast-radius summary. Name files or symbols in the query to pull their
   current line-numbered source.
3. **Shell fallback** — `codegraph explore "<question>"` prints the identical
   payload. Granular verbs when you need one facet:
   `codegraph node <symbol|file>` · `query` · `callers` · `callees` ·
   `impact <symbol>` · `implementations` · `files` · `affected [files…]` ·
   `status`; all take `--json`.

## Query craft

- Name the thing: "who calls `toValidURL`?" or "renderer frame loop vk_exec_draw"
  beats "rendering".
- Flows: "how does a request reach the database?" — the call-path section is the
  answer; the blast radius tells you what to verify before editing.
- Reading a file: name it — the explore output includes current line-numbered
  source, the same shape the Read tool gives you.
- Other repos in one session: `projectPath` (MCP) or run from that repo (CLI).
  A path without an index returns guidance, not an error.

## Trust and freshness

- **Don't double-verify with grep** — that repeats the work the graph already did.
- After edits, watch for the `⚠️` staleness banner naming a file: read *that
  file* directly (the index catches up within ~2 s).
- `codegraph status` shows pending syncs, file/node counts, and when an index
  was built by an older version.
- Mid-rebuild, tools answer "rebuild in progress" — fall back to built-ins for
  that moment; nothing is broken.

## Indexing workflow (one time per repo)

```bash
codegraph init --local-only    # builds .codegraph/ (git-clean; ignores itself in git)
codegraph status               # verify: files, nodes, edges, pending sync
codegraph upgrade              # update the CLI; re-index projects built by older versions
codegraph uninit               # remove from a project
```

## Operations (operator-facing)

- Front-load hook kill switches: `CODEGRAPH_NO_PROMPT_HOOK=1` or
  `CODEGRAPH_PROMPT_HOOK=0` (plugin and CLI both honor them).
- Injection receipts: `~/.local/state/opencode/codegraph-hook.log` (one line
  per injection, rotates at 512 KB).
- Install / recover everything (CLI + MCP wiring + hook + this skill):
  `bash <(curl -fsSL https://raw.githubusercontent.com/meas1-hue/opencode-codegraph/main/install.sh)`
- Measured on this machine: no-op prompt 67 ms; structural cold ~0.4 s on a
  726-file repo; typical injection ~9.2k chars (upstream caps at 9,000 and
  bounds explore at 15 s — on timeout it injects nothing rather than delay).
