# Tasks

## 1. Isolate the PR Analyst

- [ ] 1.1 Update `agents/pr-analyst.md` and `tests/triage-agent.test.ts` to require no skill inheritance or lookup. Verify the unchanged read-only tool list, focused retrieval, supplied-only mode, stale/offline rules and capture mismatch handling in the resource tests.
- [ ] 1.2 Require direct criteria in `skills/maglev-pr-triage/SKILL.md` and document caller duties in `README.md`. Check triage and investigation tests for direct assignments, no skill-path fallback, bounded delegation and unchanged parent authority.

## 2. Retire the standalone skill

- [ ] 2.1 Move compact snapshot enumeration and its safety and coverage caveats into triage. Adapt `tests/pr-data-integration.test.ts` to execute the example and verify all captured numbers and snapshot identity without histories.
- [ ] 2.2 Replace obsolete guidance in `extensions/index.ts` and `extensions/pr-response-budget.ts`. Exercise truncated responses including a zero-record prefix and verify recovery guidance, budgets and unrestricted focused retrieval.
- [ ] 2.3 Remove `skills/maglev-pr-data/SKILL.md`, update `README.md` and `AGENTS.md`, and verify isolated skill discovery finds triage but not the retired skill. Search active resources for obsolete instructions.

## 3. Verify integration

- [ ] 3.1 Run `npm test`, per-file `node --check` for extension, testdata and test TypeScript files, and `git diff --check`; resolve any regressions.
- [ ] 3.2 Verify isolated Pi extension loading and inspect registered tool guidance for fresh, skill-independent recovery instructions. Confirm `openspec validate make-pr-analyst-self-contained --strict` passes.
