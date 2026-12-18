# Generalize PR investigation

## Why

The existing PR analyst always recommends a triage action, even when the maintainer has a different question. Across many PRs, planning the investigation and comparing intermediate answers can fill the maintainer’s conversation even when individual histories stay separate.

## What Changes

- Let the maintainer-facing session commission a read-only **Investigator** subagent to plan an investigation, select PRs within scope, coordinate analysts and report supported conclusions.
- Generalize the **PR Analyst** into a read-only subagent that answers its caller’s questions from one PR’s evidence. The maintainer-facing session can also use it directly.
- Support follow-ups at both levels without routinely forwarding detailed histories or intermediate exchanges.
- Keep final decisions, acceptance of recommendations and required persistence with the maintainer-facing session.

## Capabilities

### New Capabilities

- `pr-analysis`: Answer questions and follow-ups about one PR from attributable evidence in a separate context.
- `pr-investigation`: Coordinate focused PR analyses in a separate context and synthesize their results for the maintainer-facing session.

### Modified Capabilities

None. Existing PR data access and triage recommendation freshness requirements remain in force.

## Impact

Update packaged agents, discovery references and calling workflows, including triage. Delegated investigations require support for nested delegation. No new persistent representation, universal result schema or state migration is proposed. Neither role performs code review, runs policy screening or authorizes GitHub actions. The [contribution management vision](../../../docs/contribution-management-vision.md) provides context, not additional requirements.
