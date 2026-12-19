# Proposal

## Why

The PR Analyst loads a skill that tells callers to discover multiple PRs and refresh snapshots, even though it may only examine one PR and cannot refresh. Its own prompt should suffice whether commissioned directly, by triage, or through the Investigator.

## What Changes

- **BREAKING**: Retire the standalone `maglev-pr-data` skill without an alias. Remove active references from tool guidance, recovery messages and documentation.
- Make the PR Analyst independent of inherited or manually loaded skills. Keep one-PR evidence retrieval and attribution instructions in its prompt.
- Have triage supply applicable criteria directly, retain compact snapshot enumeration for exhaustive requests, and keep refresh, acceptance and persistence in the maintainer session.
- Preserve focused retrieval, bulk budgets, and coverage reporting. Leave Investigator discovery unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-analysis`: Require skill-independent assignments and focused evidence access for both callers.
- `pr-data-access`: Replace the standalone discovery skill requirement with compact parent-side enumeration in triage and skill-independent recovery guidance.

## Impact

Affects the packaged PR Analyst, PR skills, extension guidance, resource and integration tests, README and project instructions. Callers referencing the retired skill must switch to triage for backlog selection or commission focused analysis. No new tools, agents, dependencies, state migration or queue policy changes.
