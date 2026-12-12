---
name: maglev-policy-authoring
description: Author or revise a tracked Maglev triage policy skill with explicit stable identity and issue/PR applicability. Use when defining a policy contract, not when running triage.
---

# Author a triage policy

Read `../../docs/triage-policy-contract.md` for the authoritative shared interface.
Policy instances and progress independently depend on that interface; do not
couple policy rules to checkpoint storage or a particular orchestration workflow.

Use ordinary Pi frontmatter (`name`, `description`) and put the declaration in
a named `## Policy contract` section in the skill body, not custom frontmatter.

## Policy contract

Copy one appropriate example into the policy's body section and choose its own ID.
Issue-only:

```yaml
policy_id: issue-policy-triage
applicability: [issue]
```

PR-only:

```yaml
policy_id: pr-policy-triage
applicability: [pr]
```

Combined:

```yaml
policy_id: combined-policy-triage
applicability: [issue, pr]
```

## Identity and rules

- Own a unique stable lowercase kebab-case `policy_id`. Keep it across skill,
  path and title renames. Never encode a target number or run date.
- Applicability is an unordered nonempty duplicate-free list of supported
  members (`issue`, `pr`), never scalar `both`. Callers validate distinct selected
  policies for ID collisions before dispatch. No automatic registry exists.
- State policy rules, evidence limits, protected actors and issue/PR outcomes
  explicitly. Issue defect reports and PR contribution decisions may differ;
  applicability to both does not require the same outcome for both.
- Separate rules from parent orchestration: callers acquire fresh timestamps,
  accept evidence, save required history/proposals and only then checkpoint.
  Use `maglev-policy-progress` for that optional workflow.
- Existing skills without this declaration cannot participate in tracked triage
  until explicitly adopted. Never infer identity from a skill name.
- Rule edits do not invalidate timestamps automatically. Force reassessment to
  bypass a match without deleting it. If earlier completions are unusable, stop
  or drain in-flight work for the scope and explicitly reset affected checkpoints
  before rerunning; failed forced work otherwise leaves the old match reusable.

Do not edit personal policy skills or alignment prompts without separate
explicit authorization. This packaged guidance does not activate tracking there.
