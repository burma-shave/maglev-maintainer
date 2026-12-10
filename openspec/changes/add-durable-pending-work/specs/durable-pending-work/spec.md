# Spec Delta

## Purpose

Retain durable pending work as proposals for GitHub changes that an agent and user can review together in conversation, independently of sessions, Benches, or a publication mechanism.

## ADDED Requirements

### Requirement: Structured JSON proposals
The pending-work store SHALL retain proposals in one canonical JSON document with stable identities, explicit repository/targets, proposed content, rationale, and revision attribution. It SHALL support issue/PR comments, PR reviews, issue creation, thread resolution, PR-description changes, and label changes. Substantial evidence SHALL be linkable as separate files. Retention SHALL NOT require an executable representation or publication authorization.

#### Scenario: Several targets from one activity
- **WHEN** one investigation proposes changes across multiple PRs and issues
- **THEN** the pending-work store retains separately identifiable proposals and their proposed content
- **AND** related proposals can share context without an executable dependency graph

#### Scenario: Intent lacks a high-level execution command
- **WHEN** a proposed thread resolution cannot be expressed using a suitable high-level GitHub command
- **THEN** the intent can still be retained and reviewed as pending work
- **AND** saving it neither publishes nor requires an API execution plan

#### Scenario: Malformed proposal
- **WHEN** a proposal contains an invalid target, unsupported kind, malformed comments, or conflicting label additions/removals
- **THEN** validation reports an actionable error rather than accepting ambiguous intent

### Requirement: Contextual activity grouping
Proposals SHALL support context from multiple activities without exclusive activity ownership. Grouping SHALL aid inference and review rather than define execution order or atomic batches. Existing pending intent SHALL be discoverable across activity boundaries. Context SHALL be able to record no-change outcomes without creating pending work.

#### Scenario: Bulk issue triage
- **WHEN** one activity triages several issues with proposed comments, label changes, and no-change outcomes
- **THEN** the agent can present their shared context together
- **AND** only actual proposed changes enter the pending view

#### Scenario: PR review with follow-up issues
- **WHEN** a PR investigation produces comments and follow-up issue proposals
- **THEN** those proposals share useful context but remain independently selectable
- **AND** unrelated later work can refine the same proposals without adopting the original activity as an execution boundary

### Requirement: Consolidated conversational review
Local tools and agent guidance SHALL support compact filtered discovery and loading selected proposals for consolidated conversational review. The user SHALL be able to understand pending targets, changes, rationale, and unresolved outcomes without inspecting storage files individually. A dedicated UI SHALL NOT be required.

#### Scenario: Review pending work together
- **WHEN** the user asks for pending work across several PRs
- **THEN** the agent can obtain a consolidated overview with proposal IDs and revisions and inspect selected details
- **AND** the user can ask to retain, revise, discard, or select proposals in conversation

### Requirement: Inference-guided consolidation
Agent guidance SHALL match pending intent semantically, preserve useful provenance, and keep distinct intents separate. Ambiguous or contradictory proposals SHALL remain visible for resolution. Deterministic mutations SHALL reject detected stale writes and protect unrelated proposals across processes.

#### Scenario: Follow-up refines a pending description
- **WHEN** new evidence refines the same proposed PR-description change
- **THEN** the agent revises the existing proposal rather than creating a duplicate
- **AND** relevant earlier rationale and prior content remain retrievable

#### Scenario: Follow-up from another activity
- **WHEN** a later session investigates an issue with an existing proposal from bulk triage
- **THEN** the agent discovers and refines the existing pending intent where appropriate
- **AND** useful context from both activities remains available

#### Scenario: Concurrent proposals
- **WHEN** writers attempt conflicting updates from the same prior revision
- **THEN** stale tool mutations are rejected
- **AND** unresolved semantic disagreements are surfaced rather than silently overwritten

### Requirement: Safe single-document persistence
Pending-work mutations SHALL use locked atomic read-modify-write updates and validate stored data. Stale mutations SHALL be detected and unrelated proposals/context preserved. Malformed or unsupported documents SHALL produce actionable errors rather than be silently replaced or normalized with data loss.

#### Scenario: Different proposals updated concurrently
- **WHEN** two processes update distinct proposals in the same JSON pending-work document
- **THEN** both accepted changes survive without overwriting unrelated records

#### Scenario: Invalid stored document
- **WHEN** the canonical pending-work document contains malformed or unsupported data
- **THEN** access reports the problem and mutation does not overwrite the document

### Requirement: Durable context and contributions
Proposals SHALL retain provenance and links to supporting evidence independently of Bench lifetime. Agents SHALL be able to contribute separate discoverable proposal/context files; parent guidance SHALL consolidate accepted contributions into canonical proposals. Cleanup SHALL preserve referenced, unresolved, or uniquely useful evidence and historical outcomes.

