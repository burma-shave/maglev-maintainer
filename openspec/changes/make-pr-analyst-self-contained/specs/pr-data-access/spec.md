# Spec Delta

## MODIFIED Requirements

### Requirement: Shared read-only discovery
The package SHALL retire the standalone `maglev-pr-data` skill. PR triage SHALL guide the maintainer-facing session in compact read-only Bash/jq projections of the GitHub snapshot located through workspace context. The session SHALL own freshness checks and any permitted refresh. This permission SHALL NOT extend to other canonical state files or writes. Tool guidance and recovery messages MUST NOT depend on the retired skill.

#### Scenario: Enumerate the entire captured backlog
- **WHEN** a parent needs every captured PR number, including previously triaged PRs
- **THEN** triage explains how to obtain those numbers and snapshot identity without returning full records or requiring the caller to know the snapshot layout

#### Scenario: Coverage is uncertain
- **WHEN** freshness cannot be established, refresh is prohibited while stale, or requested evidence is not captured
- **THEN** triage directs callers to disclose the limitation rather than claim complete current coverage

#### Scenario: Joined information is needed
- **WHEN** a caller needs decisions or Bench state for a PR
- **THEN** guidance directs the caller to the relevant tools rather than shell inspection of those files

#### Scenario: Bulk response omits selected records
- **WHEN** the response budget prevents returning all selected records
- **THEN** recovery guidance identifies compact enumeration or focused single-PR retrieval and snapshot identity checks without requiring a standalone data skill or suggesting bulk history loading in the parent
