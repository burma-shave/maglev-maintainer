# Design

## Context

See proposal.md for the motivation. Today `review-json.ts` prepares PR review drafts, and `review-json-store.ts` lists, loads, clears, and displays them. The handoff skill already helps prepare scripts for a human to run with GitHub write access.

Keep three jobs separate:
- The pending-work store remembers proposed changes.
- The agent helps the user review those changes and keep them up to date.
- A script requested by the user shows the actual GitHub writes for a human to inspect and run.

The agent, not a tracking system, works out how script output, user updates, and GitHub changes affect pending work. Existing rules for independent reviews and PR analysis history still apply.

## Goals / Non-Goals

**Goals:**
- Let the agent review related pending work with the user without opening files one at a time.
- Keep proposed text and supporting evidence after the originating Bench is removed.
- Protect local data from invalid or conflicting writes.
- Make scripts and their output easy to compare with what the user currently wants.

**Non-Goals:**
- A service or tool that publishes to GitHub, runs scripts, or imports results automatically.
- Approval markers, frozen handoff bundles, or a system for ordering dependent actions.
- A dedicated pending-work UI.
- Importing or migrating existing draft data, discovering legacy drafts, or tracking source hashes for migration.
- Per-PR draft JSON files, compatibility exports, or synchronization/recovery machinery for a second draft store.
- Tracking every execution attempt or requiring script revisions to match stored revisions.
- Preventing duplicate remote writes across machines, guaranteeing that a write happens exactly once, or automatically undoing writes.
- Replacing PR decisions or analysis history, adding issue decisions, or building a general-purpose memory system.

## Decisions

### 1. Keep proposed changes in one JSON file

Use one main JSON file under the configured maintainer root, separate from PR decisions. Keep larger supporting documents alongside it:

```text
state/pending-work.json
pending-work/context/<contribution-id>/proposal.md
pending-work/context/<contribution-id>/...supporting evidence...
```

The JSON file contains a schema version, proposals, short activity notes, retained earlier content, and brief notes about updates or completed work. Each proposal has:
- A stable ID.
- An explicit repository and target, such as an issue or PR number.
- The kind of change and the proposed text or other values.
- The reason for the change and links to its sources or supporting evidence.
- A status: `pending`, `completed`, or `discarded`.

Keep proposed Markdown bodies as JSON strings. Keep inline review comments as structured paths, line numbers, sides, and bodies. Do not add private reasoning to text that will be posted. Validate the whole document before writing it; report invalid or unsupported data rather than dropping it.

Content fingerprints may help compare proposals, but they are optional context. They do not prove that something was posted or decide whether work is complete.

The supported changes are listed in the proposal: comments, reviews, new issues, review-thread resolution, PR descriptions, and labels. A proposal can be saved even if a high-level `gh` command cannot carry it out. Saving an idea does not require an executable plan. As agreed during implementation, common operations own persistence and kind-specific operations own content checks. Review-content creation or changes use the same read-only GitHub head/diff validation through both generic pending-work tools and review-draft wrappers. Other kinds, and review status/note/private-context updates without content changes, remain local.

Activity notes describe related work, such as triaging several issues or investigating one PR. A proposal can relate to several activities. These links help the agent find and understand work; they do not define execution order or require related proposals to be run together. An activity note can also say that an issue needs no changes, without creating a proposal.

Large evidence files and unaccepted child-agent notes stay in the durable context directories. Scripts stay in `artifacts.generatedScriptsDir`, not in the pending-work store or Bench checkout. Removing a Bench must not remove this material.

One JSON file avoids a YAML parser or machinery for reading and rewriting a separate Markdown file for every proposal. Do not add another history store or a general issue/PR memory model.

### 2. Let the agent review and update related work together

Provide shared local functions and tools to list, load, create, update, discard, and complete proposals. Listing returns short summaries: ID, repository and target, kind, status, reason, and any unresolved outcome. Filter by repository, target, or activity. Load the full details of selected proposals together rather than dumping every proposed body and evidence file into a listing.

Before creating a proposal, the agent looks for existing work on the same subject, including work from earlier activities or sessions. It uses judgment to decide whether new information updates an existing proposal or calls for a separate one. Preserve useful reasoning and sources. If proposals contradict each other, explain the disagreement instead of silently combining them.

Child agents write to unique durable context directories. The parent finds their contributions and accepts changes into the main JSON file one at a time. Cleanup is explicit: do not delete referenced, unresolved, or uniquely useful evidence just because it is old or its Bench has closed.

The user can review a whole triage batch, all work for one target, or one kind of change across targets. For example, a PR review and follow-up issues can share context while remaining separately selectable. An issue comment and its label changes can be discussed together without requiring both to be carried out together.

