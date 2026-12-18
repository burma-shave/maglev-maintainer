# Question-driven PR investigation

## Context

The [existing triage analyst](../../../agents/pr-triage-analyst.md) isolates one PR’s history. The [proposal](proposal.md) also isolates the work of investigating a question across PRs. Triage becomes one caller of these roles rather than the definition of analysis.

## Goals / Non-Goals

**Goals:** Keep the maintainer’s conversation focused on the objective and findings. Allow either level of inquiry to change direction without requiring an exhaustive first answer.

**Non-goals:** Build a persistent model of each PR, prescribe a universal answer format, replace the existing triage freshness rules, change analysis-history obligations, or authorize code review, policy screening or publication.

## Decisions

### 1. Separate coordination from decision authority

```text
Maintainer-facing session
├── Investigator (one investigation)
│   ├── PR Analyst (one PR)
│   └── PR Analyst (another PR)
└── PR Analyst (direct question about one PR)
```

The **maintainer-facing session** agrees the objective, scope and constraints with the maintainer. It handles any required snapshot refresh before dispatch. For a focused question it can call a [PR Analyst](specs/pr-analysis/spec.md) directly, avoiding an unnecessary intermediary.

For a broader question it commissions an [Investigator](specs/pr-investigation/spec.md) in a separate context. This read-only subagent uses compact discovery to select candidates, plans bounded batches, assigns one fresh analyst per PR and compares answers. It returns findings, coverage, uncertainty and concise evidence for records, not its working conversation.

Only the Investigator needs nested delegation. Explicitly enable analyst delegation for that role and check the effective depth limit. If nesting is unavailable, report the limitation rather than loading histories into the maintainer’s session. Direct analysis remains independent.

The **PR Analyst** receives a target, evidence references, questions and relevant criteria or constraints. Its caller can be either role above. The [triage workflow](../../../skills/maglev-pr-triage/SKILL.md) supplies its own bucket definitions and response requirements; a caller asking what changed since review need not request a bucket.

### 2. Answer from the original evidence

**PR evidence** includes the proposal, revisions, discussion, reviews, checks and relevant history available for the assigned PR. Use the authorized [PR data access](../../../skills/maglev-pr-data/SKILL.md) workflow. Check target and snapshot, identify the revision and discussion actually examined, and distinguish separately captured supplements. Do not silently substitute newer evidence. Missing coverage is not negative evidence.

Answer the question first. Give enough attribution to check the reasoning, including the dates, actors, revisions and source locators that matter. Distinguish observations, participant claims and analyst judgments. Report uncertainty that could change the answer. Completeness is relative to the question. The [candidate prompt](analyst-prompt.md) and [example conversation](analyst-example.md) illustrate this without requiring a parallel summary of the PR.

The maintainer-facing session alone accepts or rejects recommendations and writes [durable analysis history](../../../skills/maglev-pr-analysis-record/SKILL.md) and other required records. The Investigator passes through each attempt’s scope, status, result, evidence basis and limitations, including failed attempts. Neither subagent changes the queue or authorizes action. Existing review-history and draft requirements still apply.

### 3. Follow up selectively

A **follow-up** is a further question about the same PR in light of an earlier answer. When the session is available, resume that analyst with the additional question, retaining the evidence and prior exchange. Keep the original evidence basis unless explicitly asked to update it. If evidence changes, distinguish the new basis and explain which earlier conclusions change. If the session is unavailable, start a fresh analyst with the target, relevant exchange and evidence references; re-establish the evidence or disclose the gap. Do not assume permanent session retention.

The maintainer-facing session can likewise resume the Investigator to refine a conclusion. The Investigator reuses relevant answers and follows up only where details could change the result. If its session is unavailable, supply the objective, prior findings and evidence references to a new Investigator. Distinguish recovered evidence from gaps and new observations.

#### Worked example: a reply is not necessarily an answer

Sam asks whether an empty parameter should be rejected. Alex requests a regression test. Sam adds a test preserving existing behavior provisionally. Asked “Should we chase Sam for the test?”, the analyst can answer “No, the test was added.” Asked “Does Sam still need anything from Alex?”, it can explain that Alex did not settle the behavior. If Alex instead said “Preserve the previous behavior and add a test,” the answer should acknowledge that direction even if Sam still asks for confirmation.

