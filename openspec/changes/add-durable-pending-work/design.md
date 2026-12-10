# Design

## Context

See proposal.md for motivation. Today `review-json.ts` prepares prospective PR reviews and `review-json-store.ts` lists, loads, clears, and renders them. Existing handoff guidance already supports generating privileged scripts for a human to run. Keep those responsibilities separate: the pending-work store remembers intent; conversational review selects work; a generated artifact expresses the agreed publication steps.

This revision replaces the earlier companion-executor design. Human verification of readable scripts, not approval metadata or an execution framework, is the execution boundary. Existing reviewer-independent draft and analysis-history policies continue to apply.

## Goals / Non-Goals

**Goals:**
- Make pending intent discoverable and reviewable together without opening individual files.
- Preserve detailed proposed content and evidence independently of Bench lifetime.
- Keep deterministic local mutations separate from semantic reconciliation and human execution.
- Identify the exact proposal revision represented by a generated script and its reported outcomes.

**Non-Goals:**
- A reusable privileged executor, harness publication tools, automatic execution, or a background service.
- Approval markers, frozen Markdown handoffs/manifests, dependency execution, automatic result import, or a remote reconciliation engine.
- A dedicated interactive pending-work UI, distributed execution locks, exactly-once publication, or automatic rollback.
- Generalizing PR decisions into issue decisions, merging canonical decision/history storage with pending work, or introducing a generic maintainer-memory framework.

## Decisions

### 1. Durable pending work, not an execution plan

Use one canonical structured JSON pending-work store under the configured maintainer root, separate from PR decisions:

```text
state/pending-work.json
pending-work/context/<contribution-id>/proposal.md
pending-work/context/<contribution-id>/...supporting evidence...
```

The JSON document holds the schema version, proposals, lightweight activity context, prior proposal revisions, and brief outcome/update notes. Each proposal has a stable opaque ID, explicit repository/target, kind, proposed payload, rationale, provenance/context links, disposition, and revision attribution. Keep Markdown text as JSON strings where useful for proposed bodies; inline review comments remain structured paths, lines, sides, and bodies. Never mix private rationale into publishable content implicitly. Validate the whole document before writes; malformed or unsupported data must produce actionable errors rather than silently dropping records.

No YAML parser, Markdown-per-proposal files, or second canonical history store is needed. Large evidence and unaccepted child contributions can remain separate linked files. Generated scripts use the existing `artifacts.generatedScriptsDir`, not the pending-work store or Bench checkouts. No handoff bundle or receipt store is introduced; referenced evidence survives Bench removal.

Support issue/PR comments, PR reviews, issue creation, review-thread resolution, PR-description replacement, and label additions/removals. An intent can be stored even when high-level `gh` cannot express it. No remote baseline or execution-ready validation is required merely to retain a proposal.

Activity context groups related investigation/triage work and can span several targets. Proposals may accumulate context from several activities; no activity exclusively owns pending intent. Grouping informs inference and review, not execution ordering, atomic batches, or typed output references. A brief activity note can record an item considered with no change needed without manufacturing a pending proposal.

Alternatives rejected: Markdown-per-proposal storage adds parsing/export machinery when the agent is the main interface; a generalized issue/PR memory schema expands scope before practical experience; treating every proposal as an executable specification couples retention to publication capabilities.

### 2. Agent tools support consolidated conversation

Provide shared local list/load/create/update/discard/complete functions and tool adapters. Compact listing includes IDs, revisions, repositories/targets, kind, disposition, short rationale, and unresolved outcome notes. Filters support target/repository/activity; full loading supports a selected set of proposals so the agent can review related work in one conversation. Listing does not dump every payload or context document.

Inference matches semantic intent across activities and sessions, preserves useful rationale, and surfaces contradictions instead of silently merging them. New subagent contributions use unique durable context directories; the parent discovers them and serializes accepted canonical changes. Context cleanup is explicit and reference-aware, never age-based or tied to Bench closure.

The agent can review a whole triage batch, all pending work for a target, or a selected kind across targets. For a PR investigation, the review and proposed follow-up issues stay contextually related but independently selectable. For a single issue, comments and labels can be reviewed together without becoming an indivisible execution unit.

