# pr-investigation Specification

## Purpose

Keep investigation planning, intermediate comparisons and analyst exchanges out of the maintainer’s conversation while preserving the evidence needed to act on findings.

## Requirements

### Requirement: Commission a scoped investigation
The maintainer-facing session SHALL be able to give a read-only Investigator subagent an objective, scope, authorized evidence and relevant constraints. The Investigator SHALL plan the inquiry in a separate context, select candidates within scope using compact discovery and formulate focused questions for analysts.

#### Scenario: The maintainer supplies an objective rather than a questionnaire
- **WHEN** asked whether open PRs affecting an endpoint make incompatible assumptions about an input
- **THEN** the Investigator identifies relevant candidates and asks about comparable operations, versions, inputs and expected outcomes without requiring the maintainer to plan individual assignments

### Requirement: Keep PR histories separate
The Investigator SHALL delegate in bounded batches, using a fresh PR Analyst context per PR. It MUST NOT substitute bulk retrieval of histories for unavailable delegation or expand the authorized scope on its own.

#### Scenario: Two PRs refer to one another
- **WHEN** both PRs are in scope and each references the other
- **THEN** each analyst examines only its own target and the Investigator compares their attributed answers

#### Scenario: Nested delegation is unavailable
- **WHEN** the Investigator cannot launch analysts because of a delegation restriction
- **THEN** it reports the blocker and affected coverage without implying the PRs were examined or forwarding their histories

### Requirement: Synthesize findings with explicit coverage
The Investigator SHALL compare answers under comparable conditions, pursue material ambiguities or disclose them, and return concise findings, decisive evidence, limitations and coverage instead of routine intermediate exchanges. It MUST distinguish examined, omitted and blocked targets and qualify conclusions when discovery is incomplete.

#### Scenario: Similar tests do not establish a conflict
- **WHEN** one analyst reports rejection of an empty parameter and another reports a default value for an omitted parameter
- **THEN** the Investigator seeks evidence about the same input and API version or leaves the conflict unestablished

#### Scenario: Coverage is partial
- **WHEN** one selected PR cannot be loaded and another was omitted from the investigation
- **THEN** the Investigator distinguishes both from examined PRs and limits its conclusions to the evidence obtained

### Requirement: Follow up on an investigation
The maintainer-facing session SHALL be able to resume an available Investigator for follow-ups. The Investigator SHALL reuse relevant prior work, direct further questions to the relevant analysts and distinguish changes in evidence from corrections to its reasoning. If context is unavailable, a replacement Investigator MUST re-establish the relevant basis or disclose gaps.

#### Scenario: A narrower follow-up
- **WHEN** the maintainer asks whether a reported conflict also applies to an earlier API version
- **THEN** the Investigator checks the relevant answers and pursues missing details without treating evidence for the later version as proof about the earlier one

### Requirement: Preserve decision and recordkeeping authority
The Investigator SHALL pass the maintainer-facing session the scope, status, result, evidence references, actual revision and discussion basis, and limitations for each attempted analysis, including failures and unknown attribution. It MUST NOT write state, adopt recommendations, publish, conduct code review or run policy screening. The maintainer-facing session alone SHALL handle acceptance and required persistence.

#### Scenario: The maintainer-facing session rejects a recommendation
- **WHEN** the maintainer-facing session finds a recommendation unsupported
- **THEN** it preserves required analysis history and limitations without adopting the recommendation or marking code review complete

#### Scenario: The snapshot advances during synthesis
- **WHEN** a new snapshot arrives after an analyst evaluated an earlier head
- **THEN** the Investigator passes through the earlier snapshot, head and human discussion watermark as reported without filling gaps from the newer snapshot
