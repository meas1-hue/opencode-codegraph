<!-- CCG-STACK_START -->
## Capability stack — use things in this order

- **Understanding or locating code — stop at the first that answers:**
  1. **CodeGraph** (repo has a `.codegraph/` index): structural prompts are front-loaded automatically by the invisible hook — treat that context as already read and never re-grep it. If none arrived, call `codegraph_codegraph_explore`; shell fallback `codegraph explore`. Query craft, freshness rules, operations: the `codegraph` skill.
  2. **Built-ins** (no index, mid-rebuild, timeout, or the query missed): grep/glob/read — fast, always available.
  3. **Escalate only when 1–2 can't answer**: subagents (`code-explorer`, `planner`), `context7` docs, ai-memory/`om`. Never re-derive with a later rung what an earlier one already answered.
- **Methodology set** — ECC (this file) is the spine: effort tiers, pipeline, security floor. The absorbed superpowers disciplines — requirements clarity for creative work, root-cause-first for defects — live in `orch-pipeline`; ponytail (smallest complete change) governs implementation style.
- **Precedence** — the user's live request > this file (ECC) > skill or plugin dogma. Surface conflicts, never average them (Rule 7).
<!-- CCG-STACK_END -->

Append the block above to an agent instructions file (e.g.
`~/.config/opencode/AGENTS.md`) when rebuilding a machine — insert it right
before the `<!-- CODEGRAPH_START -->` block that `codegraph install` writes.
It is marker-fenced, so tools can upsert or remove it cleanly.
