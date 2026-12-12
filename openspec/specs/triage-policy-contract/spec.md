# triage-policy-contract Specification

## Purpose

Provide a minimal policy interface shared by policy instances, authoring guidance and triage progress consumers without coupling policies to a persistence implementation.

## Requirements

### Requirement: Explicit stable policy identity
A policy participating in tracked triage SHALL declare a nonempty `policy_id` as a stable lowercase kebab-case identifier. The ID SHALL identify the policy independently of its skill name, filename, display title and invocation. IDs SHALL be unique among distinct policies in a tracking request.

#### Scenario: Skill is renamed
- **WHEN** a policy's skill name or location changes but its declared policy ID does not
- **THEN** progress consumers continue to identify the same policy

#### Scenario: Missing or malformed identity
- **WHEN** tracked triage receives a policy with no ID, a blank ID or an ID outside lowercase kebab-case syntax
- **THEN** it rejects the contract before recording or matching progress and does not derive an ID from a skill name

#### Scenario: Distinct policies share an ID
- **WHEN** a caller prepares a tracked run containing distinct policy instances declaring the same ID
- **THEN** it reports the identity conflict and does not treat them as independently tracked checks

### Requirement: List-valued applicability
A policy SHALL declare `applicability` as a nonempty, duplicate-free list of supported target types. Initially supported entries SHALL be `issue` and `pr`. Scalar values, including `both`, SHALL be rejected. Consumers SHALL validate each entry against supported types rather than define combination values.

#### Scenario: One policy assesses issues and PRs
- **WHEN** a policy declares `applicability: [issue, pr]`
- **THEN** the contract permits assessment of both target types

#### Scenario: Invalid applicability
- **WHEN** applicability is absent, empty, scalar, contains duplicates or contains an unsupported type
- **THEN** contract validation fails with an actionable explanation

#### Scenario: Policy does not apply to a target
- **WHEN** a valid issue-only policy is considered for a PR
- **THEN** progress checking reports the target as not applicable and checkpoint recording is refused for that policy-target pair

### Requirement: Shared interface independent of tracking implementation
Policy declarations and progress tracking SHALL depend on the same minimal contract. Tracking SHALL consume declared identity and applicability without requiring policy-specific implementation code. The contract SHALL NOT require policies to define checkpoint files, queue buckets, verdict schemas or persistence tools.

#### Scenario: A new conforming policy is introduced
- **WHEN** a policy declares a valid new ID and supported applicability
- **THEN** progress tracking can accept its descriptor without adding a policy-specific branch or registering its skill path

### Requirement: Policy authoring guidance
The package SHALL provide a discoverable `maglev-policy-authoring` skill explaining required contract fields, stable-ID ownership, applicability validation and valid examples. It SHALL distinguish policy rules from shared orchestration and tracking, and explain that policy changes currently require explicit reassessment or checkpoint reset rather than automatic version invalidation.

#### Scenario: Author creates a policy skill
- **WHEN** an author follows the authoring skill
- **THEN** the guidance shows a skill declaration with a stable policy ID and list-valued applicability, including issue-only, PR-only and issue-plus-PR examples
- **AND** it explains that existing skills lacking these fields cannot participate in tracked triage without explicitly adopting the contract

#### Scenario: Author changes policy rules
- **WHEN** an author changes rules without changing the policy's identity
- **THEN** the guidance instructs them to force reassessment or reset affected checkpoints and does not claim timestamps detect the rule change
