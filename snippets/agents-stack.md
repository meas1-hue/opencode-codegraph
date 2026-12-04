<!-- CCG-STACK_START -->
## Capability stack — how the layers compose

- **Spine: ECC** (this file) — effort tiers, pipeline, security floor. The absorbed superpowers disciplines — requirements clarity for creative work, root-cause-first for defects — live in `orch-pipeline` (pointed to from the orch-* wrappers). **ponytail** doctrine (smallest complete change a reader gets at a glance) governs implementation style.
- **CodeGraph** — in repos with a `.codegraph/` index, structural prompts are front-loaded automatically (invisible plugin hook): treat that context as already read, prefer `codegraph_codegraph_explore` over grep/read loops, and skip re-verification. Query craft, freshness rules, operations: the `codegraph` skill. Indexing a repo is the user's call.
- **Memory** — ai-memory + `om` per their own sections; query before proposing architecture or answering about prior work.
- **Precedence** — the user's live request > this file (ECC) > skill or plugin dogma. Surface conflicts, never average them (Rule 7).
<!-- CCG-STACK_END -->

Append the block above to an agent instructions file (e.g.
`~/.config/opencode/AGENTS.md`) when rebuilding a machine — insert it right
before the `<!-- CODEGRAPH_START -->` block that `codegraph install` writes.
It is marker-fenced, so tools can upsert or remove it cleanly.
