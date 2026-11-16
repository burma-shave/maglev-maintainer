# Design

## Context

See proposal.md for motivation and the two capability deltas for behavior. The current implementation writes one `review-json/pr-<N>.json` through `writeReviewJson`, fetching a live head and optional live diff. `review-json-store.ts` supplies listing/loading/clearing and Markdown rendering; `index.ts` registers the tools and draft viewer. Workspace context advertises the configured paths and tools. Atomic JSON writes exist in `utils.ts`, but the review writer queues only its final write in-process. The decision store provides a separate cross-process locking pattern worth reusing, not a lock to share with inbox mutations.

Current handoff guidance treats generated executable Bash as the plan and discourages reusable reconciliation machinery. Inbox handoffs intentionally replace that model for these action types. Generic privileged scripts outside this feature remain separate. Existing reviewer-independent specs remain applicable: no review runner, no inferred approvals, and no substitute for PR analysis records.

The review functionality investigation also exposed repository/PR filename collisions, head/diff fetch races, fragile Git path parsing, and shallow loaded-comment validation. New adapters must not perpetuate these gaps; fixes are limited to paths exercised by the inbox and retained review interfaces.

## Goals / Non-Goals

**Goals:**
- Keep editable human-readable proposals authoritative; separate inferential decisions from deterministic mutations and remote execution.
- Retain work from many prompts, subagents, targets, and retired Benches without requiring an active Bench.
- Support selective human approval in the action files, immutable selected handoffs, and small receipts, not a comprehensive remote audit system.
- Make an eventual explicitly authorized harness execution adapter possible without enabling it now.

**Non-Goals:**
- Automatic execution, provider-specific review orchestration, issue editing beyond labels, arbitrary GraphQL, merges, branch operations, or label definition creation/deletion.
- A general workflow language, automatic execution on Bench start/return, a new interactive queue UI, or a background daemon.
- Distributed exactly-once publication or automatic undo of already published actions.

## Decisions

### 1. One durable inbox, one canonical Markdown file per action

Add paths under the configured maintainer root and return them through workspace context:

```text
inbox/
  actions/<action-id>.md
  context/<contribution-id>/proposal.md
  context/<contribution-id>/...supporting files...
  handoffs/<handoff-id>/manifest.json
  handoffs/<handoff-id>/actions/<action-id>.md
  receipts/<handoff-id>/<attempt-id>.json
  archive/<action-id>/...retained revisions...
```

These paths are independent of checkout and Bench artifact directories. Bench close must neither remove them nor assume origin attribution means ownership. Each action has a stable opaque ID; repository identity is part of its target, never inferred from cwd or a PR-only filename. Related actions share activity/group attribution rather than a single-target draft container. One prompt can generate many actions and one action can accumulate context from many activities.

Use Markdown with a strictly parsed YAML front matter object (safe data-only parser, duplicate keys rejected, no custom tags or executable interpolation). Introduce a direct YAML parsing dependency rather than inventing a general YAML parser. Top-level fields include schema version, ID, kind, repository, typed target, local disposition, dependencies, provenance, and baseline data. The Markdown body holds the actual issue/description/review text where applicable. Review inline comments use typed front matter entries with multiline body strings; thread and label actions use explicit typed metadata. Supporting rationale belongs in front matter or linked context, not silently appended to PR-facing bodies.

For example, an issue draft remains readable and non-executable:

```markdown
---
schemaVersion: 1
# Uncomment to approve this revision; replace the example hash with a generated digest:
# approved: sha256:<generated-digest>
id: action-example
kind: issue-create
repository: OneBusAway/maglev
disposition: pending
title: Explain the observed behavior
labels: []
dependsOn: []
provenance:
  - activity: general-investigation
    rationale: Follow-up work identified during API investigation
    context: context/contribution-example/proposal.md
---

## Problem

Verified observations and the proposed next step go here.
```

