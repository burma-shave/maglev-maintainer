# Proposal

## Why

Repeated policy triage currently has no common issue/PR checkpoint for avoiding reassessment of unchanged targets. A small shared policy interface and timestamp-based progress mechanism can reduce redundant analyst work now, without committing to the richer assessment framework discussed in the council.

## What Changes

- Define a minimal policy contract with a stable, unique `policy_id` and nonempty, duplicate-free `applicability` list, initially supporting `issue` and `pr`. Policy instances and progress tracking independently depend on this interface.
- Add a packaged `maglev-policy-authoring` skill teaching the contract, with examples and guidance separating policy rules from triage orchestration.
- Add tool-owned checkpoints keyed by repository, target type, number and policy ID. Compare the target's assessed GitHub `updatedAt` against the current supplied timestamp to decide whether to skip redundant assessment.
- Advance progress only after completed, parent-accepted assessments and required outcome/history saves; retain the evaluated timestamp rather than substituting save-time facts. Failures and incomplete attempts do not advance progress.
- Require valid contract declarations for tracked triage; do not infer IDs from skill names or add compatibility fallbacks. Provide force reassessment and explicit checkpoint reset for policy changes.
- Preserve existing PR queue freshness, analysis-history and pending-work responsibilities. Checkpoint matches are best-effort skip hints, not evidence-complete review coverage or authorization to act.

## Capabilities

### New Capabilities

- `triage-policy-contract`: Minimal shared policy identity/target-applicability interface and policy-authoring guidance.
- `policy-triage-progress`: Contract-dependent, timestamp-based checkpoint checks, recording, reset and tool-owned persistence for issue/PR triage.

### Modified Capabilities

None. Existing `triage-freshness` continues to govern PR queue recommendation applicability; these checkpoints do not replace it.

## Impact

- New contract/comparison/store/tool modules following existing domain/adaptor separation, integrated with `extensions/index.ts`, schemas, `Storage`, workspace context and deterministic tests.
- New `skills/maglev-policy-authoring/SKILL.md`, reusable progress usage guidance, and package documentation updates.
- A new canonical progress state document under the configured maintainer root, separate from GitHub snapshot, PR decisions and pending work; no migration of legacy prose or existing state.
- Existing personal cache/parameter policy skills and `/maglev-alignment` remain untouched. They must adopt the contract and tracking workflow in separately authorized work before benefiting from checkpoints.
- No issue snapshot, policy execution engine, scheduler, automatic policy versioning, full assessment ledger, semantic delta review, GitHub writes or source-code review runner.
