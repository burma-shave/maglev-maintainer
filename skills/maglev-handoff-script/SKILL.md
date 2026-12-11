---
name: maglev-handoff-script
description: Generate executable Maglev maintainer scripts for a human to run in an environment with GitHub write access or other privileges unavailable to sandboxed Pi. Use when asked for an issue-creation, review-submission, labeling, or other privileged-operation script; generating a script never authorizes executing the operation.
compatibility: Requires the Maglev Maintainer workspace context tool; generated shell scripts require Bash and their declared runtime dependencies.
---

# Maglev Handoff Script

Pi commonly runs as a sandboxed user with read-only GitHub access. Prepare a
reviewable script for the maintainer's authenticated environment instead of
attempting the privileged operation here. Generate a handoff only on a separate
user request, not merely because proposals were saved, kept, or selected. Default
to standalone readable Bash unless the user requests another language or format.
GitHub write access does not imply
OS root access: do not add `sudo`, request tokens, or change authentication.

## Resolve and place

1. Call `maglev_workspace_context` first. Use
   returned `artifacts.generatedScriptsDir`. If discovery lacks that field,
   report the missing capability rather than reconstructing a managed path.
   Respect configured roots; do not hard-code
   `/home/pi/scripts`, `/workspace`, or a Bench checkout.
2. Keep generated scripts in that directory, outside source checkouts and
   per-Bench artifacts so Bench cleanup cannot remove them. The package's own
   `scripts/` directory is for shipped helpers, not generated handoffs.
3. Use descriptive lowercase kebab-case names, for example
   `create-maglev-etag-issue.sh` or `submit-maglev-pr-123-review.sh`. Inspect an
   existing destination before replacing it. Do not overwrite unrelated work
   or follow an unexpected symlink; choose a new name or ask when ambiguous.
4. Create missing directories with ordinary mode `0777`, filtered by the
   operator's umask/default ACLs. Create executable shared files requesting mode
   `0777` under that same policy (typically `0775` with `0002`, or `0770` with
   `0007`). If a newly generated file already exists, add execution with
   `chmod +x <script>` under the cooperative umask, preserving inherited group
   write and ACL access; do not reset it with fixed `chmod 0755`. Ensure intended
   users can traverse all parents. Do not recursively chmod existing directories,
   change the process-wide umask, or make anything world-writable.
5. Executable by absolute path means independent of cwd for intended users, not
   mandatory world access or installing a command into every user's PATH. Do not
   alter `/usr/local/bin`, shell profiles, or permissions on existing parent
   directories without explicit authorization. Report access limitations rather
   than escalating privileges.

## Make actions easy to review

The script itself is the reviewable action plan. Prefer the smallest readable
Bash script with direct `gh` CLI calls. For bulk updates, use a simple loop over
literal issue IDs or put each `gh` invocation on its own line. Keep the target,
payload, and order of operations obvious. Small named helpers for repeated checks
or output are fine; do not hide writes behind a generic execution framework.
Proposal IDs and optional fingerprints may be comments for reference, not required
execution metadata. Embed visible literal text, never encoded payloads or runtime
reads of pending-work JSON. Keep private reasons outside posted bodies.

- Execute the listed operations immediately when the human runs the script.
  Do not add dry-run modes, `--apply`/`--create` gates, argument parsers, or preview
  machinery unless the maintainer explicitly asks for them.
- Avoid embedded Python, generic API wrappers, dynamic target discovery, and
  elaborate preflight/reconciliation frameworks for straightforward operations.
- Use short comments to explain scope, prerequisites, and partial failure.
  A small inline state check is appropriate when needed to preserve a requested
  scope, such as open issues only. Preserve essential workflow safeguards.
- For example, updating 20 issues should normally be a literal list of those
  20 IDs with the relevant `gh` calls directly inside the loop, not a migration
  engine. Prefer high-level `gh` commands; avoid `gh api` and raw REST/GraphQL
  fallbacks. If high-level commands cannot express the exact proposal (for example,
  review-thread resolution or inline review submission), discuss an efficient
  practical alternative and obtain agreement on any change in meaning. A single
  follow-up comment is not equivalent to resolving threads. Do not silently
  substitute it or default to many awkward manual steps; leave unsupported work
  pending if no acceptable alternative is agreed.

## Generate safely

- Use `#!/usr/bin/env bash` and `set -euo pipefail`.
- Include the explicit repository (`--repo OneBusAway/maglev` for `gh` commands)
  and validated issue/PR IDs. Do not depend
  on the operator's current repository or directory.
- Document required executables and permissions in a short comment and the
  handoff. Use the operator's existing authentication; never embed credentials,
  tokens, or sandbox environment dumps.
- Default to `--body-file -` with a quoted heredoc immediately attached to each
  `gh` write. Keep target, action, and exact posted text together. Do not stage
  ordinary comment, issue, review, or description bodies in payload files and load
  them later. Use noncolliding delimiters; treat text as literal data, not shell
  code. Quote paths and arguments; never use `eval`.