#### Worked example: incompatible assumptions without cross-references

Two analysts independently report work on the same endpoint. The Investigator asks each what happens for `?limit=` in the same API version. One reports a proposed HTTP 400; the other reports a regression test expecting HTTP 200 with the default limit. The Investigator can identify incompatible expectations without assuming either is authoritative. If the second test actually omits `limit`, the Investigator cannot establish that conflict. No analyst needs to read the other PR.

## Attention questions

These 25 examples illustrate possible investigations, not a required prompt, output checklist or closed set. The maintainer-facing session can ask a question directly or commission an Investigator to break it down.

### Questions about one PR

| Question | Useful evidence or follow-up |
| --- | --- |
| What is this PR actually trying to accomplish? | Distinguish the intended outcome from the proposed means. |
| Have I previously reviewed this PR, and what did I conclude? | Identify the reviewer, scope, revision and qualifications. |
| Is a contributor waiting for me to respond? | Did the reply address the actual request? |
| What decision could I make that would unblock work? | Which step depends on the choice? |
| What has changed since I last reviewed this PR? | Separate later revisions, claimed fixes and verification. |
| Would following up now help, or has the contributor already explained the delay? | Check promises, pauses and later activity against the supplied date. |
| Is this PR at risk of being abandoned? | Consider competing explanations for silence. |

### Questions across PRs

| Question | Possible assignment to each analyst |
| --- | --- |
| Which PRs are ready for me to review? | Is this ready for the specified kind of review? Why? |
| Which PRs could I reasonably review in the next half hour? | Estimate feasibility given the reviewer's familiarity and requested depth. |
| Are multiple contributors solving the same problem? | What failure and intended outcome motivate this work? |
| Which PRs might overlap with the parameter parsing work we're prioritizing? | Does this change the relevant behavior or only call a parser? |
| Which PRs touch particularly sensitive areas of the system? | Assess impact against the supplied sensitivity criteria. |
| Which PRs warrant an early conversation about their proposed approach? | Would an unresolved design choice make further work premature? |
| Which PRs are blocking other contributions? | Who says which work cannot proceed, and why? |
| Which PRs are converging towards completion, and which are going in circles? | Are successive exchanges settling or reopening the same matters? |
| Which contributors have been waiting unreasonably long for my attention? | Judge the unanswered request against the supplied expectations and any agreed pause. |

### Questions about relationships between PRs

| Question | Evidence the Investigator can request and compare |
| --- | --- |
| Which PRs depend on this PR being merged? | A particular merge versus a required capability; a dependency may be mentioned downstream only. |
| Which PRs would become unnecessary if this PR were merged? | Remaining independent goals after the proposed change. |
| Which PRs offer alternative solutions to the same problem? | Outcomes, constraints and whether approaches are substitutes. |
| Which PRs make incompatible assumptions about the same behavior? | Operation, version, input conditions and expected results. |
| Which PRs could benefit from a shared implementation? | Repeated operations and reasons for local variations. |
| Which PRs should be considered together when making an architectural decision? | Which design choices constrain other work? |
| Have I given conflicting guidance to different contributors? | Dated, attributed advice under comparable conditions and later corrections. |
| Would a decision on one PR resolve outstanding questions on others? | The precise choice and what remains independent. |
| Are separate PRs collectively implementing a larger change? | Explicit coordination versus inferred connections between deliverables. |

## Risks / Trade-offs

- **Large answers defeat delegation.** Request a short conclusion with decisive evidence; ask for detail selectively.
- **Short answers hide ambiguity.** Require material caveats and let the caller challenge a conclusion or request contrary evidence.
- **Follow-ups cost time and may outlive their evidence.** Reuse context when available, bound the investigation and make any change of evidence explicit.
- **Local judgments can conflict.** Supply common criteria where comparison matters. The Investigator reconciles disagreements and reports unresolved differences rather than silently treating analyst advice as a decision.
