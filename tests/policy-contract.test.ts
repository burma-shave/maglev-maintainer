import assert from "node:assert/strict";
import test from "node:test";
import { validatePolicyContract, validateDistinctPolicies } from "../extensions/policy-contract.ts";

test("policy contract accepts explicit stable identities and unordered list applicability", () => {
	for (const applicability of [["issue"], ["pr"], ["issue", "pr"], ["pr", "issue"]]) {
		const input = { policy_id: "cache-policy-triage", applicability };
		assert.deepEqual(validatePolicyContract(input), input);
	}
	assert.equal(validateDistinctPolicies([{ policy_id: "a", applicability: ["pr"] }, { policy_id: "b", applicability: ["pr"] }]).length, 2);
});
test("invalid descriptors and distinct-policy collisions fail without fallbacks", () => {
	for (const input of [undefined, null, [], {}, { name: "cache-policy-triage", applicability: ["issue"] },
		...["", "CamelCase", "bad_id", "-bad", "a--b", " a"].map(policy_id => ({ policy_id, applicability: ["pr"] })),
		...[undefined, [], "both", "issue", ["both"], ["issue", "issue"], ["pr", "unknown"]].map(applicability => ({ policy_id: "valid", applicability }))]) {
		assert.throws(() => validatePolicyContract(input));
	}
	assert.throws(() => validateDistinctPolicies([{ policy_id: "same", applicability: ["pr"] }, { policy_id: "same", applicability: ["issue"] }]), /Distinct policies/);
});
