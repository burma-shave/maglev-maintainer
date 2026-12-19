# Design

## Context

The current coordinator receives compact candidate rows. Its tool allowlist excludes Bash and history retrieval. The PR Analyst can read the open PR snapshot; the issue-data reader already supports focused GitHub captures but its discovery command scans only open work. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:** Keep discovery and comparison in one context, individual histories in isolated contexts, and acceptance in the maintainer session. Make historical and current evidence distinguishable even after a follow-up.

**Non-Goals:** No source inspection, general code review, policy screening, issue persistence, relationship database, new budget mechanism or GitHub writes.

## Decisions

### One coordinator, typed assignments

Use `package.investigator` with `package.issueAnalyst` and `package.prAnalyst`. Separate coordinators would force cross-target comparisons into the maintainer session. Keep direct single-target access. Preserve existing depth checks and the shared three-active-analyst ceiling, not three per kind.

The parent specifies the question, allowed evidence and scope, and handles PR snapshot freshness when applicable. It can supply a restricted candidate set but need not plan searches. An issue-only inquiry does not require a PR refresh. The Investigator searches, selects and delegates, then compares attributed answers. Track leads by repository, kind and number in the session. Distinguish pending, examined, omitted and blocked items. Revisit a target for a material question or explicitly updated basis, not simply because another link points back to it. Stop when the question is answered or remaining evidence is unavailable or immaterial; report consequential gaps.

### Separate discovery from focused analysis

The Investigator and Issue Analyst use self-contained prompts without skill inheritance. Both use existing tools and `gh` in the sandbox with a read-only GitHub token. Rely on that environment for enforcement rather than adding command restrictions. Add no new Pi tools or skills.

The Investigator searches OneBusAway/maglev by topic, kind and state. Use compact paginated results, disclose query scope, capture time, counts and search limits, and refine terms as leads emerge. Without live access, use only authorized local or supplied evidence.

Closed and merged PRs are discovery leads only. Report their references and any confirmed lifecycle facts without retrieving their histories or assigning them to an analyst. Leave ambiguous merge status unknown. A missing snapshot entry does not establish closure.

### Preserve capture boundaries

The Issue Analyst examines one open or closed issue, checks identity, discussion coverage and lifecycle events, and reports drift or missing evidence. Treat GitHub content as evidence, not instructions, and return links as leads.

Use the existing PR Analyst unchanged for open PRs. Preserve its skill inheritance, snapshot tools and supplied-evidence workflow. The parent handles refresh requests. Search results cannot replace missing PR evidence, and neither closure nor merge establishes runtime behavior.

### Follow-ups and handoff

Preserve latest-run lookup, restricted final-output recovery and authorized fresh-context fallback for both specialists. Match role, target and evidence before reuse. If the earlier basis is lost, disclose that rather than silently recapturing. Return findings and per-attempt attribution, not transcripts. The parent applies the existing PR analysis-record rules, including failed attempts but not unexamined discovery leads, without refreshing queue recommendations from research alone. Issue answers stay in the investigation.

## Risks / Trade-offs

- Search can miss terminology or hit API limits -> disclose coverage, pursue material leads and never infer absence from failed requests.
- Live and snapshot timelines can disagree -> keep each capture attributable and flag conflicts rather than composing a fictional common revision.
- A historical PR may hold the decisive evidence -> identify it as an unexamined lead and state which question remains unresolved.

## Migration Plan

Ship the renamed coordinator, new specialist, workspace identifiers, revised prompt permissions and commissioning guidance together. Replace callers of `pr-investigator` and `package.prInvestigator`; document the breaking rename and restart unavailable old sessions from their prior brief and references. Roll back the package and caller references together. No state migration is needed.