- Reserve files for operations that genuinely require them and explain the reason
  (for example, exact-byte snapshots for description conflict checks). Even when
  checks use files, keep the submitted body inline beside the write. Output
  capture is separate and does not require payload-file indirection.
- Prefer self-contained scripts. If companion payload files are necessary, put
  them alongside the script, resolve their paths relative to the script itself,
  and make nonsecret payload files readable by the intended operator. Do not
  rely on sandbox-only paths, expiring temporary files, or a source checkout.
- Issue bodies should distinguish verified facts from proposed reproduction
  steps. Never invent findings, claim unexecuted tests passed, or add labels,
  assignees, milestones, or unrelated writes not requested by the maintainer.
- For review submissions, use the dedicated review JSON workflow to package
  already-decided findings first. Include the expected reviewed commit and
  verify the live PR head before submitting; stop on mismatch.
- Explain repeat-run behavior and warn when rerunning can duplicate operations
  or overwrite intervening changes. Do not build an idempotency framework just
  to support reruns, and do not silently retry potentially successful writes.
- Let direct CLI failures stop the script with a nonzero status. Use simple
  `echo` messages or CLI output to show progress. Explain that earlier writes
  remain on failure; do not imply transactionality.

## Ordinary output and another execution user

The script and ordinary output are enough for follow-up: action summaries, URLs,
and brief errors. A separate output file or JSON is optional. Do not require a
result schema, proposal/revision tuple, pre-write attempt record, or result importer.
Capture useful earlier output where practical; a later failure must not erase it.
Report partial success and uncertain publication explicitly. Missing/failure output
does not prove nothing was posted. Do not automatically retry writes; investigate
uncertain outcomes first. Interruption cannot guarantee a complete outcome record.

For human execution via `su`, provide an absolute script path, for example
`su - maintainer -c '/absolute/path/to/operation.sh'`. Do not invoke `su` yourself.
The execution user needs Bash, `gh`, existing authentication, and traverse permission
on every script parent directory. Do not assume inherited cwd, HOME, PATH, or
credentials; document prerequisites for that user's login environment. No write
permission to the pending-work store is needed. Use `mktemp -d`, a scratch-scoped
restrictive umask (e.g. `scratch=$(umask 077; mktemp -d)`), and cleanup traps for
temporary payloads; do not ship expiring temporary inputs. Never let a scratch
umask make retained shared output owner-only.

When an output file is requested, agree on an absolute destination and an
operator-supplied shared group for nonsensitive output. Both users must traverse
its parents and be able to read/update retained output. Use ordinary `0666`
creation filtered by operator umask/default ACLs (typically `0664` or `0660`),
without a post-creation chmod or mandatory ACLs. Accept agreed group-writable
parents even if another execution user owns them; do not require the execution
UID to own the directory or configure a trusted-group registry. Check before
publication: trusted non-symlink parents, no symlink destination, exclusive
creation/no accidental overwrite, no world-writable output directory, and
writable and agent-readable access. Never expose credentials or broadly chmod
unrelated paths.
If recording fails after a remote action, report that the action may have succeeded
and stop further writes. Do not silently continue without the agreed feedback.
Separate files remain optional; terminal output can be passed back directly.

## Action checks and follow-up

Use visible checks suited to the action: compare the expected head before reviews;
compare the expected and desired bodies before description replacement, stopping
on a third conflicting body; add/remove only selected labels, preserving unrelated
labels. Explain that GitHub may change between checking and writing. Comments,
issues, and reviews can duplicate on reruns; checking output or a fingerprint is
not exactly-once protection. Use the supplied script and output to understand the
actual targets/text/actions, not just the latest saved proposal.

- Old text posted successfully: compare it with the current goal; explain whether
  to complete, refine remaining work, or keep pending. A differing fingerprint
  does not block a supported update.
- Text changed back to earlier wording: matching text/fingerprints alone neither
  prove completion nor require a new execution revision. Use context and evidence.
- Conflicting evidence or missing output: use read-only checks where useful and
  ask only when the remaining ambiguity matters. Keep unresolved work pending
  with a dated note. Clear user confirmation needs no result file or mandatory
  remote check. Record partial completion without dropping unfinished work.

Use local pending-work tools for supported agent judgments, never a deterministic
remote reconciler or reusable executor. See `../../docs/handoff-examples.md` for
command examples and a bounded, stub-tested standalone example.

## Validate and hand off

1. Run `bash -n <script>` and inspect the generated contents.
2. Use ShellCheck if available, and report whether it was run. Do not execute
   the generated script: it performs writes immediately. If execution testing is
   useful, use a stubbed `gh` in an isolated local test, never real GitHub writes.
3. Verify intended group read/write/execute and parent-directory traversal under
   the operator's deployment policy, not an exact fixed mode or mandatory world
   access. Check that targets are explicit and independent of cwd. Do not run
   the script to verify access.
4. Finish with the exact script path, its direct execution command,
   prerequisites, and any repeat-run/partial-failure warning. State explicitly
   that the external operation has not been performed.

An explicit request to generate a script authorizes local artifact creation,
not execution in the sandbox or publication to GitHub. Preserve the safety and
approval requirements of the underlying workflow, especially destructive work.