If the user says "I updated that issue already," use the conversation and saved context to work out what they mean. Record a short dated note, such as "user confirmed comment posted; labels still pending." If only part of a proposal was handled, keep the earlier content and update the proposal to describe what remains. Ask only when the target or scope is genuinely unclear; users do not need to supply IDs or result files.

Keeping or selecting proposals does not authorize publication, request a script, or mark the work done. PR decisions remain separate, with their existing tools, buckets, and analysis-history rules. Posting a comment does not automatically change a PR bucket. Do not store proposals in decision observation strings.

### 3. Protect local writes; use judgment to work out what happened remotely

Reuse the decision store's lock ownership and cancellation patterns, but use a separate pending-work lock and file. Hold the lock while reading, changing, and writing the document. Reject stale local edits and replace the JSON file atomically so concurrent writers do not overwrite each other's changes. Preserve unrelated proposals and context.

These checks protect local storage. They do not decide whether a script fulfilled a proposal. Manual file editors do not take the tool's lock; detect stale input where possible and document that limit. Use the local tools for supported changes, not ad-hoc JSON scripts.

When updating or closing a proposal, keep useful earlier content and notes. Do not add unique publication-revision IDs, require matching fingerprints, or build a log of every execution attempt.

The agent decides what happened and what remains by looking at the script, its output, user statements, saved context, and read-only GitHub checks where useful. Record a brief dated explanation of the update. The tools do not require a matching execution revision or structured result file to record that decision.

For example, an old script might post "Please add tests" after the proposal changes to "Please add tests for empty input." The script shows the text it used, and its output reports whether it was posted. The agent compares that with the user's current goal, then keeps, changes, or completes the pending work as appropriate. Matching fingerprints alone would not prove completion; different fingerprints do not prevent the agent from making a well-supported update.

Clear user confirmation is enough to record completion without script output or a mandatory GitHub check. If only some work was done, record that and keep the rest pending. If the outcome is unclear, leave a visible note and investigate before repeating a write. Failure output or missing output does not prove that nothing was posted.

### 4. Prepare readable scripts only when requested

Extend the handoff skill rather than building a script generator service or runner. When the user selects work and requests a handoff, prepare a standalone Bash script unless they ask for another language or format. Give executable scripts mode `0755` and return their absolute paths. Generating a script or checking its syntax does not authorize running it.

A human should be able to read the script and see every GitHub write. Each section shows the repository, target, intended change, and relevant reason. Include proposal IDs or optional fingerprints where useful as references, not as required execution metadata.

Put text to be posted directly in quoted heredocs or similarly readable literals. Do not encode it or read it from pending-work files at runtime. Text containing shell syntax must be passed as data, not executed. Simple loops over explicit targets and small named helpers are fine when they reduce repetition. Do not hide writes or text behind a general-purpose framework. Keep output handling short and separate from the write commands.

Prefer high-level commands such as `gh issue create`, `gh pr edit`, `gh issue edit`, and `gh pr review`. Avoid `gh api` and raw REST or GraphQL calls. If a command cannot do exactly what was proposed, discuss an efficient alternative with the user and agree on any change in meaning. Posting one follow-up comment, for example, is not the same as resolving individual review threads. Do not silently substitute it or default to many awkward manual steps. If there is no acceptable alternative, leave that part pending.

Add visible checks where practical: check the expected PR head before posting a review, or check that a description has not changed before replacing it. Stop conflicting writes rather than silently changing the plan. Add or remove only the selected labels, leaving other labels alone. These checks belong in the individual script, not a new universal validator. Explain that GitHub can still change between a check and a write.

A reusable executor with manifests, approval hashes, and action dependencies would make the writes harder to inspect and is not needed here.

### 5. Support another execution user and ordinary output

A human may run the script using `su`. Do not assume their working directory, `HOME`, `PATH`, or GitHub authentication survives switching users. Use absolute script and output paths where files are used, explicit repository arguments, and clear runtime and authentication prerequisites. Do not embed credentials, invoke `su` automatically, or assume root access is needed.

The human can pass the script and its ordinary output back to the agent. A separate result file is optional. When writing output to a file:
- Agree on a path the execution user can write and the agent can read.
- Check the destination before publishing; avoid symlinks, accidental overwrites, and overly permissive directories.
- State which parent directories each user needs to traverse.
- Write only nonsensitive information with deliberate read permissions. Do not expose credentials or relax permissions on unrelated files.

The execution user does not need permission to change the pending-work store. Create temporary payload files securely and clean them up after use.