#### Scenario: Originating Bench closes
- **WHEN** a child contributes notes and its originating Bench is removed
- **THEN** the parent can still discover the proposal, targets, rationale, and evidence
- **AND** Bench cleanup does not remove pending-work proposals or their referenced context

#### Scenario: Incorporated proposal is cleaned up
- **WHEN** useful information has been consolidated and no live references or unresolved evidence require the contribution file
- **THEN** explicit housekeeping can remove it without losing retained rationale or provenance

### Requirement: Revision-aware local lifecycle
The pending-work store SHALL distinguish pending, completed, and discarded intent and retain retrievable prior revisions and outcome notes. Completion SHALL require explicit revision attribution and evidence or user confirmation. Script generation SHALL NOT complete intent. Uncertain outcomes SHALL remain visible on pending work.

#### Scenario: Script is prepared
- **WHEN** selected proposals are included in a generated script
- **THEN** they remain pending until follow-up establishes their outcomes

#### Scenario: Old script succeeds after revision
- **WHEN** results report success for content that has since been revised
- **THEN** that outcome can be recorded against the historical revision
- **AND** it does not by itself complete the current proposal

#### Scenario: Outcome is uncertain
- **WHEN** a script may have published but reliable confirmation is unavailable
- **THEN** the proposal remains pending with visible uncertainty
- **AND** absence of confirmation does not justify blindly repeating the write

### Requirement: Inferred conversational updates
Agent guidance SHALL infer affected proposals and remaining work from user statements and context, using local mutation tools to record attributed updates. Unambiguous user confirmation SHALL suffice without a script result or mandatory remote check. The agent SHALL ask when the target or scope is genuinely unclear, not require users to supply proposal IDs or revisions.

#### Scenario: User handled the comment
- **WHEN** the user says they posted the proposed issue comment and context makes the scope clear
- **THEN** the agent records user-confirmed completion of that intent
- **AND** distinct pending label changes remain pending

#### Scenario: Partial work within a proposal
- **WHEN** user confirmation covers only part of a proposal
- **THEN** the agent records what was handled and preserves the unhandled intent, refining the pending proposal if necessary
- **AND** prior content and the reason for the update remain retrievable

#### Scenario: Ambiguous update
- **WHEN** "I updated that issue already" could refer to several different targets or changes
- **THEN** the agent asks the focused clarification needed before completing uncertain intent

### Requirement: Existing PR decision storage remains separate
The feature SHALL leave canonical PR decision storage, buckets, and analysis history unchanged. Pending-work proposals SHALL NOT be encoded as decision observation text or require generalized issue decisions. Shared context and guidance SHALL be able to consult existing decisions without replacing them.

#### Scenario: Comment is completed
- **WHEN** the agent records a proposed PR comment as completed
- **THEN** that change does not implicitly alter the PR bucket or analysis record
- **AND** separately required PR analysis recording still uses the existing decision workflow

### Requirement: No pending-work approval or execution protocol
Retaining, viewing, selecting, or revising intent SHALL NOT constitute publication authority. Pending-work resources SHALL NOT require approval markers, immutable execution bundles, executable dependencies, or an automatic executor/result importer. Generating a handoff SHALL require a user request separate from merely storing intent.

#### Scenario: User keeps proposals
- **WHEN** the user decides several proposals are worth retaining
- **THEN** they remain stored without granting publication authority or generating a script automatically

#### Scenario: Pending-work resources load
- **WHEN** the package loads and exposes local pending-work tools
- **THEN** no GitHub-write executor or approval-granting tool is registered

### Requirement: Existing review-draft compatibility
Existing draft save/clear/list/load contracts and viewer access SHALL remain supported without destructive JSON migration. Event, body, inline comments, commit attribution, and review validation SHALL be preserved. Pending-work operations SHALL NOT replace PR analysis history, launch reviews or Benches, or infer approval from no findings.

#### Scenario: Existing installation adopts pending work
- **WHEN** an installation with JSON drafts and analysis decisions adopts pending-work storage
- **THEN** existing interfaces still locate and display the drafts without duplicates
- **AND** original JSON and saved analysis history remain available

#### Scenario: Existing tool saves a review
- **WHEN** a caller saves a valid prospective review through the existing interface
- **THEN** the result retains its compatible JSON output path and exposes its proposal identity and pending-work path
- **AND** inline comments and revision attribution are not lost

#### Scenario: Clear current review
- **WHEN** the existing clear tool clears a prospective review
- **THEN** that review no longer appears pending in either view
- **AND** other proposal kinds, historical content/outcomes, and analysis decisions remain intact
