# Policy triage progress

`maglev_policy_progress` owns `Storage.policyProgressFile` (conventionally
`state/policy-progress.json`), discovered through workspace context. This is
latest-successful progress, not an assessment ledger or verdict store. The shared
[policy contract](triage-policy-contract.md) is required; no inferred legacy
checkpoints, skill-name fallback or migration exists.

## API

All operations restrict `repo` to the configured Maglev repository and compare
its owner/name case-insensitively. Target numbers are positive safe integers;
target types are `issue` or `pr`. Check/record require an explicit `policy`.
ISO timestamps must contain a timezone; matching compares parsed instants.

A check is read-only, including on a missing maintainer root:

```json
{"operation":"check","repo":"OneBusAway/maglev","targetType":"issue","number":123,"policy":{"policy_id":"cache-policy-triage","applicability":["issue","pr"]},"updatedAt":"2026-12-12T12:00:00Z"}
```

It returns `status`, `reason`, key, compared timestamps, retained `checkpoint`
(or null), and a timestamp-only heuristic disclosure. Results:

- `skip` / `timestamp-match`: unchanged evaluated instant.
- `assess` / `no-checkpoint`, `timestamp-changed`, `missing-current-timestamp`,
  `invalid-current-timestamp`, or `forced`.
- `not-applicable` / `policy-excludes-target`: valid excluded target.

Malformed contracts/keys are errors, not matches. `force: true` bypasses a match
without deleting it. A failed forced assessment leaves the prior checkpoint
reusable. If rule changes make old completions unusable, reset first, rather
than merely forcing once.

Record only after parent acceptance and required saves:

```json
{"operation":"record","repo":"OneBusAway/maglev","targetType":"issue","number":123,"policy":{"policy_id":"cache-policy-triage","applicability":["issue","pr"]},"evaluatedUpdatedAt":"2026-12-12T12:00:00Z","completed":true,"accepted":true,"requiredRecordsSaved":true}
```

All three attestations must be literally true. They are supervisor attestations,
not automatic cross-store proof. The store assigns a separate completion time.
Results include `status` (`recorded`, `unchanged`, `ignored-older`) and the retained
checkpoint. Identical evaluated instants preserve original spelling/completion
time and do not republish. Late older results cannot regress progress.

If work evaluated A and the target advanced to B during analysis, record A, not
B. The next check of B still assesses. Never acquire a new timestamp just to
stamp completed work.

Explicitly reset one policy, optionally one complete target pair:

```json
{"operation":"reset","repo":"OneBusAway/maglev","policy_id":"cache-policy-triage","target":{"targetType":"issue","number":123}}
```

Omit `target` to reset that repository/policy only. There is no implicit
all-policies reset. The result is `removed`, a count. Stop or drain in-flight
assessments in the scope first: reset does not cancel workers and an old worker
can recreate progress. No generation/scheduler protocol is provided.

## Ordering and failures

1. Caller obtains fresh GitHub `updatedAt` and reads the declared policy contract;
   validate selected distinct-policy IDs before dispatch.
2. Check before dispatch. Disclose stale/offline evidence. The tool does not
   fetch GitHub, measure transport freshness or establish backlog completeness.
3. Assess, then parent accepts evidence/completeness, not merely child exit.
4. Save required PR analysis history via decisions and proposals via pending
   work (including settled actionable reviews via review-draft tools).
5. Record the checkpoint last using the evaluated timestamp. Failed/incomplete,
   blocked or unaccepted work and failed required saves must not advance progress.

If outcome/history saves succeed but the progress save fails, report the failure
and retry the same record input. There is no cross-store transaction or new
attempt-history ledger. An unresolved owner decision can coexist with completed
accepted classification if required records were saved; evidence gaps cannot.

## Boundaries

A timestamp match is a best-effort heuristic, not verified evidence coverage:
changes on other evidence surfaces or to policy rules may be missed, while
irrelevant timestamp changes can cause reassessment. No automatic policy version
invalidation exists. Preserve PR snapshot freshness, head/discussion queue
applicability and same-SHA code-review history guardrails independently.

A pure skip is not a new analysis and creates no new analysis record. Every
attempted PR analysis still requires its existing durable record, including
failed/incomplete attempts. Surface related pending proposals and unresolved
owner decisions even when skipping; reuse does not resolve actions or erase
pending work. A checkpoint never approves code, authorizes publication, replaces
live action safeguards, or completes a proposed action.

## Persistence

Version 1 stores a `checkpoints` array keyed by repo/type/number/policy_id, each
with `evaluatedUpdatedAt` and `completedAt`. Missing files mean no progress.
Malformed versions/entries and duplicate keys fail closed without replacement.
Mutations lock the complete read-modify-write using the existing no-age-stealing
protocol, then atomically publish. Ordinary files use 0666, directories 0777,
filtered by operator umask/default ACLs; no permission repair. See
[decision locking](decision-mutation-locking.md) for lock safety/recovery; the
progress file has its own lock and does not change decision-lock semantics.

Personal policies and alignment need separately authorized adoption; installing
this mechanism does not change or run them.
