# pr-investigation Specification

## Purpose

Keep investigation planning, intermediate comparisons and analyst exchanges out of the maintainer’s conversation while preserving the evidence needed to act on findings.

## Requirements

### Requirement: Commission a scoped investigation
The maintainer-facing session SHALL be able to give a read-only Investigator an objective, scope, authorized evidence and relevant constraints for issues, PRs or both. The Investigator SHALL plan in a separate context, discover compact candidates independently, refine searches and pursue relevant in-scope leads without requiring a target list or individual questions. It MUST respect narrower caller selections.

#### Scenario: The maintainer supplies an objective rather than a questionnaire
- **WHEN** asked whether open PRs affecting an endpoint make incompatible assumptions about an input
- **THEN** the Investigator identifies relevant candidates and asks about comparable operations, versions, inputs and expected outcomes without requiring the maintainer to plan individual assignments

#### Scenario: New vocabulary reveals historical work
- **WHEN** an issue answer identifies an earlier term for the subject and historical work is in scope
- **THEN** the Investigator can search that term for closed issues and historical PRs, including unlinked candidates

#### Scenario: A lead exceeds a fixed selection
- **WHEN** the caller restricts the inquiry to two issues that reference a PR
- **THEN** the Investigator can report the lead but does not investigate the PR

### Requirement: Keep PR histories separate
The Investigator SHALL delegate in bounded batches of at most three active analysts total, using a fresh Issue Analyst or PR Analyst context per corresponding target. It MUST NOT retrieve full histories, substitute its own analysis for unavailable delegation or expand the authorized scope. Analysts MUST NOT load linked targets. The Investigator SHALL deduplicate leads and reuse relevant answers.

#### Scenario: Two PRs refer to one another
- **WHEN** both PRs are open and in scope and each references the other
- **THEN** each analyst examines only its own target and the Investigator compares their attributed answers

#### Scenario: Nested delegation is unavailable
- **WHEN** the Investigator cannot launch analysts because of a delegation restriction
- **THEN** it reports the blocker and affected coverage without implying the PRs were examined or forwarding their histories

#### Scenario: Circular mixed references
- **WHEN** an issue and an open PR link back to each other
- **THEN** each gets its own specialist and the cycle does not trigger duplicate assignments

### Requirement: Synthesize findings with explicit coverage
The Investigator SHALL compare answers under comparable conditions, pursue material ambiguities or disclose them, and return concise findings, decisive evidence, limitations and coverage instead of routine intermediate exchanges. It MUST distinguish examined, omitted and blocked targets, qualify incomplete discovery, and separate explicit claims, inferred relationships and established facts.

#### Scenario: Similar tests do not establish a conflict
- **WHEN** one analyst reports rejection of an empty parameter and another reports a default value for an omitted parameter
- **THEN** the Investigator seeks evidence about the same input and API version or leaves the conflict unestablished

#### Scenario: Coverage is partial
- **WHEN** one selected PR cannot be loaded and another was omitted from the investigation
- **THEN** the Investigator distinguishes both from examined PRs and limits its conclusions to the evidence obtained

#### Scenario: A merged fix predates another report
- **WHEN** a closed issue cites a merged PR and a later issue describes similar symptoms
- **THEN** the Investigator explains the timeline without asserting current behavior or a common cause solely from closure, merge or similarity

### Requirement: Follow up on an investigation
The maintainer-facing session SHALL be able to resume an available Investigator for follow-ups. The Investigator SHALL reuse relevant prior work, direct further questions to the relevant issue or PR analysts and distinguish changes in evidence from corrections to its reasoning. If context is unavailable, a replacement Investigator MUST re-establish the relevant basis or disclose gaps.

#### Scenario: A narrower follow-up
- **WHEN** the maintainer asks whether a reported conflict also applies to an earlier API version
- **THEN** the Investigator checks the relevant answers and pursues missing details without treating evidence for the later version as proof about the earlier one

### Requirement: Preserve decision and recordkeeping authority
The Investigator SHALL pass through each attempt's target, scope, status, result, references, actual capture, applicable revision and discussion basis, and limitations, including failures and unknown attribution. It MUST NOT write state, adopt recommendations, publish, conduct code review or run policy screening. Only the maintainer-facing session accepts results and persists required PR history. Issue findings remain investigation results, not issue decisions.

#### Scenario: The maintainer-facing session rejects a recommendation
- **WHEN** the maintainer-facing session finds a recommendation unsupported
- **THEN** it preserves required analysis history and limitations without adopting the recommendation or marking code review complete

#### Scenario: The snapshot advances during synthesis
- **WHEN** a new snapshot arrives after an analyst evaluated an earlier head
- **THEN** the Investigator passes through the earlier snapshot, head and human discussion watermark as reported without filling gaps from the newer snapshot

#### Scenario: A mixed inquiry includes a failed open PR attempt
- **WHEN** an issue is examined but an assigned open PR cannot be loaded
- **THEN** the parent receives both outcomes, records the failed PR attempt under existing history rules and creates no issue history record

### Requirement: Discover compact candidates without skills
The Investigator SHALL use its own prompt, existing tools and authorized read-only commands without inheriting or loading skills. It SHALL search OneBusAway/maglev by topic, kind and lifecycle, returning bounded identities, titles, locators, lifecycle evidence, capture time and scope rather than histories. It MUST disclose continuation, incomplete results and failures, and leave unconfirmed merge status unknown.

#### Scenario: Historical search reaches a limit
- **WHEN** discovery without skills finds unlinked closed issues and PRs but reaches a result cap
- **THEN** the Investigator distinguishes confirmed merged and unmerged results from unknowns and refines the search or reports partial coverage

#### Scenario: Live access prohibited
- **WHEN** only supplied candidates are authorized
- **THEN** the Investigator uses those candidates without live requests and discloses discovery limits

### Requirement: Distinguish historical PR leads from examined targets
The Investigator SHALL route open and closed issues to the Issue Analyst and selected open PRs to the existing PR Analyst. It MUST report relevant closed or merged PRs as unexamined leads, not retrieve their histories or delegate their analysis. It MUST NOT infer closure from snapshot absence.

#### Scenario: A closed issue references a merged PR
- **WHEN** discovery finds a closed issue, its associated merged PR and a related open PR
- **THEN** the Investigator can commission the issue and open PR separately and report the merged PR as a lead without counting it as an analysis attempt
