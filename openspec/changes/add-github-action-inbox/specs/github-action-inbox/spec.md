# Spec Delta

## Purpose

Provide a durable, human-readable inbox of proposed GitHub actions accumulated across maintainer activities, with enough provenance and context to resume work independently of any Bench.

## ADDED Requirements

### Requirement: Human-readable typed actions
The inbox SHALL store editable Markdown files with structured metadata, stable action identities, explicit repository targets, and typed payloads for PR reviews, issue creation, PR review-thread resolution, PR-description updates, and issue/PR label additions/removals. Draft content SHALL be data, never executable instructions for the companion executor.

#### Scenario: Several targets from one activity
- **WHEN** one prompt produces changes for several PRs and issues
- **THEN** the inbox holds separately identifiable actions for all targets without requiring a single PR or Bench owner
- **AND** related actions can reference dependencies and group context

#### Scenario: Invalid action data
- **WHEN** a Markdown edit contains an invalid target, unsupported action type, conflicting label operations, or malformed payload
- **THEN** validation reports the error and the action cannot be handed off as ready

### Requirement: Inference-guided inbox reconciliation
Agent guidance SHALL use inference to find and update pending actions expressing the same intent, preserve useful provenance, and keep distinct intents separate. Ambiguous or contradictory proposals SHALL remain visible for resolution rather than silently replacing one another. Deterministic mutations SHALL reject stale revisions and protect unrelated actions across processes.

#### Scenario: Follow-up work refines a pending description update
- **WHEN** an activity adds information to the same intended PR-description change
- **THEN** reconciliation revises the pending action under its stable identity instead of creating a duplicate
- **AND** the revised action preserves relevant rationale from both activities

#### Scenario: Concurrent or conflicting proposals
- **WHEN** two writers update the same revision or propose incompatible outcomes
- **THEN** stale writes are rejected or conflicting proposals remain explicitly unresolved
- **AND** neither writer silently erases the other's pending work

### Requirement: Durable provenance and supporting context
Actions SHALL include concise rationale, activity attribution, optional Bench/session identity, and links to supporting context. Agents SHALL be able to contribute separate proposal/context files under the durable inbox without editing shared canonical actions. Inbox actions and referenced context SHALL survive Bench cleanup.

#### Scenario: Subagent or retired Bench contributes evidence
- **WHEN** a subagent writes a proposal and detailed notes and its originating Bench is subsequently closed
- **THEN** the main harness can still discover the proposal, rationale, target identities, and supporting notes from the inbox
- **AND** no canonical shared action needed concurrent editing by the subagent

### Requirement: Supporting-file reconciliation and cleanup
On returning to inbox work, agent guidance SHALL reconcile supporting proposals into pending actions and retain unresolved or uniquely useful evidence. Cleanup SHALL occur only after useful context is preserved and no live references depend on the removed file. Cleanup SHALL NOT delete analysis history, execution revisions, or receipts.

#### Scenario: Supporting proposal is incorporated
- **WHEN** a proposal's useful details are incorporated into an action and no unresolved evidence depends on its file
- **THEN** that supporting file can be removed as inbox housekeeping
- **AND** the action's rationale and relevant provenance remain available

### Requirement: Revision-aware lifecycle
The inbox SHALL distinguish pending, ready, stale/conflicted, and terminal actions. Handoff generation SHALL NOT imply remote completion. Edits to revision-covered content SHALL invalidate prior readiness and SHALL NOT rewrite handed-off revisions or execution outcomes. Applied or discarded actions SHALL retain retrievable history outside the pending view.

#### Scenario: Edit after handoff
- **WHEN** revision-covered action content changes after a handoff was prepared
- **THEN** the updated action requires validation again
- **AND** the original handed-off revision remains identifiable and cannot be silently substituted

### Requirement: Selective human approval in action files
Each action SHALL offer a commented, prefilled `approved: sha256:…` metadata line that a human can uncomment to approve that revision. Approval SHALL bind all action content except the approval marker, and content edits SHALL invalidate it. Approval SHALL NOT publish anything, approve dependencies, or imply a GitHub APPROVE review event.

#### Scenario: Approve selected inbox actions
- **WHEN** a human uncomments the approval line in two actions and leaves others commented
- **THEN** only those two matching revisions are approved
- **AND** no GitHub write occurs until a human runs the companion executor

#### Scenario: Edit approved content
- **WHEN** the body, target, labels, review event, dependency references, baseline, or other covered content changes after approval
- **THEN** the prior approval no longer matches and execution requires renewed approval
- **AND** uncommenting the approval line alone does not change the revision it approves

#### Scenario: Remove approval
- **WHEN** a human comments out or removes an active approval line
- **THEN** that file is unapproved even if a validation result exists
- **AND** already copied approved handoffs remain separate artifacts whose approval cannot be remotely revoked by that edit

### Requirement: Agents do not grant inbox approval
Agent guidance and mutation tools SHALL leave generated/imported actions unapproved, preserve an existing approval only when covered content is unchanged, and remove approval when revising covered content. Agents SHALL NOT activate approval or replace an active approval hash to authorize their own revisions. Whole-file concurrency checks SHALL detect human approval edits.

#### Scenario: Inference revises an approved action
- **WHEN** reconciliation changes an approved action's covered content
- **THEN** it emits the revised action with a new commented approval hint rather than an active approval
- **AND** it preserves any previous handed-off revision and its execution history

#### Scenario: Human approval races with an agent update
- **WHEN** a human changes only the approval line after an agent reads the file
- **THEN** the agent's stale whole-file update is rejected rather than silently overwriting the human edit

### Requirement: Existing review-draft compatibility
Existing review-draft save, clear, list, and load tool names SHALL remain supported, and existing JSON artifacts SHALL remain accessible without destructive migration. Review drafts SHALL retain their event, body, inline comments, commit attribution, validation, and reviewer-independent policy. Inbox reconciliation SHALL NOT replace durable PR analysis history or infer approval from no findings.

#### Scenario: Existing installation adopts the inbox
- **WHEN** an installation with prospective JSON reviews and saved PR analysis records adopts the inbox
- **THEN** existing tools and the draft viewer can still locate and display those reviews
- **AND** the migration neither deletes source JSON nor changes saved analysis decisions

#### Scenario: Clear a prospective review
- **WHEN** the existing clear tool removes a current prospective review
- **THEN** it no longer appears as pending in either compatibility or inbox views
- **AND** execution history and durable analysis history remain intact
