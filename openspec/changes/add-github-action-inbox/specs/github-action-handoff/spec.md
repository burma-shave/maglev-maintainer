# Spec Delta

## Purpose

Let humans execute selected inbox actions through a separate companion program and return lightweight receipts for reconciliation, without granting draft preparation authority to publish on GitHub.

## ADDED Requirements

### Requirement: Human-run companion execution
One reusable companion executor SHALL consume explicit selected actions from validated, human-readable Markdown handoffs. Saving, reconciling, validating, viewing, or preparing handoffs in the harness SHALL NOT perform GitHub writes. The executor SHALL treat payloads as data and use explicit repository targets independently of its current directory.

#### Scenario: Prepare without publishing
- **WHEN** the harness prepares a handoff for issue creation and PR updates
- **THEN** it produces readable action data and an invocation for the separate executor
- **AND** it performs no GitHub mutation and does not mark the actions applied

#### Scenario: Human executes selected actions
- **WHEN** a human runs the companion executor with an explicit handoff and action selection
- **THEN** it executes only the selected valid actions with matching human approval whose preconditions and dependencies hold
- **AND** shell syntax in titles, bodies, labels, or context is never executed

### Requirement: Immutable execution identity
Each handoff SHALL bind action identities to exact approval-independent revisions/content hashes and preserve the reviewed action payload. Later edits to revision-covered content SHALL require a new handoff or fail hash validation; they SHALL NOT alter the meaning of an existing handoff. Supporting notes SHALL NOT become executable payload by implication.

#### Scenario: Draft revised before human execution
- **WHEN** a pending action is revised after a handoff is prepared
- **THEN** the executor either uses the preserved handoff revision with its own remote preconditions or rejects a changed input
- **AND** it never silently executes the new action under the old revision identity

### Requirement: Execution requires matching file approval
Before writes, the executor SHALL verify an active approval hash for every selected pending action against its handed-off content. Missing, malformed, or stale approvals SHALL reject selection before writes; selection flags SHALL NOT bypass approval. Approval SHALL NOT waive remote preconditions or dependency checks. Approval edits alone SHALL NOT break the handoff content hash.

#### Scenario: Human approves a prepared handoff
- **WHEN** a human uncomments the prefilled approval line in a frozen handoff action and explicitly runs the companion executor for it
- **THEN** the unchanged approved revision passes the approval gate without requiring a new content hash
- **AND** the executor still checks remote state and dependencies

#### Scenario: Unapproved action selected
- **WHEN** an explicit selection includes an unapproved action or an action whose approval hash no longer matches
- **THEN** the executor reports the approval error before any selected action writes to GitHub
- **AND** the human can select only approved actions for a subsequent invocation

#### Scenario: Prerequisite is unapproved
- **WHEN** an approved action depends on an unapproved, unapplied prerequisite
- **THEN** the executor does not approve or execute the prerequisite implicitly
- **AND** the dependent action cannot execute until the prerequisite is separately approved and fulfilled

### Requirement: Remote-state safety
Before a write, the executor SHALL check the target and action-specific remote preconditions. Conflicting changes SHALL stop the affected action without overwriting them. Label operations SHALL preserve unrelated labels. Thread resolution SHALL address an identified PR review thread, not a free-form comment. Reviews SHALL check the handed-off head and valid inline locations.

#### Scenario: PR description changed since preparation
- **WHEN** the current description differs from both the captured baseline and desired replacement
- **THEN** the executor reports a conflict and leaves the description untouched

#### Scenario: Independent labels added
- **WHEN** another user adds an unrelated label before a handed-off label update
- **THEN** the executor applies only explicit additions/removals and preserves the unrelated label

#### Scenario: Action already satisfied
- **WHEN** the desired labels, description, or thread resolution already match GitHub
- **THEN** the executor reports success without repeating the corresponding mutation

### Requirement: Dependencies and partial outcomes
Actions SHALL support explicit dependencies, including references to issues created by other actions. Execution SHALL validate dependency graphs before writes, skip dependents whose prerequisites are unfulfilled, and report independent outcomes without implying a transaction. Unselected prerequisites SHALL NOT be executed implicitly.

#### Scenario: Issue creation fails
- **WHEN** a selected description update depends on a selected issue-creation action that fails
- **THEN** the description update is not executed with a missing or fabricated issue URL
- **AND** the receipt preserves outcomes of any independent actions already completed

#### Scenario: Invalid dependency graph
- **WHEN** selection contains a cycle, missing prerequisite, or unsupported output reference
- **THEN** the executor rejects the plan before performing GitHub writes

### Requirement: Lightweight receipts
The executor SHALL write receipts identifying the handoff, action revisions/hashes, per-action succeeded/failed/unknown outcomes, created issue identifiers when available, and concise errors when needed. Receipts SHALL NOT require full copies of remote objects or an extensive audit log. An interrupted or missing receipt SHALL NOT establish failure or justify blind retries.

#### Scenario: Execution stops partway through
- **WHEN** the executor completes one action and then fails or is interrupted
- **THEN** completed receipt entries remain readable where they were durably recorded
- **AND** actions without conclusive entries remain unknown rather than assumed unapplied

### Requirement: Receipt reconciliation and safe retries
The harness SHALL reconcile receipts with the identified revisions and verify GitHub where needed before closing actions or retrying uncertain writes. Old receipts SHALL NOT close revised proposals. Unknown issue-creation or review-submission outcomes SHALL require remote reconciliation or human resolution before another potentially duplicate write.

#### Scenario: Old revision receipt returns
- **WHEN** a receipt reports success for a handed-off revision whose pending action has since changed
- **THEN** reconciliation preserves that historical outcome and evaluates the remaining new intent separately
- **AND** it does not mark the new revision applied solely from the old receipt

#### Scenario: Issue created but receipt entry lost
- **WHEN** issue creation may have succeeded but no reliable issue identifier was recorded
- **THEN** reconciliation attempts to identify the remote issue and requests human resolution if ambiguous
- **AND** the executor does not automatically create a duplicate

### Requirement: Execution adapter boundary
Validation and explicit action planning SHALL be reusable independently of the human-run adapter, and all execution adapters SHALL share action identity, preconditions, and receipt semantics. This change SHALL NOT register or enable a harness-side GitHub-write executor.

#### Scenario: Harness loads inbox resources
- **WHEN** the harness exposes inbox preparation and receipt-reconciliation tools
- **THEN** no in-harness publish/execute capability is available
- **AND** future execution support can reuse the same action and receipt contracts without changing draft meaning