Use two hashes with distinct purposes. The whole-file hash covers every byte, including approval metadata, for optimistic concurrency checks. A versioned action revision hash covers exact validated action bytes except the reserved approval-marker line; validation also yields a normalized typed plan. Human edits to covered content therefore invalidate readiness and approval without requiring the human to increment a counter. Freeze dependency revisions and all behavior-affecting metadata in handoffs; changes to supporting evidence require agent revalidation when material, but context files are never executed or templated into payloads implicitly. Reject malformed metadata, unsafe paths, unknown executable action kinds, conflicting label operations, and unsupported references. Human-readable data takes priority over the old JSON-as-only-source design.

### 1a. Selective approval is an editable, revision-bound marker

After assembling a valid action, preparation fills in the real revision digest in a commented, top-level front matter line:

```yaml
# approved: sha256:0123456789abcdef...
```

The human removes only `# ` to approve that action. An active `approved` field must be a valid SHA-256 value matching its current revision digest; missing/commented fields mean unapproved. Display validation/readiness and approval separately. A GitHub review's `event: APPROVE` neither grants inbox execution approval nor follows from it.

Specify one strict, versioned hash procedure: remove at most one reserved top-level approval line, whether commented or active, within the front matter; hash all remaining original UTF-8 bytes with SHA-256. Do not strip similarly worded body text or other comments, and do not broadly reserialize YAML for hashing. Reject duplicate approval fields/hints, multiline/aliased approval values, or ambiguous marker syntax. The digest in the manifest and receipt is this approval-independent revision hash. Whole-file hashes remain separate and include the marker to catch concurrent human edits. Changing a covered byte, including dependencies or baselines, requires fresh approval; simply uncommenting the marker does not change the digest.

Agents/tools generate new actions and legacy imports with commented hints only. A mutation preserves an existing approval only if covered bytes are unchanged; a covered-content change clears it and generates a new commented hint. Do not provide an agent-facing grant-approval parameter or let inference carry approval to new content. This is a local human workflow safeguard, not cryptographic proof of who edited a writable file.

A prepared handoff can include unapproved action snapshots for human review, but only selected actions with active matching approvals may execute. Approval already present on an unchanged source revision can be copied into its snapshot; otherwise the human can approve the snapshot directly. Approval of a snapshot does not automatically mark a separately editable inbox file approved. Changing/removing approval in one copy cannot revoke an approved copy elsewhere; show this limitation alongside outstanding handoffs. Revalidate approval when reading the selected frozen inputs for execution, and execute the validated in-memory payload rather than rereading mutable files between checks and writes.

### 2. Inference reconciles intent; the store enforces mutations

A skill guides the agent to inspect compact pending actions by repository/target, read relevant context, and propose an upsert of the same pending intent. It preserves accumulated rationale and distinguishes revisions from unrelated changes. Semantic deduplication is not a deterministic string heuristic and never runs in the executor.

Domain/store APIs support list/load/create/update/discard, validate, prepare handoff, and reconcile receipt. Updates take an expected whole-file hash, including the approval marker, rather than the approval-independent revision digest. Use atomic text replacement and a dedicated cross-process inbox mutation lock, with bounded waiting, cancellation, ownership checks, and no age-based lock stealing. Check expected hashes under that lock. Files edited manually outside these APIs cannot participate in advisory locking; reread before replacement and surface detected changes, and document that concurrent external editors are not transactionally coordinated.

Subagents and other activities write uniquely named contribution files, not canonical shared actions. On resuming inbox work, the parent discovers those files, infers how they revise pending actions, and serializes acceptance. Contributors need not adopt full canonical schemas just to preserve detailed context; proposals are explicitly unaccepted material until reconciled. Cleanup happens only after useful information is incorporated and references are removed or repointed. Never automatically sweep by age or Bench lifetime. Durable PR analysis records still go through decisions, with parent-owned persistence for child analyses.

### 3. Keep lifecycle and receipts small

Avoid a monolithic workflow status machine. Store a local disposition (`pending`, `applied`, `discarded`) and derive readiness, matching approval, staleness/conflicts, handoff presence, and unknown execution from current hashes, validation, and receipts. A handed-off pending action can be edited; the previous handoff stays immutable. A returned receipt belongs to that old revision, not whatever is now in the editable file.

Terminal actions leave the pending view and retain their Markdown/history. Discarding cannot revoke a handoff already copied into another environment; human-run execution remains an explicit act and checks remote preconditions. Display outstanding handoffs when discarding or revising an action so this limitation is visible.

