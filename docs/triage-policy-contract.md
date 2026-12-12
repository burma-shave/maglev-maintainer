# Triage policy contract

Policy instances and progress consumers independently depend on this shared
interface, implemented by `extensions/policy-contract.ts`. Neither depends on a
particular policy skill or persistence implementation.

The descriptor has two required fields:

```json
{"policy_id":"cache-policy-triage","applicability":["issue","pr"]}
```

`policy_id` is stable lowercase kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).
Reject malformed IDs rather than normalizing them. The identity belongs to the
policy, not its skill name, filename, display title, run date or target number.
Keep it stable when renaming a skill. Distinct selected policies must have unique
IDs; callers use `validateDistinctPolicies` before dispatch to detect collisions.
There is no implicit skill-name fallback, automatic registry or version field.

`applicability` is an unordered, nonempty, duplicate-free list. Supported members
are `issue` and `pr`; a combined policy lists both, never scalar `both`.
Consumers validate members individually. A valid excluded target is
`not-applicable` for checking, and cannot be recorded. Future target types extend
the member vocabulary, not combination values.

Authored skills put the declaration in a `## Policy contract` body section with
ordinary Pi frontmatter unchanged. Parents read the declaration and supply it to
the progress API. There is no arbitrary-path skill loader/parser; runtime
validation cannot prove the supplied descriptor faithfully copied a skill.
Existing undeclared skills must explicitly adopt the contract before tracking.

The contract does not require queue buckets, checkpoint files, verdict schemas,
or persistence tools. Policy rules remain independent of orchestration. See
[progress](policy-triage-progress.md) for that optional consumer and the packaged
`maglev-policy-authoring` skill for authoring guidance. Policy edits do not
invalidate timestamps automatically; force reassessment or explicitly reset
checkpoints (after draining in-flight work) when rules change.
