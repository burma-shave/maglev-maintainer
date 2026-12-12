# policy-triage-progress Specification

## Purpose

Reduce repeated issue and PR policy assessments using contract-dependent, best-effort timestamp checkpoints while preserving existing review, history and action boundaries.

## Requirements

### Requirement: Contract-dependent checkpoint identity
Tracking SHALL validate the shared policy contract before using progress. Checkpoints SHALL be isolated by repository, target type, positive target number and `policy_id`. Recording SHALL require that the policy applies to the target. No workflow name, skill filename or previous PR queue decision SHALL substitute for a policy declaration.

#### Scenario: Policies progress independently
- **WHEN** cache and parameter policies assess the same target and only cache has a matching checkpoint
- **THEN** cache can be skipped while parameter still requires assessment

#### Scenario: Target identities are isolated
- **WHEN** two checkpoint requests differ in repository, target type, number or policy ID
- **THEN** progress for one does not establish progress for the other

#### Scenario: Invalid or inapplicable policy
- **WHEN** a checkpoint request lacks a valid contract or its target is outside declared applicability
- **THEN** invalid contracts are rejected and inapplicable targets cannot create checkpoints

### Requirement: Timestamp-based check results
A read-only progress check SHALL return `skip` for a matching checkpoint and usable current timestamp, `assess` for missing checkpoints, changed or missing timestamps, or explicit force, and `not-applicable` for excluded target types. Results SHALL include concrete reasons and distinguish a best-effort timestamp match from verified evidence coverage.

#### Scenario: Previously completed target is unchanged
- **WHEN** current GitHub `updatedAt` equals the checkpoint's evaluated update instant
- **THEN** checking returns `skip` without modifying state or creating a new assessment record

#### Scenario: Target changes or has no usable timestamp
- **WHEN** the current timestamp differs from the saved timestamp, is absent or is invalid
- **THEN** checking returns `assess` and explains the changed or unknown timestamp basis

#### Scenario: Force bypasses a match
- **WHEN** force is explicitly requested for an applicable target with a matching checkpoint
- **THEN** checking returns `assess` without deleting the old checkpoint or advancing progress

### Requirement: Only accepted completed work advances progress
Recording SHALL require explicit confirmation that assessment completed, was accepted by its supervising caller and that required outcome/history persistence succeeded. Failed, incomplete, blocked or unaccepted attempts SHALL NOT advance a checkpoint. A successful child-process exit alone SHALL NOT count as a completed assessment.

#### Scenario: Analysis or required persistence fails
- **WHEN** the assessment is incomplete or its required PR history or pending-work save fails
- **THEN** recording refuses to advance progress and the next check remains eligible for assessment

#### Scenario: A fully assessed outcome needs a human decision
- **WHEN** a completed and accepted assessment reports an unresolved owner decision and its required records were saved
- **THEN** its checkpoint can advance without implying that the owner decision or proposed action is complete

### Requirement: Preserve evaluated timestamp attribution
A checkpoint SHALL contain the target update timestamp actually evaluated and a separate completion timestamp. Recording SHALL reject missing or invalid evaluated timestamps, SHALL NOT substitute a newer fetched timestamp, and SHALL NOT replace an existing checkpoint with an older evaluated update instant. Repeating the same evaluated timestamp SHALL be idempotent.

#### Scenario: Target changes before checkpoint save
- **WHEN** assessment evaluated timestamp A and the target changes to B before recording
- **THEN** recording retains A and a subsequent check against B requires assessment

#### Scenario: Older result arrives late
- **WHEN** a checkpoint already records B and a delayed assessment records an earlier evaluated timestamp A
- **THEN** the checkpoint remains at B and the record result explains that the older progress did not replace it

#### Scenario: Retry after an uncertain save
- **WHEN** recording repeats the same target, policy and evaluated update timestamp
- **THEN** it does not create duplicate progress or restamp the original completion as a new assessment

### Requirement: Explicit scoped reset
Tracking SHALL support explicitly requested checkpoint reset scoped by repository and policy ID, optionally narrowed to a target. Reset SHALL affect only progress checkpoints and SHALL NOT delete PR analysis history, queue decisions, pending proposals or unrelated progress. Policy edits SHALL NOT be claimed to invalidate timestamp matches automatically.

#### Scenario: Rules change without target updates
- **WHEN** the caller explicitly resets checkpoints for a changed policy
- **THEN** subsequent checks require assessment within that scope even if target timestamps are unchanged
- **AND** checkpoints for other policies remain intact

### Requirement: Tool-owned durable state
Progress SHALL be a separate canonical document beneath the configured maintainer root with its owning tool exposed through workspace context. Checks and discovery SHALL remain read-only. Mutations SHALL serialize the complete read-modify-write and publish atomically, preserve unrelated entries and reject malformed existing state rather than silently replacing it.

#### Scenario: Concurrent independent completions
- **WHEN** two processes record progress for different policy-target keys concurrently
- **THEN** both accepted checkpoints survive

#### Scenario: State document is malformed
- **WHEN** recording encounters malformed existing progress state
- **THEN** it reports an actionable error and leaves the document unchanged

#### Scenario: Check an unprovisioned installation
- **WHEN** checking progress before the managed root or progress document exists
- **THEN** it reports no checkpoint without creating files or directories

### Requirement: Preserve existing history and action boundaries
A checkpoint SHALL NOT replace PR recommendation applicability or required analysis-history records, certify code-review coverage, authorize publication, or complete an outstanding action. Tracking guidance SHALL require callers to retain visibility of related pending proposals and unresolved decisions when assessment is skipped, and to disclose timestamp-only limitations.

#### Scenario: Skipped assessment has pending work
- **WHEN** a target is skipped by a timestamp match and has an unresolved proposal or owner decision
- **THEN** caller guidance requires surfacing that work separately rather than treating the target as resolved

#### Scenario: Timestamp match is used before an action
- **WHEN** a caller considers a separately authorized closure or other GitHub write
- **THEN** the checkpoint provides no action authorization and does not replace live safeguard checks

#### Scenario: Reused checkpoint and existing PR freshness
- **WHEN** policy tracking returns a timestamp match for a PR
- **THEN** existing head/discussion-based queue applicability and code-review history checks retain their independent meanings