Receipt contents are deliberately limited:

```json
{
  "schemaVersion": 1,
  "handoffId": "handoff-example",
  "attemptId": "attempt-example",
  "actions": [
    {"id": "action-example", "hash": "sha256:...", "outcome": "succeeded", "issue": {"number": 42, "url": "https://github.com/OneBusAway/maglev/issues/42"}}
  ]
}
```

Allowed outcomes are succeeded, failed, and unknown; an optional short error explains a failure/conflict or unmet dependency. There are no copies of remote descriptions, labels, full conversations, or detailed execution logs. Write a small unknown entry before a potentially non-idempotent write and atomically update the receipt after each result. Receipt loss still leaves uncertainty; it never grants permission to repeat publication. Repeated imports are idempotent. Retain successful old-revision outcomes while evaluating new remaining intent separately. Current GitHub verification can identify satisfied or superseded intent without pretending a receipt is authoritative.

### 4. Separate a reusable executor from readable handoffs

Ship one reusable Node/TypeScript companion entrypoint with documented runtime prerequisites. The package already runs TypeScript directly with Node; the executor uses the same domain parser/validator and an injectable GitHub adapter using existing authenticated `gh`. Do not register it as a Pi write tool. No generated per-draft executable scripts are necessary.

Preparing a handoff freezes selected Markdown revisions into a portable directory plus a small manifest of IDs, hashes, dependencies, and format version. The manifest is bookkeeping, not an alternative source of titles/bodies. Report the directory and a command such as `maglev-inbox execute <handoff-dir> --actions <ids>`; final command naming is an implementation detail. The human's explicit invocation executes the named actions only when their frozen files have active matching approvals; draft saving, file approval, and handoff generation never execute anything. A check-only operation can validate without writes. No extra apply gate is needed after an explicit execute invocation.

Selection validates before any mutation: no cycles, missing prerequisites, unsupported kinds, hash mismatches, missing/stale approvals, or implicit additional targets. An explicit selection containing any unapproved action fails before writes; the human can narrow the selection. There is no ignore-approval flag. Unselected prerequisites must have known, verified outputs or selection fails. A dependency awaiting execution needs its own approval and explicit selection; dependent approval cannot authorize it. Dependency references use a fixed typed field reference such as an action's created issue URL, not expressions or shell templates. Resolve only declared references; if a URL changes the effective description payload, keep its original baseline precondition.

Use separate argv arguments or serialized API payloads, never `eval`, shell interpolation, executable Markdown, or `gh` repository defaults. Read-only validation and planning are reusable contracts; the external execute adapter alone gets a mutation-capable GitHub dependency. A future authorized harness adapter can call that contract and emit the same receipts, but would require new explicit authorization policy and registration. Matching file approval remains a reusable gate, not permission for the current harness to publish or an implied waiver of future runtime authorization.

### 5. Action-specific checks rather than generic remote snapshots

| Kind | Preconditions and behavior |
| --- | --- |
| PR review | Preserve settled event/body/comments and expected head; fetch a coherent head/diff at validation, recheck before publication, and validate every inline comment including renamed/quoted Git paths. No findings is not approval. |
| Issue creation | Explicit repository/title/body/labels. Record returned number/URL. On uncertain results, reconcile candidates using repository, submitted content and available actor/time evidence; require human adoption if ambiguous. Never blindly retry. |
| Review-thread resolution | Bind GitHub thread node ID to explicit repository/PR and a relevant conversation watermark; check it remains the intended conversation. Already resolved is satisfied; changed unresolved conversation requires revalidation. Resolve via the specific GraphQL mutation, not a free-form comment write. |
| PR-description replacement | Capture original body hash. If remote equals desired body, treat as satisfied; if it differs from both original and desired, refuse. Otherwise replace only the body. |
| Labels | Target explicit issue or PR; preserve unrelated labels with additions/removals, not set replacement. Validate requested labels exist and reject an add/remove overlap. Never create a label implicitly. |

