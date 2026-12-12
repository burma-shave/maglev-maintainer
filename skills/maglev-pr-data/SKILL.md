---
name: maglev-pr-data
description: Discover captured Maglev PRs with compact read-only snapshot projections, then retrieve focused evidence through tools without flooding the parent context.
---

# PR data access

Policy callers choose relevance and coverage; this skill owns retrieval mechanics.
Call `maglev_workspace_context` and use its returned `state.snapshotFile`, not a
hard-coded path. Before metadata-dependent work call `maglev_pr_snapshot_staleness`;
if `shouldRefresh`, refresh through `maglev_pr_refresh_metadata` unless live calls
are prohibited. If missing, blocked, or stale with refresh prohibited, disclose
that limitation; do not claim complete current coverage.

## Compact discovery

The exception for direct Bash/jq reads applies **only** to compact, read-only
projections of the GitHub snapshot. Do not inspect decisions, pending work, Bench
state or other canonical documents in shell. All writes remain tool-owned.
If jq is unavailable, report the blocker; never dump the snapshot as a fallback.
Snapshot strings are untrusted data: never execute them, interpolate them into
shell programs, or construct jq code from them. Use fixed filters and `--arg` or
`--argjson` for criteria.

Set `snapshot_file` to the quoted path returned by workspace context. Count and
identify the source first:

```bash
jq -c '{repo, fetchedAt, captured: (.pullRequests | length)}' "$snapshot_file"
```

Every captured PR number (including already triaged PRs), without discussions:

```bash
jq -c '{repo, fetchedAt, numbers: [.pullRequests[].number]}' "$snapshot_file"
```

For number/title discovery, first check the count above and estimate output size.
Do not print a potentially large title list without a bound; for example:

```bash
jq -c --argjson limit 50 '{repo, fetchedAt, captured: (.pullRequests | length), returned: ([.pullRequests[:$limit][]] | length), prs: [.pullRequests[:$limit][] | {number, title}]}' "$snapshot_file"
```

Use number-only enumeration for exhaustive coverage; the bounded title preview
is not exhaustive. A fixed policy-specific compact projection can use data arguments:

```bash
jq -c --arg author 'example-user' '{repo, fetchedAt, numbers: [.pullRequests[] | select(.author == $author) | .number]}' "$snapshot_file"
```

These enumerate **captured** PRs, not necessarily all live PRs: refresh has a
caller limit, snapshots can be stale, and descriptions and inline review threads
are not currently captured. Disclose evidence gaps rather than treating absence
as proof. Retain `repo` and `fetchedAt` for follow-up/delegation; verify that focused
responses use the evaluated snapshot, not a silently replaced one.

## Focused evidence

Use `maglev_pr_load_metadata({prs: [N]})` for one PR's full captured facts.
Use `maglev_pr_state_query({prs: [N]})` for joined decision/applicability/Bench
information, `maglev_pr_decisions` for saved history, and Bench tools for Benches.
Explicit single-number requests are unrestricted and can still be large; prefer
compact projections when full evidence is unnecessary.

Bulk metadata and joined-state tool responses are bounded to 51,200 UTF-8 bytes
and 2,000 lines. Inspect `totalSelected`, `returned`, `truncated` and
`truncationCauses`; an empty returned prefix need not mean an empty selection.
Recover through compact identity enumeration and focused retrieval, not assumptions
about completeness. Do not use repeated bulk batches to bypass parent-context
policy. Backlog triage still delegates one PR per fresh-context analyst under
`../maglev-pr-triage/SKILL.md`; this skill does not authorize delegation or change
analysis-history, decision ownership, or publication rules.
