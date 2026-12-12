---
name: maglev-policy-progress
description: Check, record or explicitly reset local issue/PR policy triage checkpoints. Use to avoid repeated policy assessments with declared contracts and caller-supplied fresh timestamps; never runs policies or publishes.
---

# Policy triage progress

Use `maglev_workspace_context` first for configured paths, ownership and
`policyProgressTool`. Read `../../docs/triage-policy-contract.md` and
`../../docs/policy-triage-progress.md` for the contract and exact API.
Use `maglev_policy_progress`, never edit canonical JSON directly.

## Before dispatch

1. Read each selected policy's explicit `## Policy contract` body declaration.
   Supply its stable lowercase kebab-case `policy_id` and nonempty duplicate-free
   applicability list (`issue`, `pr`). Validate contracts and check for distinct
   policies sharing an ID before dispatch; report collisions. No skill-name
   fallback, arbitrary-file loader or automatic registry is provided.
2. Caller acquires fresh target GitHub `updatedAt` using its authorized read
   workflow. Preserve existing PR snapshot staleness/refresh rules. There is no
   issue-discovery service here. If unavailable/stale/offline, disclose the limit;
   missing/invalid timestamps cannot skip or establish a checkpoint.
3. Check before dispatch with explicit repo/type/number, `policy`, `updatedAt`
   and optional `force`. This package is scoped to the configured Maglev repo.
   `not-applicable` excludes the target; invalid contracts are errors.
4. On `skip`, reuse only the assessment hint. A pure skip creates no new analysis
   record and is not approval or a new code review. Find related pending work
   with `maglev_pending_work_list`, load selected details as needed, and surface
   pending proposals and unresolved owner decisions separately. A checkpoint
   never completes an action or erases an outstanding proposal.

## After assessment

1. The parent accepts completed evidence and scope, not merely child exit status
   or a returned label. Blocked/incomplete/unaccepted work is not complete.
2. Save required outcomes first using owning tools: every attempted PR analysis,
   including failures/incomplete attempts, requires `maglev-pr-analysis-record`;
   proposed changes use pending work and settled actionable review findings use
   review-draft tools. Required-save failures must not advance progress.
3. Only then record the checkpoint last with `completed: true`, `accepted: true`,
   `requiredRecordsSaved: true` and the `evaluatedUpdatedAt` actually evaluated.
   These are supervisor attestations, not automatic verification of other stores.
   If target A advanced to B during work, record A, never fetch B just to stamp
   completed work. An unresolved owner decision can coexist with a completed,
   accepted classification whose required records were saved; evidence gaps
   cannot be relabeled as complete.
4. If required saves succeeded but checkpointing failed, report the failure and
   retry the same progress input without inventing a new assessment. `unchanged`
   retains the original completion timestamp; `ignored-older` retains newer
   progress. There is no cross-store transaction or recovery ledger.

## Reassessment and invalidation

`force: true` makes a check assess without deleting the prior checkpoint. Failed
forced reassessment leaves that old match reusable. Policy edits are not detected
by target timestamps; when earlier completions are unusable, explicitly reset
first. Stop or drain in-flight assessments for the reset scope, then reset with
repo and policy_id, optionally one target pair. Reset does not cancel workers;
old workers could otherwise recreate checkpoints. Never reset all policies
implicitly or delete PR history/proposals to invalidate progress.

## Limits and deployment

Timestamp-only matching is a best-effort heuristic, not verified evidence
coverage. It may miss policy/evidence changes and may cause unnecessary work.
Preserve independent head/discussion queue freshness and same-SHA code-review
history guardrails. Checkpoints never authorize GitHub writes, replace live
safeguards or publication approval, or claim backlog completeness.

Personal policies and alignment prompts are not changed or activated by this
skill; adoption requires separate explicit authorization. Use
`maglev-policy-authoring` when authoring the independent policy declaration.