Natural-language updates are first-class input. If the user says "I updated that issue already," infer the affected proposal from the conversation and stored context. Record a brief dated attribution such as "user confirmed comment posted; labels still pending" and update only the covered intent. Where a proposal bundles partially handled work, preserve the prior revision and refine the remaining proposal rather than declaring all of it complete. Ask only when the scope or target is genuinely ambiguous; do not demand proposal IDs or a result file from the user.

Keeping or selecting intent does not grant standing publication authority, trigger script generation automatically, or mark anything completed. No dedicated UI is necessary. Existing PR decisions can be consulted alongside proposals, but retain their own schema, tools, buckets, and analysis-history obligations. A completed comment does not automatically change a PR bucket; do not encode proposals inside decision observation strings.

### 3. Local concurrency and revision-aware outcomes

Use locked read-modify-write transactions and atomic JSON replacement, reusing the decision-store ownership/cancellation patterns without sharing its lock or state file. Check expected proposal/document revisions under the pending-work lock and merge mutations into the latest document, preserving unrelated proposals and context. External manual editors do not participate in advisory locking; detect stale input and document remaining limits. The supported mutation surface is the local tools, not ad-hoc JSON scripts.

A content revision fingerprint covers validated target and proposed behavior. It is an attribution token, not an approval mechanism. Content/target changes produce a new revision; disposition and outcome bookkeeping do not relabel old execution as new coverage. Preserve prior content and outcome notes before revising or retiring a proposal.

Use only `pending`, `completed`, and `discarded` dispositions. Record uncertainty/conflicts as brief visible notes on pending work, not an elaborate readiness state machine or execution ledger. The agent supplies explicit proposal/revision attribution and a dated evidence or user-confirmation note to mutation tools; the user need not speak in IDs/revisions. An unambiguous user statement can establish completion without a script result or mandatory remote verification. A result for an older revision can be recorded historically but cannot by itself complete current revised intent. Evidence of failure or absence of a result is not proof that no remote write occurred.

### 4. Human-verifiable handoffs generated on demand

Extend the existing handoff skill, not a script generator service or command runner. After the user selects the work and requests a handoff, generate a standalone readable Bash script by default; honor another requested language or format. Use `0755` for executable scripts and return their absolute paths. Generation and syntax checking never authorize running them.

The script is the final verification surface. Each proposal section identifies its proposal ID/revision, explicit repository/target, intended change, and relevant rationale. Keep proposed publication text inline in quoted heredocs or similarly readable literals, not encoded blobs or external pending-work inputs read at runtime. Shell-like payload text must remain literal data. Simple loops over explicit targets and small named helpers are welcome where they reduce repetition; do not hide writes or payloads inside a generic framework. Keep result bookkeeping short and separate from publication logic.

Favor high-level commands such as `gh issue create`, `gh pr edit`, `gh issue edit`, and `gh pr review`. Avoid `gh api`/raw REST/GraphQL in generated handoffs. If a command cannot express the exact intent, seek an efficient goal-preserving workflow alternative and agree it with the user. For example, a consolidated follow-up comment is not silently interchangeable with resolving individual review threads. Avoid assigning many awkward manual steps as the default fallback. If no suitable alternative exists, leave the unsupported portion pending and discuss the tradeoff rather than pretending it was handled.

Use visible, action-appropriate checks when practical, such as checking the expected PR head before a review or guarding a description replacement against intervening edits. Refuse conflicting changes rather than silently adapting the proposal. Keep label changes additive/subtractive, preserving unrelated labels. Checks are individually authored script behavior, not a new universal validator. Document unavoidable check/write races.

Alternative rejected: a reusable executor with manifests, approval hashes, and typed dependencies. It obscures the actual writes and is unnecessary to make pending work useful.

### 5. Privileged execution and modest result feedback

Expect a human may run the script using `su`. Do not assume the invoking user's cwd, HOME, PATH setup, or GitHub authentication survives switching users. Use explicit absolute artifact/result paths, explicit repository arguments, and clearly stated runtime/authentication prerequisites. Do not embed credentials, invoke `su` automatically, or assume root access is needed.

