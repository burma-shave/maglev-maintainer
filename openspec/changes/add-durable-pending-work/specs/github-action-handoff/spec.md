# Spec Delta

## Purpose

Help an agent and user turn selected pending proposals into human-verifiable privileged handoffs, with lightweight result feedback, without building a reusable executor or automated reconciliation system.

## ADDED Requirements

### Requirement: On-demand human-run handoff
Agent guidance SHALL generate handoffs only on user request for selected intent, defaulting to Bash unless the user requests another language or format. Generation and validation SHALL NOT execute publication or mark proposals completed. Human execution SHALL perform the shown writes without extra preview/apply gates unless requested.

#### Scenario: Default handoff
- **WHEN** the user asks for a script covering selected proposals without specifying a language
- **THEN** the agent prepares a Bash script and explains its targets, prerequisites, and execution effects
- **AND** no GitHub write occurs during generation or syntax checking

#### Scenario: User overrides the default
- **WHEN** the user requests a different language or handoff format
- **THEN** the agent follows that request while preserving explicit scope and human-verifiability

### Requirement: Script is the verification surface
Generated scripts SHALL expose targets, publication payloads, and GitHub writes in readable form with proposal/revision attribution. Simple loops over explicit targets and small named helpers SHALL be permitted. Encoded payloads, hidden runtime pending-work inputs, and abstractions that require tracing a generic execution framework SHALL be avoided.

#### Scenario: Repeated label changes
- **WHEN** selected intent applies the same label change to several explicit issues
- **THEN** the script can use a simple loop over visible issue identifiers
- **AND** the actual high-level write command and label changes remain easy to inspect

#### Scenario: Publishable text contains shell syntax
- **WHEN** an issue body or review contains quotes, substitutions, or shell metacharacters
- **THEN** its text remains visible and is passed as literal data rather than evaluated
- **AND** private supporting rationale is not silently added to the published body

### Requirement: Favor high-level GitHub workflows
Handoff guidance SHALL favor high-level `gh` commands and avoid `gh api` or raw REST/GraphQL fallbacks. When exact intent lacks suitable command support, the agent SHALL seek an efficient goal-preserving alternative with the user rather than defaulting to awkward repetitive manual steps. Changed semantics SHALL require explicit agreement.

#### Scenario: Exact thread operation is unsupported
- **WHEN** the proposed thread operation lacks a suitable high-level command
- **THEN** the agent discusses practical alternatives and their semantic differences
- **AND** it does not silently substitute a comment, inject a raw API call, or assign many repetitive manual changes

#### Scenario: No acceptable alternative
- **WHEN** no efficient alternative achieves the user's agreed goal
- **THEN** the unsupported intent remains pending while the user decides how to proceed
- **AND** the handoff does not claim to complete it

### Requirement: Explicit targets and visible safety checks
Generated handoffs SHALL use explicit repository/target identities and visible action-appropriate checks against conflicting remote changes where practical. They SHALL preserve unrelated labels, stop affected conflicting writes rather than silently adapting intent, and explain remaining check/write races and non-idempotent rerun risks.

#### Scenario: Description changed before execution
- **WHEN** a guarded description replacement detects remote content differing from the expected and desired content
- **THEN** the script skips or stops that write and reports the conflict without overwriting it

#### Scenario: Unrelated labels exist
- **WHEN** the script adds or removes selected labels
- **THEN** it changes only those labels and leaves unrelated labels untouched

### Requirement: Execution across user boundaries
Handoff guidance SHALL accommodate human execution via `su` using explicit absolute artifact/result paths and documented runtime/authentication prerequisites. It SHALL arrange agent-readable nonsensitive results without exposing credentials or requiring privileged writes to the pending-work store. Working directory or inherited user environment SHALL NOT be assumed.

#### Scenario: Human switches execution identity
- **WHEN** the human runs a generated script as another user with a different cwd and HOME
- **THEN** the script uses the explicit targets and agreed paths rather than repository or directory defaults
- **AND** the human can determine which prerequisites and authentication are required

#### Scenario: Result destination is unusable
- **WHEN** the agreed result location cannot be safely written or made readable to the agent
- **THEN** the script reports the problem before publication
- **AND** it does not expose credentials or broadly relax unrelated permissions to work around it

### Requirement: Lightweight revision-attributed feedback
Generated scripts SHALL provide lightweight result output identifying the script, attempted proposal IDs/revisions, and succeeded/failed/unknown outcomes, with remote identifiers or brief errors where available. Previously recorded outcomes SHALL remain available after later failures where practical. Missing output SHALL NOT imply that a remote write failed.

#### Scenario: Partial execution
- **WHEN** one proposal's write succeeds and a subsequent proposal's write fails
- **THEN** the result output distinguishes their outcomes and retains any captured remote identifiers
- **AND** it does not imply an all-or-nothing transaction

#### Scenario: Publication outcome cannot be established
- **WHEN** publication or result recording is interrupted or inconclusive
- **THEN** feedback identifies uncertainty where available
- **AND** guidance requires investigation before potentially duplicating a non-idempotent write

### Requirement: Conversational follow-up rather than automatic import
Agent guidance SHALL read results as evidence, match the attempted revisions, and establish outcomes with the user or read-only GitHub checks where needed before updating pending-work state. This change SHALL NOT provide a reusable executor, automatic result importer, approval protocol, or remote reconciliation engine.

#### Scenario: Results return to the agent
- **WHEN** the user supplies the result path after privileged execution
- **THEN** the agent can inspect it with ordinary artifact tools and update attributed proposal outcomes through local pending-work operations
- **AND** uncertain or older-revision outcomes do not automatically complete current intent

#### Scenario: User confirms work without a script result
- **WHEN** the user clearly confirms they performed the intended changes through another route
- **THEN** agent guidance permits attributed pending-work updates from that confirmation without requiring a generated script or result file
- **AND** any work outside the confirmed scope remains pending
