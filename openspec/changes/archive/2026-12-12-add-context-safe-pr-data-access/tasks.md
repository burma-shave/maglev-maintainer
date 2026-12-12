# Tasks

## 1. Shared PR discovery

- [x] 1.1 Add `skills/maglev-pr-data/SKILL.md` with freshness, ownership, coverage, compact Bash/jq projections and focused follow-up guidance. Run examples against an isolated snapshot and verify all captured numbers appear without discussion bodies.
- [x] 1.2 Align package skill references, tool prompts and README with the snapshot-only exception. Check for conflicting prohibitions and verify durable state and delegation rules remain intact.

## 2. Bounded tool responses

- [x] 2.1 Implement shared request classification and serialization budgeting. Test exact and over-limit UTF-8 bytes and lines, complete prefixes, oversized first records and auxiliary metadata, and valid JSON including recovery notices.
- [x] 2.2 Integrate `maglev_pr_state_query` and update its tool documentation. Test caller limits alone and combined with output limits, missing PRs, warnings, pre-limit totals and unchanged focused applicability.
- [x] 2.3 Integrate `maglev_pr_load_metadata` and update its tool documentation. Test matched counts, missing numbers, snapshot identity and preservation of full focused facts.
- [x] 2.4 Document bulk compatibility and recovery in README. Verify both adapters against explicit and implicit all, needs-inference, multiple numbers, empty results and oversized single-number requests, checking text and details for omitted payloads.

## 3. Integration verification

- [x] 3.1 Run `npm test`, individual `node --check` checks for extension, fixture and test files, and `git diff --check`; resolve regressions.
- [x] 3.2 Load the package in isolated Pi with synthetic state. Verify skill discovery, compact enumeration and bounded bulk responses followed by successful single-PR retrieval without live GitHub access.
