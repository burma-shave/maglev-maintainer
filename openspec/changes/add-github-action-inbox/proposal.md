# Proposal

## Why

Prospective PR review JSON supports only one kind of maintainer handoff. Work across reviews, investigations, and Bench sessions needs a durable inbox that accumulates related GitHub changes, preserves their rationale after Bench cleanup, and lets a human execute selected changes separately from the harness.

## What Changes

- Introduce human-readable Markdown actions with structured metadata for PR reviews, issue creation, PR review-thread resolution, PR-description replacement, and issue/PR label additions/removals.
- Accumulate actions across prompts, targets, and activities; use inference to revise existing pending intent rather than duplicate it, with deterministic mutation and conflict safeguards.
- Store concise provenance and agent-writable supporting context/proposals outside Bench checkouts; reconcile and clean up supporting files when returning to the harness.
- Allow selective human approval by uncommenting a prefilled revision-bound approval line in each action's Markdown metadata. Agents leave new/revised actions unapproved; approval does not publish anything or imply approval of dependencies.
- Provide one reusable human-run companion executor for selected, approved actions, with remote-state checks, dependencies, immutable execution revisions, and lightweight per-action receipts.
- Reconcile receipts against GitHub as needed, supporting partial completion and unknown outcomes without blindly repeating writes.
- Preserve existing review-draft tool names and access to existing JSON drafts through a compatibility adapter; keep analysis history separate.
- Separate planning, validation, and execution contracts so a future explicitly authorized harness executor can reuse them. Do not enable harness-side GitHub writes in this change.

## Capabilities

### New Capabilities

- `github-action-inbox`: Durable Markdown actions, selective file-based approval, inference-guided reconciliation, provenance, supporting context, lifecycle, and review-draft compatibility.
- `github-action-handoff`: Human-run execution of selected approved revisions, remote preconditions, dependency handling, lightweight receipts, and outcome reconciliation.

### Modified Capabilities

None. Existing reviewer independence, analysis-history obligations, and Bench startup semantics remain unchanged.

## Impact

- Extend `extensions/paths.ts`, `workspace-context.ts`, schemas, tool registration, and draft viewing with shared inbox domain/store functions.
- Adapt `review-json.ts`, `review-json-store.ts`, and existing draft tools without removing their names or deleting legacy artifacts.
- Add a reusable companion executor and isolated fake-GitHub execution tests; use explicit repository identities throughout.
- Update draft/artifact/handoff skills, maintainer instructions, README, and architecture documentation. The existing handoff skill's executable-script-as-plan guidance must be explicitly superseded for inbox handoffs: Markdown is the plan and the reusable executor is separate.
- No live GitHub publication, automatic review execution, automatic Bench kickoff, or general interactive queue UI is included in planning or implied by this feature.
