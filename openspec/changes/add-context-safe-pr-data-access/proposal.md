# Proposal

## Why

A discovery request for 74 PRs returned 1,965,100 bytes of joined state before the parent could delegate any analysis. Policy skills need a lightweight way to enumerate PRs, and accidental bulk reads should not consume an entire session.

## What Changes

- Introduce `maglev-pr-data` to teach compact, read-only Bash/jq discovery against the configured GitHub snapshot and focused retrieval through existing tools.
- Align package guidance so policy skills can specify coverage and delegation without knowing storage paths or query mechanics.
- **BREAKING**: Bulk `maglev_pr_state_query` and `maglev_pr_load_metadata` responses may return fewer records than requested. Bound responses to 50 KiB and 2,000 lines, report omissions and retain only complete records.
- Preserve explicit single-PR retrieval without a new cap.

## Capabilities

### New Capabilities

- `pr-data-access`: Shared snapshot discovery guidance and bounded retrieval of PR facts and joined state.

### Modified Capabilities

None. Recommendation freshness and applicability rules remain unchanged.

## Impact

Affects package skills, tool guidance, response formatting, documentation, tests and bulk consumers. Direct projection uses installed Bash and jq; no new query service or storage migration is required. Personal policy skill edits are separate work.
