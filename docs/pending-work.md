# Durable pending work

Canonical proposed GitHub changes live in `state/pending-work.json` under the
configured maintainer root. Supporting evidence and unaccepted child contributions
live in `pending-work/context/<contribution-id>/`. Neither path is inside a Bench.
Importing modules or building workspace context creates no directories or state.
Do not edit the JSON with ad-hoc scripts; use the local pending-work tools.

## Implementation validation

For `add-durable-pending-work`, validation on 2026-12-10 passed all 219 tests
(`npm test`), explicit per-file Node syntax checks for extensions/testdata/tests,
`bash -n testdata/handoff-example.sh`, `git diff --check`, and strict OpenSpec
validation. A separate isolated Pi extension load registered 29 tools and 11
commands without errors or startup state files. Syntax checks are not TypeScript
typechecking. Workflow fixtures cover canonical cross-tool review visibility,
retained evidence after simulated Bench removal, and byte-for-byte unchanged PR
decisions/history. GitHub commands were stubbed; no live publication, real Bench
closure, or privileged script execution was performed. See
[handoff validation limits](handoff-examples.md#validation-limits) for untested
live-GitHub and cross-user/ACL boundaries; ShellCheck was unavailable.

## Shared review operations

Review-draft save/clear/list/load and the viewer use canonical `pr-review` proposals
in this document, not separate per-PR JSON files or exports. Save returns
`proposalId` and `pendingWorkFile`; load/clear accept repository/PR or proposalId,
and list defaults to OneBusAway/maglev with explicit repository filtering.
Legacy files are not discovered, imported, migrated, adopted, or removed.

Common operations own storage and kind-specific operations own content checks.
Creating or changing review content through either interface performs read-only
GitHub head/diff validation and records the reviewed commit. Head movement or an
explicit commit differing from the current head blocks the save. Other kinds
remain local; reviews also permit local status, notes, and private-context-only
updates. These checks do not prove publication or gate a supported completion.
Offline review-content saves are not implemented. Saving or accessing drafts
never changes PR analysis decisions, launches a review/Bench, or generates a script.

## Format

The version-1 document contains `proposals` and `activities` arrays. Unsupported
versions, fields, targets, or malformed content are errors, never silently dropped.
Each proposal has a stable `id`, explicit `target`, `kind`, `payload`, private
`rationale`, `context` links, `activities` links, `disposition`, `notes`, and
`history`. Status is `pending`, `completed`, or `discarded`. History retains the
previous content and bookkeeping without another ID or execution record.
Notes contain an absolute UTC `at`, `source` (`user`, `agent`, or `result`), and
brief `text`; optional `outcome` is `succeeded`, `failed`, or `unknown`.
A note is an explanation, not an execution attempt record or completion trigger.

`revision` is an **optional content fingerprint** of target, kind, and payload.
It is not a unique publication revision, proof of posting, or a completion gate.
Notes need no fingerprint or execution-revision link. Local `editToken` values
cover the entire proposal (including private context/history), solely to reject
stale local edits; they are unrelated to remote publication evidence.

Supported kinds and payloads:

| Kind | Target | Payload |
| --- | --- | --- |
| issue-comment | issue + number | body |
| pr-comment | pr + number | body |
| pr-review | pr + number | event, body, comments, optional commit_id |
| issue-create | repository | title, body, optional labels |
| thread-resolve | pr + number + threadId | resolved boolean |
| pr-description | pr + number | body (may be empty) |
| labels | issue/pr + number | add and remove arrays (no overlap) |

Every target has an explicit `owner/repository`. Review comments contain path,
positive line, LEFT/RIGHT side, and body. Proposed text is stored literally as
JSON strings, separate from private reasons and evidence. Agents may check GitHub
read-only whenever useful. Review-content saves require the head/diff validation
described above; other proposal kinds do not require a GitHub check. Saving a
proposal never requires publication authorization, an executable plan, or a
supported high-level write command.

This complete example validates using the production parser; no fingerprint is
required:

```json
{
  "schemaVersion": 1,
  "activities": [{
    "id": "triage-2026-12-10", "summary": "Issue triage",
    "context": [], "notes": [{"at": "2026-12-10T12:00:00Z", "text": "Issue 8 needs no change"}]
  }],
  "proposals": [{
    "id": "proposal-example", "kind": "issue-comment",
    "target": {"repo": "OneBusAway/maglev", "type": "issue", "number": 7},
    "payload": {"body": "Please add a reproduction."},
    "rationale": "The report does not identify the failing input.",
    "context": ["https://github.com/OneBusAway/maglev/issues/7"],
    "activities": ["triage-2026-12-10"], "disposition": "pending",
    "notes": [], "history": []
  }]
}
```

## Filesystem mechanics versus domain ownership

Storage owns the canonical location and `storage-layout.ts` supplies lock and
temporary-sibling paths. `storage-filesystem.ts` supplies root-free native I/O;
`PendingStoreOptions.fs` injects the required subset, including lock mechanics.
The pending-work store still owns validation, local edit tokens, history,
complete locked transactions, stale manual-edit detection, exclusive `wx`
mode-0666 temporary creation (filtered by operator umask/default ACLs), atomic rename and temporary cleanup. It deliberately
does not delegate this protocol to the weaker generic `atomicWriteJson` helper.
Filesystem access alone grants no publication or cleanup authorization.

`tests/pending-work-store.test.ts` verifies independent cross-process updates,
stale edits, malformed documents, cancellation, injected interrupted writes and
rename failures, temporary modes and cleanup. Tests operate only on isolated
fixtures; external editors racing the final rename remain outside the guarantee.

## Local storage safety

Mutations hold `state/pending-work.json.lock` across read, validation, change,
and atomic JSON replacement. They reuse decision-lock ownership, bounded wait,
and cancellation safeguards, but use a separate file/lock and do not change
PR decisions. Never steal locks by age or PID; see
[manual lock recovery](decision-mutation-locking.md) (apply the procedure to the
pending-work lock, not the decisions lock).

Load selected proposals to obtain their current local edit tokens before updating.
Concurrent edits to different proposals preserve each other. A stale edit to the
same proposal is rejected, including changes to private reasons or notes.
Reload and reconsider the change rather than blindly retrying. A final raw-file
comparison detects manual edits made during a transaction up to the pre-rename
check. Manual editors bypass locks and can still race that last check and rename;
there is no guarantee against arbitrary external writers. Atomic replacement
prevents readers seeing partial JSON; it is not a remote publication transaction
or a guarantee of power-loss durability.

Useful earlier content and dated notes survive updates and status changes.
Clear user confirmation can establish completion without output or a remote check.
Partial completion keeps remaining work pending. Failure/missing output can mean
uncertain publication: keep a visible note and investigate before repeating writes.
No outcome or fingerprint automatically completes a proposal.

## Child contributions and cleanup

Use `maglev_pending_work_context` with `action: "create"` and a summary for a
unique durable contribution directory. Give each child its own returned path;
children leave targets, reasons, proposed text, evidence, sources, and uncertainties
in that directory, not in a Bench checkout. `action: "list"` discovers contributions
and reports canonical references. A contribution is not an accepted proposal.
The parent reads the contributions, compares related existing work across
activities, and accepts changes into canonical JSON one at a time through local
tools. Link useful sources and retain disagreements rather than silently merging.
Do not launch children unless delegation is authorized.

Cleanup is explicit and plans by default. Coordinate with child writers first.
Only request `action: "cleanup", apply: true` after an explicit housekeeping
request. Supply `incorporated`, `noUnresolvedOrUniqueEvidence`, and an explanation
of why deletion is safe. These are parent judgments, not automatic acceptance or
publication markers. Cleanup refuses references in current proposals, retained
history, notes, or activities, even when proposals are discarded or completed.
Relative links mentioning the contribution ID are protected too. Unresolved or
uniquely useful material must stay; age or Bench closure is never a deletion reason.
Do not remove historical references merely to satisfy cleanup. Preserve useful
sources elsewhere before considering unreferenced contributions disposable.
The tool cannot exclude arbitrary external editors or active child writers;
coordinate them rather than treating a reference check as a universal guarantee.
