export const TARGET_TYPES = ["issue", "pr"] as const;
export type PolicyTargetType = typeof TARGET_TYPES[number];
export interface PolicyContract { policy_id: string; applicability: PolicyTargetType[]; }

export function validatePolicyId(value: unknown): asserts value is string {
	if (typeof value !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new Error("policy_id must be a stable lowercase kebab-case identifier");
}
export function validateTargetType(value: unknown): asserts value is PolicyTargetType {
	if (!TARGET_TYPES.includes(value as PolicyTargetType)) throw new Error("targetType must be issue or pr");
}
/** No skill-name fallback, normalization, registry or policy-specific dependencies. */
export function validatePolicyContract(value: unknown): PolicyContract {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("A policy contract with policy_id and applicability is required");
	const { policy_id, applicability } = value as PolicyContract;
	validatePolicyId(policy_id);
	if (!Array.isArray(applicability) || !applicability.length) throw new Error("applicability must be a nonempty duplicate-free list of issue/pr, not a scalar such as both");
	for (const type of applicability) validateTargetType(type);
	if (new Set(applicability).size !== applicability.length) throw new Error("applicability must not contain duplicates");
	return { policy_id, applicability: [...applicability] };
}
/** Call once over distinct selected policy instances before dispatch. */
export function validateDistinctPolicies(values: unknown[]): PolicyContract[] {
	const policies = values.map(validatePolicyContract);
	if (new Set(policies.map(p => p.policy_id)).size !== policies.length) throw new Error("Distinct policies must not share a policy_id");
	return policies;
}
