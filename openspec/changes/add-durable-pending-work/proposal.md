# Proposal

## Why

Reviewing and executing proposed GitHub changes currently requires opening many individual drafts and handoff files. Maintainer work needs durable pending work the agent can summarize and refine with the user, without first building an execution platform.

## What Changes

- Store structured pending proposals in one canonical JSON pending-work store, with separate files for substantial supporting evidence. Cover issue/PR comments, PR reviews, issue creation, thread resolution, description changes, and label changes, with explicit targets, proposed content, rationale, and provenance.
- Support bulk issue triage, work on one PR with comments and follow-up issues, and single-issue comments/labels. Activity grouping provides context for inference, not deterministic execution boundaries.
- Retain intent across prompts, activities, subagents, and Bench cleanup; use inference to refine existing pending intent across activity boundaries rather than duplicate it.
- Provide local pending-work operations and consolidated conversational review, without requiring users to inspect storage files or use a dedicated UI. Let the agent infer pending-work updates from user statements, asking only when the affected intent is genuinely unclear.
- Track pending, completed, and discarded intent with brief notes explaining what happened and what remains. The agent reconciles intent using scripts, output, user statements, and current GitHub state as needed, asking when genuinely ambiguous. Content fingerprints may provide optional context, but are not completion gates; retaining or selecting a proposal is not publication authorization.
- Keep existing PR decision storage, buckets, and analysis history unchanged. Reuse safe storage patterns without creating a generalized maintainer-memory model or issue decision system. Preserve existing review-draft tool contracts and JSON access through a compatibility adapter.
- Guide on-demand handoff generation: default to readable Bash unless the user overrides it, favor high-level `gh` commands, and seek practical workflow alternatives rather than tedious manual work or `gh api` fallbacks.
- Support human execution via `su` with explicit paths and lightweight, agent-readable outcome feedback. The script and its output can be passed back to the agent as evidence of the actual targets, text, and actions. Inference-led agent/user follow-up determines pending-work updates without mandatory revision matching or a structured result file; explicit user confirmation can establish completion without any script result.
- Defer a reusable executor, file approval protocol, immutable handoff bundles, executable dependency graphs, and automated reconciliation. No harness-side GitHub writes are introduced.

## Capabilities

### New Capabilities

- `durable-pending-work`: Durable proposed GitHub intent, consolidated agent-assisted review, inference-led lifecycle reconciliation, supporting context, and review-draft compatibility.
- `github-action-handoff`: On-demand human-verifiable script guidance and a lightweight result convention for conversational follow-up, separate from pending-work storage.

### Modified Capabilities

None. Reviewer independence, PR analysis-history obligations, and Bench startup semantics remain unchanged.

## Impact

- Extend configured paths, workspace capabilities, and local tool registration with a single JSON pending-work store using validation, locked atomic updates, and concurrent-overwrite protection. Deterministic safeguards protect local storage; they do not model publication or decide whether remote work fulfills current intent. No YAML parser or Markdown-per-proposal storage is needed.
- Adapt review-draft storage and viewing without removing existing names, deleting legacy source artifacts, or losing inline comments.
- Update pending-work/review/artifact/handoff guidance, maintainer instructions, README, and architecture documentation. Generated scripts remain individually prepared artifacts, not a new execution service.
- Add isolated store, compatibility, policy, and stubbed-script tests. No live publication or destructive lifecycle operation is required for validation.
