# Readable GitHub handoffs

Generate a script only on a separate user request; keeping/selecting proposals is
not a script request or publication authorization. Default to standalone Bash;
respect language/format overrides. Use `maglev_workspace_context` and place generated
scripts in `artifacts.generatedScriptsDir`, requesting executable mode `0777`
filtered by operator umask/default ACLs (typically `0775` or `0770`), with explicit
absolute paths. Add execution to a newly generated existing file without stripping
inherited group write or ACL access; do not prescribe fixed `chmod 0755`.
Never execute a generated script to validate it. `bash -n` and stubbed `gh` tests
are safe; generation and syntax validation neither publish nor complete proposals.

## Visible commands, literal payloads

Prefer high-level commands, not `gh api` or raw REST/GraphQL. Show every target,
posted text, and write. Private reasons belong in comments, not posted bodies.
Proposal IDs/fingerprints are optional references, not required execution metadata.
Do not read pending-work JSON at runtime, encode text, or use `eval`. Default to
`--body-file -` with a quoted, noncolliding heredoc immediately attached to each
write command. Keep the target, action, and exact text together; do not stage
ordinary comment, issue, review, or description bodies in files and load them later.
Reserve files for operations that genuinely require them, explain why, and create
any temporary files securely with cleanup traps. Output capture is separate from
payload delivery and does not require moving posted text away from its command.

For example, selected actions can use:

```bash
# Examples, not an instruction to perform all these writes.
gh issue comment 7 --repo ExampleOrg/transit --body-file - <<'ISSUE_COMMENT'
Please add tests for empty input.
ISSUE_COMMENT

gh pr comment 9 --repo ExampleOrg/transit --body-file - <<'PR_COMMENT'
Does this preserve compatibility for empty input?
PR_COMMENT

gh issue create --repo ExampleOrg/transit --title 'Handle empty input' --body-file - <<'ISSUE_BODY'
Track regression coverage for empty input.
ISSUE_BODY

gh pr review 9 --repo ExampleOrg/transit --request-changes --body-file - <<'REVIEW_BODY'
Please address the agreed body-only finding: empty input must return an empty result.
REVIEW_BODY

gh pr edit 9 --repo ExampleOrg/transit --body-file - <<'DESCRIPTION'
Updated PR description with the agreed test plan.
DESCRIPTION
for issue in 7 8 10; do
  gh issue edit "$issue" --repo ExampleOrg/transit --add-label needs-tests --remove-label triage
done
```

The review command submits a body-only review; it does not submit inline comments.
If high-level commands cannot express inline review submission or thread resolution,
discuss efficient practical alternatives and obtain agreement on any change in
meaning. A follow-up comment does not resolve individual threads. Do not silently
substitute it, fall back to APIs, or assign many awkward manual steps. Leave that
work pending when there is no acceptable agreed alternative.

## Bounded standalone example

[`../testdata/handoff-example.sh`](../testdata/handoff-example.sh) is a documentation
fixture with hypothetical literal targets, a comment containing shell-like text,
a simple selected-label loop, an explicitly agreed body-only review, and a guarded
description replacement. Every posted body is an inline quoted heredoc beside its
write. Temporary description snapshots are used only for exact-byte conflict checks,
not as submission payloads. It is not a reusable executor or result importer. Do not
run it against live GitHub. The tests copy it into temporary directories and supply
a fake `gh`; no live publication or canonical pending-work mutation occurs.

The checks are visible and action-specific: compare the expected head before a
review, compare exact expected/desired description bodies, stop on conflicting
content, and add/remove only selected labels. GitHub may change between a check
and write. Reruns can duplicate comments/issues/reviews; these checks are not an
exactly-once or rollback framework. Do not automatically retry writes.

## Ordinary feedback and optional files

Normal output, action summaries, URLs, and brief errors are enough for follow-up.
A separate output file and JSON remain optional. There is no required result
schema, proposal/revision tuple, pre-write attempt record, or automatic importer.
The example retains earlier output after a later failure, reports partial success,
and stops further writes if an agreed output file fails. Failure or missing output
does not prove nothing was posted. Interruption may leave uncertain publication;
no complete interruption record is promised. Investigate before repeating writes.

If capturing output, agree on an absolute new path in a trusted shared directory
and an operator-supplied group. Both users need parent traversal and read/write
access to retained nonsensitive output. Check trusted non-symlink parents, no
symlink target, exclusive creation/no overwrite, and permissions before publication.
The fixture uses noclobber with ordinary `0666` creation filtered by operator
umask/default ACLs (typically `0664` or `0660`); it neither resets output modes nor
requires ACLs. An agreed group-writable parent is accepted even when owned by a
different execution UID; world-writable output directories are rejected. No
trusted-group registry or credential copying is involved. Do not expose credentials,
broadly chmod unrelated paths, or require canonical pending-work access. If
recording fails after an action, that action may have succeeded: stop and report
uncertainty rather than continue without feedback.

Human execution may use `su - maintainer -c '/absolute/script/path.sh'`; do not invoke
`su` automatically. The other login environment needs Bash, authenticated `gh`, and
the declared utilities. Do not assume inherited cwd, HOME, PATH, or authentication.
Script/input/output paths must be absolute where files are used. Generated scripts
need cooperative executable creation and traversable parents, not mandatory world
access; temporary payloads use a scratch-scoped restrictive umask
(`scratch=$(umask 077; mktemp -d)`) and cleanup traps. The private scratch directory
protects temporary contents without imposing `0077` on retained output. No credentials are embedded and root is not required.

## Validation limits

Isolated fixtures run under the current unprivileged test user, from `/` with a
different HOME and a minimal PATH. They test literal payloads, partial success,
command interruption, moved heads, conflicting descriptions, label deltas, unsafe
output destinations, and simulated recording failure. All GitHub calls are stubbed.
Actual `su` execution, production authentication, and live-GitHub behavior are
untested. Group inheritance/access, umask and optional ACL inheritance are Unix
contracts rather than a cross-user test matrix for this package. Operators supply
membership, setgid parents and cooperative umasks; mode alone is not proof of
access. Tests cover the package's acceptance of group-write and rejection of
unsafe targets, not OS permission inheritance. ShellCheck was unavailable on the
original implementation host; Bash syntax is tested.

## Agent follow-up examples

- **Old text posted successfully:** output shows “Please add tests” while the current
  proposal says “tests for empty input.” Compare with the current goal and explain
  whether the old comment suffices, needs a follow-up, or leaves work pending.
  Different fingerprints do not block a supported update.
- **Text changed back:** earlier posting may satisfy the restored wording, but
  matching text alone is not proof. Use the actual target, action, and context;
  do not require unique publication revisions.
- **Conflicting evidence:** output claims success, but the user says it targeted a
  different issue. Keep unclear work pending with a note, use read-only checks if
  useful, and ask only when the remaining ambiguity matters.
- **Partial success:** a comment URL exists but label changes failed. Record the
  comment outcome and retain pending labels separately. Do not rerun the comment.
- **Missing output:** keep uncertainty visible, do not infer failure or retry blindly.
- **Clear user confirmation:** a user says they posted the selected comment manually.
  Record supported completion with a dated note; no result file, fingerprint match,
  or mandatory remote check is needed. Unconfirmed labels stay pending.

Update local proposals through pending-work tools using agent/user judgment; never
build a deterministic remote reconciler. PR decisions and analysis history remain
separate and unchanged. Saved drafts, selected work, and generated scripts do not
authorize publication or imply automatic completion.
