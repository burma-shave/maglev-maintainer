import assert from "node:assert/strict";
import test from "node:test";
import { checkPolicyProgress, recordPolicyProgress, resetPolicyProgress, timestampInstant, validateKey } from "../extensions/policy-progress.ts";

const policy = { policy_id: "cache-policy-triage", applicability: ["issue", "pr"] };
const target = { repo: "OneBusAway/maglev", targetType: "issue" as const, number: 123 };
const A = "2026-12-12T12:00:00Z";
const B = "2026-12-12T13:00:00Z";
const checkpoint = { ...target, policy_id: policy.policy_id, evaluatedUpdatedAt: A, completedAt: B };
const request = { ...target, policy, updatedAt: A };
const record = { ...target, policy, evaluatedUpdatedAt: A, completed: true, accepted: true, requiredRecordsSaved: true };

test("only completed accepted persisted assessments record evaluated facts; retries retain original completion", () => {
	for (const field of ["completed", "accepted", "requiredRecordsSaved"] as const) {
		for (const value of [false, undefined, "true"]) assert.throws(() => recordPolicyProgress({ ...record, [field]: value }, [], B), new RegExp(field));
	}
	for (const evaluatedUpdatedAt of [undefined, "invalid"]) assert.throws(() => recordPolicyProgress({ ...record, evaluatedUpdatedAt } as typeof record, [], B), /evaluatedUpdatedAt/);
	assert.throws(() => recordPolicyProgress({ ...record, policy: { ...policy, applicability: ["pr"] } }, [], B), /does not apply/);
	const first = recordPolicyProgress(record, [], B);
	assert.equal(first.status, "recorded");
	assert.equal(first.checkpoint.evaluatedUpdatedAt, A); // target may already be B
	assert.equal(checkPolicyProgress({ ...request, updatedAt: B }, first.checkpoints).status, "assess");
	const retry = recordPolicyProgress({ ...record, evaluatedUpdatedAt: "2026-12-12T13:00:00+01:00" }, first.checkpoints, "2026-12-13T00:00:00Z");
	assert.equal(retry.status, "unchanged"); assert.equal(retry.checkpoint, first.checkpoint);
	assert.equal(retry.checkpoint.completedAt, B);
	const newer = recordPolicyProgress({ ...record, evaluatedUpdatedAt: B }, first.checkpoints, B);
	const older = recordPolicyProgress(record, newer.checkpoints, B);
	assert.equal(older.status, "ignored-older"); assert.equal(older.checkpoint.evaluatedUpdatedAt, B);
});
test("reset is explicitly policy scoped and optionally target scoped", () => {
	const entries = [checkpoint, { ...checkpoint, number: 124 }, { ...checkpoint, policy_id: "other" }];
	const narrow = resetPolicyProgress({ repo: target.repo, policy_id: policy.policy_id, target }, entries);
	assert.equal(narrow.removed, 1);
	assert.equal(resetPolicyProgress({ repo: target.repo, policy_id: policy.policy_id }, entries).removed, 2);
	assert.throws(() => resetPolicyProgress({ repo: target.repo } as never, entries), /policy_id/);
	assert.throws(() => resetPolicyProgress({ repo: target.repo, policy_id: policy.policy_id, target: { number: 1 } } as never, entries), /targetType/);
});

test("timestamp-only check compares instants, not strings, and never mutates", () => {
	const entries = [checkpoint];
	for (const updatedAt of [A, "2026-12-12T13:00:00+01:00", "2026-12-12T12:00:00.000Z"]) {
		const result = checkPolicyProgress({ ...request, updatedAt }, entries);
		assert.equal(result.status, "skip"); assert.equal(result.reason, "timestamp-match");
		assert.equal(result.checkpoint, checkpoint); assert.match(result.heuristic, /timestamp-only/);
	}
	assert.equal(checkPolicyProgress({ ...request, updatedAt: B }, entries).reason, "timestamp-changed");
	assert.equal(checkPolicyProgress({ ...request, updatedAt: undefined }, entries).reason, "missing-current-timestamp");
	for (const updatedAt of ["", "invalid", "2026-02-30T12:00:00Z", "2026-12-12", "2026-12-12T25:00:00Z"]) {
		assert.equal(checkPolicyProgress({ ...request, updatedAt }, entries).reason, "invalid-current-timestamp");
		assert.equal(timestampInstant(updatedAt), undefined);
	}
	assert.equal(checkPolicyProgress({ ...request, force: true }, entries).reason, "forced");
	assert.deepEqual(entries, [checkpoint]);
});
test("sub-millisecond changes advance progress while equivalent instants remain idempotent", () => {
	const earlier = "2026-12-12T12:00:00.1234Z";
	const later = "2026-12-12T12:00:00.1239Z";
	const equivalent = "2026-12-12T13:00:00.123900+01:00";
	const first = recordPolicyProgress({ ...record, evaluatedUpdatedAt: earlier }, [], B);
	assert.equal(checkPolicyProgress({ ...request, updatedAt: later }, first.checkpoints).reason, "timestamp-changed");
	const next = recordPolicyProgress({ ...record, evaluatedUpdatedAt: later }, first.checkpoints, B);
	assert.equal(next.status, "recorded");
	assert.equal(next.checkpoint.evaluatedUpdatedAt, later);
	assert.equal(recordPolicyProgress({ ...record, evaluatedUpdatedAt: earlier }, next.checkpoints, B).status, "ignored-older");
	assert.equal(checkPolicyProgress({ ...request, updatedAt: equivalent }, next.checkpoints).status, "skip");
	assert.equal(recordPolicyProgress({ ...record, evaluatedUpdatedAt: equivalent }, next.checkpoints, B).status, "unchanged");
});

test("policy and target isolation, eligibility and configured repository validation", () => {
	assert.equal(checkPolicyProgress(request, []).reason, "no-checkpoint");
	for (const change of [{ number: 124 }, { targetType: "pr" as const }, { policy: { ...policy, policy_id: "parameter-policy-triage" } }]) {
		assert.equal(checkPolicyProgress({ ...request, ...change }, [checkpoint]).status, "assess");
	}
	assert.equal(checkPolicyProgress({ ...request, repo: "onebusaway/MAGLEV" }, [checkpoint]).status, "skip");
	assert.equal(checkPolicyProgress({ ...request, policy: { ...policy, applicability: ["pr"] } }, [checkpoint]).status, "not-applicable");
	for (const change of [{ repo: "other/maglev" }, { repo: "bad" }, { number: 0 }, { number: 1.5 }, { targetType: "both" }, { policy: {} }]) {
		assert.throws(() => checkPolicyProgress({ ...request, ...change } as typeof request, [checkpoint]));
	}
	assert.throws(() => validateKey({ ...checkpoint, policy_id: "Bad" }));
	assert.equal(checkPolicyProgress({ ...request, repo: "other/repo" }, [], "other/repo").status, "assess");
});
