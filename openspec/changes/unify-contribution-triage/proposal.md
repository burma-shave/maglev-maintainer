# Unify contribution triage around maintainer attention

**Exploratory proposal for later consideration.** The direction is open for discussion, not approved for implementation. See [design.md](design.md) for tradeoffs and unresolved questions.

## Why

“Who is waiting on me?” can have answers in both issues and pull requests. Maglev Maintainer has a PR queue, but no equivalent way to surface an issue awaiting a decision alongside a PR awaiting clarification. Simply adding every open issue to the queue would bury requests for attention under accepted work that can wait.

Today, “triage” also describes a different activity: screening issues and PRs against policies selected by a maintainer. The PR analyst recommends queue positions from snapshot metadata. The personal `/maglev-alignment` workflow needs evidence and judgments that this analyst cannot provide, even for PRs. Neither operation answers the other's question.

## What Changes

- Treat triage as the umbrella for **attention** (what needs action next?), **disposition** (what have we decided about the work?) and **policy alignment** (what do selected rules say?). Keep these answers independent.
- Give issues and PRs a shared vocabulary for attention, with separate analysts for their different evidence and lifecycles. Distinguish an accepted backlog item from an unanswered request.
- Provide a policy-neutral analyst and reusable assessment workflow in the package. Leave policy selection, rules and safeguards with the maintainer's policies and workflows.
- Let maintainers request one attention report across target types and optionally include policy results. Surface conflicting advice for a human decision without silently changing queue positions or starting a policy scan.

## Capabilities

### New Capabilities

- `contribution-attention`: Identify the next action and responsible party for issues and PRs, and present a combined or filtered queue.
- `policy-assessment`: Assess explicitly selected policies per target, with evidence and completion reported separately for each policy.

### Modified Capabilities

None assumed at this stage. `triage-freshness` and `pr-data-access` remain PR-specific. The design builds on `triage-policy-contract`, `policy-triage-progress` and `durable-pending-work` without requiring them to store issue decisions or define a universal verdict.

## Impact

This direction affects analyst roles, skill orchestration, reporting and the ownership of any future issue state. It does not authorize GitHub actions, change existing rules or make policy assessment a prerequisite for review. Implementation tasks, specification deltas and migration planning are out of scope.
