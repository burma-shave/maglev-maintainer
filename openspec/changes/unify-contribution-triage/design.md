# Contribution triage: design questions and proposed direction

## Context

A PR offers a concrete change. An issue may describe a defect, ask a question or propose a direction without offering an implementation. A confirmed defect can remain important for months without requiring a maintainer response today. Conversely, an issue asking for a decision may be blocking several contributors even though no PR exists.

The design test is whether a maintainer can answer **“Who is waiting on me, and what do they need?”** without reading two backlogs or mistaking all accepted work for urgent work.

## Goals / Non-Goals

- Support a single view of maintainer attention, with issue-only and PR-only views when useful.
- Allow independent queue management and policy assessment, sharing evidence where it satisfies both tasks.
- Preserve the difference between a recommendation, a maintainer decision and an action actually taken.

This is not a product roadmap, a replacement for code review, a universal issue tracker or a proposal to automate GitHub actions. Names and categories below are illustrative.

## Proposed decisions

### 1. Represent three independent questions

| Dimension | Question | Example |
| --- | --- | --- |
| Attention | Who owes the next action, and what is it? | Maintainer to clarify expected behavior |
| Disposition | What has actually been decided about the work? | Defect confirmed; remedy undecided |
| Policy alignment | What did each selected policy conclude, and on what evidence? | Proposed implementation conflicts with one rule |

Consider a confirmed defect and a linked PR implementing an unsolicited remedy. The report may deserve to stay open even if a policy suggests declining the PR. A contributor asking for clarification still deserves an answer. Linking the targets supplies context; it does not transfer the PR's verdict to the issue or expand the requested assessment scope.

Disposition could distinguish unassessed reports, confirmed defects, accepted enhancements, proposals under consideration and work not planned. Preserve the evidence for a decision rather than treating an analyst's recommendation as the maintainer's intent.

### 2. Share attention categories, not lifecycle assumptions

A queue entry should explain the next action, who owes it, why it matters now and what would change it. The following is a candidate vocabulary, not a settled replacement for `review`, `chase`, `pinned` and `watch`.

| Attention | Issue example | PR example |
| --- | --- | --- |
| Act | Answer a contributor's question | Clarify requested changes |
| Assess | Verify a reported regression | Re-review a new revision |
| Decide | Accept or decline a proposed direction | Resolve a disputed API choice |
| Chase | Follow up on overdue reproduction details | Follow up on overdue changes |
| Watch | Wait for an upstream response | Wait for a contributor update |
| Backlog | Confirmed defect with no immediate obligation | Accepted work waiting for review capacity |

An issue might move from **Assess** to **Backlog** after confirmation, then to **Act** when a contributor asks how to proceed. Its disposition remains “confirmed defect.” A pin could preserve visibility across these transitions without obscuring the next action.

Keep immediate actions distinct from waiting and backlog items. Highlight unanswered questions and concrete blockers; use waiting time to distinguish otherwise similar obligations. Do not treat age, product value or the mere existence of a PR as a universal ordering rule.

### 3. Specialize analysts and share the supporting work

| Proposed package role | Evidence and result |
| --- | --- |
| Issue queue analyst | Examine the report, discussion, outstanding requests and recorded decisions. Identify whether anyone owes an action, rather than assuming every open issue needs work now. |
| PR queue analyst | Examine revision, discussion, reviews, checks and blockers. Recommend the next action and distinguish readiness from completed review coverage. |
| Policy analyst | Examine one issue or PR against the selected policies due for assessment. Return evidence, limitations, completion and a verdict where justified for each policy, not a queue position. |

The package can share target identity (repository, type, number), evidence access, provenance, bounded fresh-context delegation, parent acceptance and reporting. A common report could carry the target, assessment type, evaluated evidence, completion, limitations and proposed next step. Queue and policy results need not share a verdict schema.

The parent selects scope, checks analyst capabilities and evidence access, accepts or rejects results, reconciles conflicts and owns persistence. Analysts remain read-only. Missing evidence is a coverage gap, not a favorable result.

The package supplies the policy assessment machinery; the maintainer chooses policies and defines their rules and shared safeguards. For example, `/maglev-alignment` could select caching and parameter policies without building those rules into the package. The current [policy contract](../../../docs/triage-policy-contract.md) supplies identity and applicability, not instructions for obtaining evidence or interpreting every policy's results.

### 4. Keep freshness and action authority independent

- **PR attention:** retain the evaluated head and human discussion basis. A new snapshot timestamp alone does not prove that analysis is obsolete or current.
- **Issue attention:** consider new requests, answers, reopening, changed decisions and elapsed follow-up dates. A quiet issue can become due for a chase without a GitHub update. Decide how to represent that trigger before relying on timestamps alone.
- **Policy assessment:** track each target and policy separately. The [current progress mechanism](../../../docs/policy-triage-progress.md) uses GitHub `updatedAt`; it cannot detect every rule or linked-evidence change. Reusing progress is not a new verdict. Record completion only after parent acceptance and required saves.

A completed assessment may leave an unresolved decision. Preserve outstanding proposals and explicit pins. Recording policy analysis in PR history must not refresh the queue recommendation. Do not put issue decisions in PR history or repurpose pending proposals as an issue queue. No assessment implies approval, publication, closure or merge authority.

### 5. Compose reports explicitly

“Who needs me?” should combine issue and PR attention without launching policy screening. “Check alignment” should run only the requested policies and targets. When both are requested, show the independent results together and lead with any decision needed to resolve tension.

| Illustrative target | Attention | Alignment | Suggested next step |
| --- | --- | --- | --- |
| Issue A | Decide | Not assessed | Answer the scope question blocking a contributor |
| PR B | Assess | Closure proposed locally | Decide whether to accept this approach before investing in review |
| Issue C | Backlog | No objection under selected rules | No immediate response; retain the confirmed defect |

PR B retains its queue assessment. The combined report changes the advice shown to the maintainer, not the stored priority. Show stale, blocked and unassessed results explicitly; none means “passed.”

## Alternatives and tradeoffs

The council favored separate queue and policy responsibilities over a shared verdict. The issue queue and three-dimensional model are subsequent proposals, not settled council conclusions.

- **Make queue management a policy.** A PR-only policy descriptor is possible, but identity and applicability do not express comparative urgency, follow-up dates or queue authority.
- **Use one universal analyst.** Fewer profiles, but a snapshot-only role cannot supply live issue evidence or policy-specific implementation checks. Broadening every role would weaken useful boundaries.
- **Maintain independent silos or one analyst per rule.** Simpler local ownership, but repeated evidence collection and inconsistent answers to cross-target questions.
- **Share attention categories.** Easier to scan, but broad labels can hide important differences. Always include a concrete action; test the vocabulary against actual maintainer decisions before adopting it.

## Open questions

1. Should shared attention categories replace PR buckets or provide a reporting view over target-specific states? Is Backlog a category or simply the absence of an immediate action?
2. Is disposition useful for PRs as well as issues? Which facts come from GitHub, and which decisions need their own durable record?
3. Should pinning be independent of attention, and how should explicit maintainer priorities affect ordering?
4. How should a blocking issue, an overdue contributor response and a ready PR compete for attention? When should a waiting item become due without new activity?
5. Should policy versions or linked-evidence changes invalidate previous assessments? What is sufficient evidence of a change?
6. Is a shared assessment contract valuable beyond common reporting fields, or are specialized result contracts clearer?
