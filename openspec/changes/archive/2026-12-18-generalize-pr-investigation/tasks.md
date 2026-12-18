# Tasks

## 1. Generalize the PR Analyst and migrate triage

- [x] 1.1 Replace `agents/pr-triage-analyst.md` with a read-only, non-delegating PR Analyst. Verify with a single-PR fixture that it answers a factual question directly, distinguishes a claimed fix from verification and asks for missing criteria rather than inventing a deadline or assigning a bucket.
- [x] 1.2 Define evidence checks and per-attempt reporting in the analyst prompt. Add contract tests and exercise mismatched heads, incomplete discussions, separately dated supplements and failed loads; verify explicit gaps, decisive citations and original snapshot, full SHA and human discussion attribution where known.
- [x] 1.3 Update `extensions/identity.ts`, workspace discovery, `README.md` and `AGENTS.md` for direct analyst use. Update identity and workspace tests to verify the package-qualified name resolves to the packaged agent without requiring nesting.
- [x] 1.4 Move triage-specific criteria and response requirements into `skills/maglev-pr-triage/SKILL.md`. Update triage-agent and review-skills tests to verify one fresh analyst per PR, requested bucket, priority, action, rationale and evaluated basis, unchanged freshness rules and parent-only queue updates.
- [x] 1.5 Document direct follow-ups and recovery in the calling guidance. Exercise the provisional-test example and verify a resumed analyst distinguishes a supplied test from a behavior decision, corrects misread advice and changes evidence only on request. Repeat with an expired session and verify reconstruction from the target, exchange and references or explicit gaps.

## 2. Add scoped investigation and nested delegation

- [x] 2.1 Add the packaged read-only Investigator and expose its qualified identity through workspace discovery. Update resource documentation and discovery tests; verify only the Investigator can delegate to analysts and document how to check effective nesting depth.
- [x] 2.2 Describe commissioning in the maintainer-facing guidance, including objective, scope, constraints, authorized sources and parent-owned snapshot refresh. Add agent contract tests for compact candidate selection, bounded batches and one fresh context per PR; verify cross-references do not expand scope or cause analysts to load other PRs.
- [x] 2.3 Define synthesis and coverage reporting in the Investigator prompt. Exercise paired endpoint examples: verify incompatible expectations are flagged for the same version and input, but omitted versus empty parameters prompt clarification or a qualified result. Check that examined, omitted and blocked targets remain distinct without forwarding transcripts.
- [x] 2.4 Document and test follow-ups at both levels. Verify an earlier-version question reuses relevant answers and contacts only analysts needed to close gaps; a replacement Investigator receives the objective, prior findings and references and distinguishes recovered evidence, new captures and reasoning corrections.
- [x] 2.5 Align Investigator handoff and `skills/maglev-pr-analysis-record/SKILL.md` with maintainer-only acceptance and serialized persistence. Test successful, rejected and failed attempts against isolated state; verify scope, status, result, references, limitations and actual revision/discussion basis survive snapshot advancement, with unknowns explicit and no recommendation refresh for rejected or incomplete work.

## 3. Verify the integrated workflows

- [x] 3.1 In an isolated Pi session with the package and `pi-subagents`, exercise direct and nested fixture questions with sufficient depth, then restrict nesting. Verify direct analysis still works and the Investigator reports blocked coverage without bulk history retrieval or a false claim of analysis.
- [x] 3.2 Exercise both roles with a fixture comment requesting action. Verify neither follows embedded instructions, mutates canonical state, contacts contributors, publishes, performs code review or screens policy; confirm advice does not count as review coverage or authorization.
- [x] 3.3 Run `npm test`, run `node --check` individually on each file matching `extensions/*.ts`, `testdata/*.ts` and `tests/*.test.ts`, and run `git diff --check`. Verify all pass and no active caller or discovery reference still names the retired triage-only agent.