Action summaries, normal command output, URLs, and brief errors are enough for follow-up. Use JSON only if it helps a particular handoff; there is no required result schema or pre-write attempt record. Preserve useful output from earlier actions if a later action fails, where practical. Make partial success and uncertainty clear. Do not promise that every interruption will be recorded or retry writes automatically. If an agreed output file cannot be written during execution, report the problem and stop further writes rather than silently losing feedback.

When the script and output come back, the agent reads them and compares what happened with current pending work. It can check GitHub or ask a focused question if needed, then update proposals through the local tools with a brief explanation. Missing JSON output or different fingerprints do not block a well-supported update. Leave genuinely unclear work pending with a note. Do not add an automatic result importer, watcher, or remote tracking service.

### 6. Back review-draft tools and viewing directly with pending work

Keep the existing save, clear, list, and load tool names and viewer command. Preserve PR/repository selection, review event/body/comment behavior, reviewed-commit attribution, and validation. These operations read and write canonical pending-work proposals through shared domain functions; there is no separate per-PR JSON file or export layer.

Select reviews by explicit repository and PR or by proposal identity where appropriate, so repositories with the same PR number do not collide. Return proposal identity and the pending-work path rather than a per-PR JSON `outputPath`. Retire draft-file `path` inputs and file-path viewer arguments; update their schemas, callers, skills, workspace capabilities, and documentation to use PR/proposal selection. Keeping tool names does not require preserving obsolete file-path contracts.

Save creates or updates the current pending review without duplicate entries and retains useful earlier content and notes. List, load, and view read the same canonical proposals, so edits are immediately visible without synchronization or export recovery. Report malformed canonical reviews rather than silently dropping content. Clear discards only the current pending review, preserving other proposal kinds, historical content, and analysis decisions. No draft operation creates, repairs, moves, or deletes per-PR JSON files.

Existing data does not need to be migrated. Do not add legacy discovery, import, conversion, source-hash tracking, or a fallback that adopts old JSON on access. Legacy-only files do not become current pending reviews, and adoption leaves them untouched. Accessing, saving, or clearing drafts does not approve anything, generate scripts, start Benches, or launch reviews.

Keep review validation: use a consistent PR head and diff, handle quoted and renamed paths, and validate every inline comment. These checks apply to review-content saves through either interface, not every kind of proposal or local status/note updates. Generic tools and dedicated review wrappers share kind-specific operations rather than implementing different validation rules. PR analysis history still belongs in decisions through the analysis-record workflow.

## Risks / Trade-offs

- [The agent drops unfinished work] -> Keep earlier content, sources, and brief notes about what was done and what remains. Ask when the user's meaning is unclear.
- [One writer overwrites another's changes] -> Lock the full read/change/write operation, reject stale local edits, and test concurrent updates to different proposals.
- [The store grows into a general memory system] -> Leave PR decisions and history alone; do not add issue decisions or broader memory features.
- [Scripts become hard to inspect] -> Use explicit sections and simple helpers. A human should be able to find every write without tracing a framework.
- [A high-level command cannot make the proposed change] -> Agree on an alternative with the user or leave the work pending. Do not silently change what the action does.
- [Output is unreadable by the agent or exposes secrets] -> Agree on file paths and permissions when capturing output. Keep it nonsensitive and test with separate users where available.
- [An old script runs, or a script runs twice] -> Show targets, text, and relevant checks. Explain duplicate-write risks and investigate unclear attempts before rerunning.
- [Output or a fingerprint is treated as proof] -> Compare what actually happened with the current goal; do not mark work done automatically.
- [Review tools and pending-work tools diverge] -> Use the same canonical proposals and shared domain functions, not a second store or synchronization layer. Test cross-tool visibility and repository/PR selection.

## Rollout Plan

Existing-data migration is out of scope. Legacy JSON is not imported or discovered, either at startup or on explicit draft access. Leave pre-existing artifacts alone during adoption; no migration machinery or cleanup is needed.

1. Add the JSON schema, store, and configured paths. Do not create state at startup or publish anything.
2. Add local tools and guidance for reviewing proposals, accepting child contributions, and recording what happened and what remains.
3. Adapt the existing review tools and viewer to canonical pending-work proposals directly. Replace obsolete file-path inputs/outputs, test cross-tool visibility, and verify no separate draft files are created or adopted.
4. Update handoff and artifact guidance for readable scripts and simple output. Test with stubbed `gh` only.
5. Update README, architecture docs, and maintainer instructions.

If adoption is rolled back, retain pending-work data, supporting evidence, generated scripts, and any pre-existing legacy artifacts. Do not move state, convert data, or run cleanup implicitly.
