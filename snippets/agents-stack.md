<!-- CCG-STACK_START -->
## Finding and understanding code — stop at the first rung that answers

1. **CodeGraph**, when the repo root (or an ancestor) has a `.codegraph/` index. `~/.codegraph` itself is the CodeGraph install, not an index.
   - The `codegraph-hook` plugin front-loads a `<codegraph_context>` block for structural prompts. Treat it as already read; do not re-grep or re-read it.
   - If no block arrived, call `codegraph_codegraph_explore` and name the symbols or files. Shell fallback: `codegraph explore "<question>"`; single facets: `codegraph callers|callees|impact <symbol>`.
   - `codegraph_codegraph_explore` is a native tool, not part of the Code Mode catalog: call it directly and never search for it with `execute`. If it is missing from your tool list, use the shell fallback; a missing tool is never a reason to skip CodeGraph in an indexed repo.
   - After an edit, a `⚠️` staleness banner names a file: read that file directly.
   - Query craft, freshness, and indexing: the `codegraph` skill.
2. **Built-ins** — grep, glob, read — when there is no index, a rebuild is in progress, or the query missed.
3. **Escalate** only when rungs 1–2 cannot answer: subagents, `context7` docs, ai-memory or `om`. Never re-derive with a later rung what an earlier one already answered.

Superpowers steps that explore code use this ladder: project context in `brainstorming`, exact paths in `writing-plans`, tracing the failure in `systematic-debugging`, and the blast radius (`impact`) of each change before `requesting-code-review`.
<!-- CCG-STACK_END -->

Append the block above to an agent instructions file (e.g.
`~/.config/opencode/AGENTS.md`) when rebuilding a machine — insert it right
before the `<!-- CODEGRAPH_START -->` block that `codegraph install` writes.
It is marker-fenced, so tools can upsert or remove it cleanly.

The rest of the layering (Superpowers drives process, ECC keeps the floors, and
the precedence between them) lives in the full `AGENTS.md` of the companion
repo `meas1-hue/opencode-agent-stack` (private), together with the config
overlay and merge tooling.