For labels, capture membership baselines only for labels the action intends to change; already desired membership is satisfied. Independent label changes do not make an action stale. Check target identity/state and avoid automatic retargeting across repositories or PRs. A moved review head, changed description, or new conversation evidence is a validation conflict, not permission for the executor to infer a new desired action.

Dependencies run in topological order. A failed/unknown prerequisite leaves dependents unexecuted; independent selected actions can continue with individual outcomes. Before retrying review publication or issue creation, require receipt/remote reconciliation; do not retry ambiguous network failures. Local execution locks prevent concurrent execution of the same handoff on one host, not copies on multiple machines.

### 6. Preserve review tool contracts through a compatibility adapter

Keep current names, parameters, and viewer entrypoint. Import legacy JSON non-destructively on first explicit inbox access or review mutation, using repository/PR metadata and a source hash to avoid duplicate imports. Surface malformed legacy files rather than letting shallow comment validation crash rendering. No eager startup migration or Bench side effect. Legacy JSON, including an APPROVE review event, imports as an unapproved action; existing save tools cannot grant inbox approval.

For legacy save callers, keep returning `outputPath` for the compatible `pr-<N>.json` export and add `inboxPath`/action identity. The new Markdown is canonical after import; JSON becomes a deterministic derived compatibility export. Stage the canonical update and export with recoverable bookkeeping so a crash can be repaired on the next access. List/load/view reconcile this export and import map to avoid showing the legacy export as a second independent draft. Prevent arbitrary repositories from colliding at the old PR-only export path: retain the exact legacy Maglev path, and namespace other repositories' compatibility exports. Clearing removes the current export and discards the corresponding pending review, not other action kinds or historical handoffs.

Preserve actionable finding placement rules and automatic settled-review saving. Validate commit/diff coherence and robust path parsing on both the new and retained save paths. Package analysis-history tools remain the only canonical writer for PR analysis records. Inbox notes and receipts cannot substitute for those observations.

## Risks / Trade-offs

- [Inference merges unrelated requests] -> Preserve rationale, expected-hash updates, explicit conflicts, and immutable executed revisions; inference cannot silently publish.
- [Agents accidentally retain approval after edits] -> Hash covered bytes independently of approval, clear approvals on content mutation, and test concurrent human marker edits using whole-file hashes.
- [Approval mistaken for authenticated authorization or revocation] -> Document the local trust boundary and independent copied handoffs; the human still explicitly invokes execution.
- [Markdown parsing becomes a second scripting language] -> Safe YAML subset, fixed typed payloads/references, no expressions or implicit context inclusion, data-only execution.
- [Publication succeeds but receipt is lost] -> Unknown outcome and remote reconciliation/human adoption; do not claim exactly-once issue/review creation.
- [GitHub changes between preflight and mutation] -> Recheck immediately before writes and use API preconditions where available; document remaining non-atomic race windows rather than promising strict compare-and-swap for body edits.
- [Handoffs copied to separate machines execute twice] -> Immutable IDs and receipts aid reconciliation but are not distributed locks; require reconciliation before uncertain retries.
- [Context cleanup loses useful evidence] -> Parent-owned explicit consolidation, reference checks, no age-based deletion; keep unresolved material.
- [Canonical Markdown and JSON export drift] -> Single canonical source, source-hash import tracking, recoverable export regeneration, compatibility tests including crashes.
- [Feature expands UI/execution scope] -> Transcript tools and current viewer only; no live-write Pi tool, no daemon, no interactive queue redesign.

## Migration Plan

1. Add inbox domain/store/schema functions and expose configured paths without mutating existing state at load time.
2. Add non-destructive legacy review import and compatibility exports; exercise old tools/viewer against temporary fixtures before changing their adapters.
3. Add inbox tools and inference/contribution guidance. Update `maglev-handoff-script`, artifact guidance, README, and AGENTS to distinguish inbox drafts from generic executable scripts.
4. Ship the separate executor and receipt reconciler; test only against fake GitHub locally. Document human-run prerequisites and partial/unknown outcomes.
5. Rollback retains legacy source JSON and review exports, plus all new inbox Markdown/receipts. Older versions cannot understand new action types; export changes needed by the older review viewer before rollback. Do not delete or relocate maintainer state during rollback.
