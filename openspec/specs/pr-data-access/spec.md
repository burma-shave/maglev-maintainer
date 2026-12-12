# pr-data-access Specification

## Purpose

Let workflows discover PRs without loading discussions into the parent session and distinguish complete results from bounded bulk responses.

## Requirements

### Requirement: Shared read-only discovery
The package SHALL provide a reusable `maglev-pr-data` skill permitting compact read-only Bash/jq projections of the GitHub snapshot located through workspace context. Guidance SHALL preserve freshness checks, refresh policy and tool ownership of all writes. This permission SHALL NOT extend to other canonical state files.

#### Scenario: Enumerate the entire captured backlog
- **WHEN** a parent needs every captured PR number, including previously triaged PRs
- **THEN** the skill explains how to obtain those numbers without returning full records or requiring the caller to know the snapshot layout

#### Scenario: Coverage is uncertain
- **WHEN** freshness cannot be established, refresh is prohibited while stale, or requested evidence is not captured
- **THEN** the skill directs callers to disclose the limitation rather than claim complete current coverage

#### Scenario: Joined information is needed
- **WHEN** a caller needs decisions or Bench state for a PR
- **THEN** guidance directs the caller to the relevant tools rather than shell inspection of those files

### Requirement: Focused retrieval remains unrestricted
`maglev_pr_state_query` and `maglev_pr_load_metadata` SHALL preserve existing responses without bulk output limits for a numbers selection explicitly targeting one PR, including implied numbers selection from a single PR argument.

#### Scenario: Large focused record
- **WHEN** the caller requests one PR by number and its record exceeds 50 KiB or 2,000 lines
- **THEN** the tool returns the full record without bulk truncation

### Requirement: Bounded bulk retrieval
Both tools SHALL limit bulk response text to at most 51,200 UTF-8 bytes and 2,000 lines, including metadata and warnings. Bulk includes explicit and implicit all, needs-inference and multiple requested PRs. Responses SHALL retain an ordered prefix of complete records, with no omitted records in tool details.

#### Scenario: Selection remains broad despite a small result
- **WHEN** a broad selection yields one oversized record, including through a caller limit of one
- **THEN** the bulk limits still apply and no partial record is returned

#### Scenario: A subsequent record crosses either limit
- **WHEN** adding the next complete record would exceed either limit
- **THEN** the tool stops before that record without skipping ahead or splitting JSON

#### Scenario: Results fit
- **WHEN** all selected records fit within both budgets and no caller limit excludes a record
- **THEN** all are returned in existing order without a truncation warning

### Requirement: Explicit coverage and recovery
Bulk responses SHALL provide parseable JSON with snapshot identity, total selected before caller limits, returned count and truncation status. They SHALL distinguish caller limits from output limits and direct callers to compact discovery or focused retrieval when output is curtailed. Any shortened auxiliary lists or warnings SHALL be identified as incomplete.

#### Scenario: First record exceeds budget
- **WHEN** no selected record prefix of positive length fits
- **THEN** the response reports zero returned, a positive total, output truncation and recovery guidance rather than implying an empty selection

#### Scenario: Caller limit and output limit both apply
- **WHEN** 20 records are selected, the caller limits the response to ten and only three fit
- **THEN** the response reports 20 selected, three returned, truncation and both causes
