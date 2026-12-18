# Contribution management vision

**Non-normative.** This document explores a possible direction for Maglev Maintainer. See [the package design](design.md) for current behavior and [the PR investigation proposal](../openspec/changes/generalize-pr-investigation/proposal.md) for the narrower change under discussion.

## Context

A PR offers a concrete change. An issue may describe a defect, ask a question or propose a direction without offering an implementation. A confirmed defect can remain important for months without requiring a response today. Conversely, a question about expected behavior may block several contributors even though no PR exists.

The design test is whether a maintainer can answer **“Who is waiting on me, and what do they need?”** without reading two backlogs or mistaking all accepted work for urgent work.

## Goals / Non-Goals

- Let the maintainer ask questions about issues, PRs or both in the context of the work at hand.
- Keep large contribution histories out of a single conversation while allowing the maintainer to pursue details.
- Preserve the difference between a recommendation, a maintainer decision and an action actually taken.

This is not a product roadmap, a replacement for code review, a universal issue tracker or a proposal to automate GitHub actions. Issue analysis and policy evaluation are outside the scope of the PR investigation change.

## Ask questions in context

The **maintainer-facing session** clarifies the maintainer’s objective and scope. For a question about one PR, it can ask a **PR Analyst** directly. For a broader question, it can commission an **Investigator** to plan the inquiry, select PRs within scope and compare analysts’ answers. Each analyst examines one PR in a separate context. The Investigator keeps planning and intermediate exchanges out of the maintainer’s conversation.

For example, an Investigator looking into unanswered requests might ask each analyst whether the contributor is waiting for a maintainer. One analyst reports that the maintainer replied but requested a test instead of settling a behavior question. The Investigator asks the same analyst whether the test was added and whether anyone subsequently decided the behavior. A short exchange can establish that chasing the contributor would miss the actual obstacle.

The maintainer-facing session can follow up with the Investigator just as the Investigator can follow up with an analyst. A later question about a release can draw on different criteria and elicit different judgments. Neither conversation requires a durable model of every PR.

For a cross-PR question, the Investigator can ask each analyst for the relevant conditions. Two PRs may expect different responses for the same endpoint. Before concluding they conflict, ask whether each example concerns an omitted parameter or an explicitly empty one. A reference to another PR is evidence of a stated relationship, not proof of a dependency.

A future issue workflow could use a similar pattern, with evidence suited to issues. Sharing an investigation does not mean that an issue and its linked PR have the same lifecycle or require the same response.

## Keep three questions independent

| Dimension | Question | Example |
| --- | --- | --- |
| Attention | What could the maintainer usefully do, if anything? | Clarify expected behavior |
| Disposition | What has actually been decided about the work? | Defect confirmed; remedy undecided |
| Policy alignment | What did each selected policy conclude, and on what evidence? | Proposed implementation conflicts with one rule |

An analyst can recommend declining an approach when asked for a judgment. That does not establish a maintainer decision or a policy verdict. A confirmed defect may deserve to stay open even if a policy suggests declining a linked PR. The contributor may still deserve an answer. Linking targets does not transfer a verdict or expand the requested scope.

Policy evaluation requires the selected rules and appropriate evidence. “Who needs me?” should not launch policy screening. “Check alignment” should apply only the requested policies to the requested targets. If both are requested, show independent results together and explain any tension. The [current policy contract](triage-policy-contract.md) supplies identity and applicability, not a universal interpretation of policy.

## Share attention categories, not lifecycle assumptions

These examples illustrate one way to report who needs attention and why. They are not required analyst output or a proposed replacement for `review`, `chase`, `pinned` and `watch`.

| Attention | Issue example | PR example |
| --- | --- | --- |
| Act | Answer a contributor's question | Clarify requested changes |
| Assess | Verify a reported regression | Re-review a new revision |
| Decide | Accept or decline a proposed direction | Resolve a disputed API choice |
| Chase | Follow up on overdue reproduction details | Follow up on overdue changes |
| Watch | Wait for an upstream response | Wait for a contributor update |
| Backlog | Confirmed defect needing no immediate action | Accepted work waiting for review capacity |

An issue might move from **Assess** to **Backlog** after confirmation, then to **Act** when a contributor asks how to proceed. Its disposition remains “confirmed defect.” A pin could preserve visibility across these transitions without obscuring the next action.

A maintainer asking “What can I do in ten minutes?” may need different advice from one asking “Which decision would unblock the most contributors?” Make the reason for the recommendation visible. Age, product value and the existence of a PR are not universal ordering rules.

## Preserve evidence and authority

- **PRs:** Attribute answers to the evidence actually examined. A changed head, new discussion or missing evidence can affect a conclusion. Existing triage recommendation freshness, analysis history and code-review coverage remain distinct. An earlier answer does not establish live readiness.
- **Issues:** Consider new requests, answers, reopening, changed decisions and elapsed follow-up dates. A quiet issue can become due for a chase without a GitHub update.
- **Policies:** Track each target and policy separately. The [current progress mechanism](policy-triage-progress.md) uses GitHub `updatedAt`; it cannot detect every rule or linked-evidence change. Reusing progress is not a new verdict.

The Investigator and PR Analysts are read-only. The Investigator reports findings, what was examined or missed, and the evidence and limitations of each attempted analysis. For direct questions, the PR Analyst returns that evidence to the maintainer-facing session.

The maintainer-facing session accepts or rejects recommendations, preserves unresolved proposals and explicit pins, and saves required records through their owning tools. Accepting advice does not authorize publication, closure, approval or merge.

## Open questions

1. Should shared attention categories replace PR buckets or provide a reporting view over target-specific states?
2. Which dispositions are already evidenced on GitHub, and which decisions need a durable record?
3. Should pinning be independent of attention, and how should explicit priorities affect ordering?
4. How should a blocking issue, an overdue response and a ready PR compete for attention?
5. How much detail should an Investigator report so the maintainer can judge coverage across a large backlog without reading every exchange?
