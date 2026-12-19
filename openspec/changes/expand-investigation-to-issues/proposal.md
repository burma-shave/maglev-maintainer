# Proposal

## Why

A maintainer asking “Didn't we already fix this?” needs the original report, decisions, attempted fixes and later reports compared together. The PR Investigator relies on caller-supplied candidates and cannot commission issue analysis or discover historical work independently.

## What Changes

- **BREAKING**: Rename `maglev-maintainer.pr-investigator` to `maglev-maintainer.investigator` and `package.prInvestigator` to `package.investigator`. Keep PR-only inquiries and direct PR analysis available.
- Give the Investigator and Issue Analyst self-contained prompts using existing tools and `gh` in the sandbox with a read-only token. Leave the PR Analyst, its skills and its evidence access unchanged.
- Let the Investigator start from an objective, search compact GitHub results, refine searches and follow relevant leads within scope across open and closed issues and open, closed-unmerged and merged PRs.
- Add a directly callable Issue Analyst for open and closed issues. Compare focused answers from separate analyst contexts. Report closed and merged PRs as leads only; defer historical PR analysis.
- Separate reported intent, claimed fixes and supported conclusions; disclose missing evidence and preserve existing PR analysis records without adding issue history.

## Capabilities

### New Capabilities
- `issue-analysis`: Answer focused questions about one issue from attributed evidence, including follow-ups.

### Modified Capabilities
- `pr-investigation`: Generalize commissioning, delegation, synthesis, follow-ups and handoff across issues and PRs.

## Impact

Affects packaged agents, package identity and workspace context, role permissions, commissioning guidance and tests. Live research depends on authorized GitHub reads. Add no Pi tools or skills; leave existing data skills and their other callers intact. No source investigation, queue changes, new canonical state, budget infrastructure or publication capabilities.