Agree a result destination accessible to the executing user and readable by the agent. Check writability before publication, avoid symlink/clobber hazards and overly permissive directories, and document required parent-directory traversal. Create only nonsensitive result output with deliberate read permissions; do not make credentials or unrelated files readable to solve access problems. Do not require pending-work mutation permissions for the privileged user. Temporary payload files, if needed by high-level commands, are created securely and cleaned up by the script.

Use a small versioned JSON result convention. For example:

```json
{
  "schemaVersion": 1,
  "scriptId": "handoff-example",
  "proposals": [
    {
      "id": "proposal-example",
      "revision": "sha256:example",
      "outcome": "succeeded",
      "url": "https://github.com/OneBusAway/maglev/issues/42"
    }
  ]
}
```

Outcomes are `succeeded`, `failed`, or `unknown`; optional fields carry remote identifiers and brief errors. This is feedback, not an authoritative execution ledger. Record an unknown attempt before a write and update the result after its outcome when this can be kept simple. Preserve already recorded outcomes on later failure. If feedback cannot be recorded reliably, stop before additional writes and explain the uncertainty. Do not promise complete interruption coverage or automatic retries.

On return, the agent reads the file using ordinary artifact tools, matches IDs/revisions, and discusses or verifies remote outcomes where needed. It updates canonical pending-work state through normal local tools, with an evidence note. Missing or ambiguous output leaves intent pending/uncertain; an old script's success never closes a new revision. No receipt importer, automatic watcher, or remote reconciliation service is built.

### 6. Review-draft compatibility without execution coupling

Preserve existing save/clear/list/load names, parameters, event/body/comment semantics, compatible JSON `outputPath`, and viewer entrypoint. Non-destructively import existing JSON on explicit access, retaining source/hash tracking to avoid duplicates; malformed legacy drafts produce actionable errors. The single JSON pending-work store is canonical after import; existing per-PR JSON draft files become recoverable derived compatibility exports. Retain the legacy Maglev path and namespace other repositories to avoid PR-number collisions.

List/load/view reconcile derived exports without duplicate proposals; clear discards the current pending review without removing other kinds or history. Recover interrupted canonical/export updates on next explicit access. Preserve source artifacts and saved analysis decisions. Neither migration nor draft operations grant approval, generate scripts, start Benches, or launch reviews.

Retain coherent head/diff validation, robust quoted/renamed path handling, and full inline-comment validation on review save paths. These are review compatibility obligations, not prerequisites for every pending proposal. PR analysis evidence remains in decisions through the existing analysis-record workflow.

## Risks / Trade-offs

- [Semantic consolidation or conversational completion loses intent] -> Preserve provenance, brief attributed notes, prior revisions, and remaining work; ask only for genuine ambiguity.
- [Single-document updates overwrite unrelated work] -> Hold the pending-work lock over full read-modify-write, validate stale revisions, and test concurrent distinct-proposal mutations.
- [Feature becomes a generic memory redesign] -> Leave PR decisions/history untouched and defer cross-issue/PR generalization until practical use demonstrates a need.
- [Readable scripts become miniature frameworks] -> Prefer explicit sections and simple helpers; judge whether a human can identify every write without tracing an engine.
- [High-level commands cannot express stored intent] -> Keep intent independently; agree an efficient alternative or leave it pending, never silently change semantics.
- [Privileged results are inaccessible or disclose secrets] -> Agree paths/permissions before writes; output only minimal nonsensitive evidence and test with separate execution/read identities where available.
- [A script is stale or runs twice] -> Include revision attribution and visible preconditions, explain non-idempotent writes, and reconcile uncertain attempts before reruns; no exactly-once claim.
- [Result output is mistaken for proof] -> Agent/user review and remote checks where needed; never auto-close revised intent.
- [Legacy exports drift] -> Recoverable exports, source tracking, and crash/duplicate tests; retain original artifacts.

## Migration Plan

1. Add the pending-work schema/store and configured paths, with no startup mutation or live publication.
2. Add local tools and conversational/contribution guidance, including revision-aware completion.
3. Adapt legacy review interfaces non-destructively and test export recovery.
4. Update handoff/artifact guidance with readable-script and result conventions, validated against stubbed `gh` only.
5. Update README, architecture docs, and maintainer instructions. Rollback retains original JSON, compatibility exports, pending-work data/evidence, and generated artifacts; do not relocate state or run cleanup implicitly.
