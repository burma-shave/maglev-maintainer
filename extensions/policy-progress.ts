import { REPO } from "./constants.ts";
import { validatePolicyContract, validatePolicyId, validateTargetType, type PolicyTargetType } from "./policy-contract.ts";

export interface ProgressKey { repo: string; targetType: PolicyTargetType; number: number; policy_id: string; }
export interface PolicyCheckpoint extends ProgressKey { evaluatedUpdatedAt: string; completedAt: string; }
export interface ProgressTarget { repo: string; targetType: PolicyTargetType; number: number; }
export interface PolicyRequest extends ProgressTarget { policy: unknown; }
export interface CheckRequest extends PolicyRequest { updatedAt?: string | null; force?: boolean; }
export interface RecordRequest extends PolicyRequest {
	evaluatedUpdatedAt: string;
	completed: boolean;
	accepted: boolean;
	requiredRecordsSaved: boolean;
}
export interface ResetRequest { repo: string; policy_id: string; target?: { targetType: PolicyTargetType; number: number }; }

export function validateRecord(input: RecordRequest, configuredRepo = REPO): PolicyKeyRecord {
	const { key, applicable } = policyTarget(input, configuredRepo);
	if (!applicable) throw new Error("Policy does not apply to this target; recording refused");
	for (const field of ["completed", "accepted", "requiredRecordsSaved"] as const) {
		if (input[field] !== true) throw new Error(`${field} must be explicitly true before checkpointing`);
	}
	return { ...key, evaluatedUpdatedAt: requireTimestamp(input.evaluatedUpdatedAt, "evaluatedUpdatedAt") };
}
type PolicyKeyRecord = ProgressKey & { evaluatedUpdatedAt: string };
/** Pure latest-successful update; caller supplies completion time separately. */
export function recordPolicyProgress(input: RecordRequest, checkpoints: PolicyCheckpoint[], completedAt: string, configuredRepo = REPO) {
	const evaluated = validateRecord(input, configuredRepo);
	requireTimestamp(completedAt, "completedAt");
	const index = checkpoints.findIndex(c => checkpointKey(c) === checkpointKey(evaluated));
	const current = checkpoints[index];
	if (current) {
		const delta = compareInstants(timestampInstant(evaluated.evaluatedUpdatedAt)!, timestampInstant(current.evaluatedUpdatedAt)!);
		if (delta <= 0) return { status: delta === 0 ? "unchanged" as const : "ignored-older" as const, checkpoint: current, checkpoints };
	}
	const checkpoint = { ...evaluated, completedAt };
	const next = [...checkpoints];
	if (index < 0) next.push(checkpoint); else next[index] = checkpoint;
	return { status: "recorded" as const, checkpoint, checkpoints: next };
}
export function validateReset(input: ResetRequest, configuredRepo = REPO): ResetRequest {
	validatePolicyId(input.policy_id);
	const repo = validateRepo(input.repo, configuredRepo);
	const target = input.target === undefined ? undefined : validateTarget({ ...input.target, repo }, configuredRepo);
	return { repo, policy_id: input.policy_id, ...(target ? { target: { targetType: target.targetType, number: target.number } } : {}) };
}
export function resetPolicyProgress(input: ResetRequest, checkpoints: PolicyCheckpoint[], configuredRepo = REPO) {
	const scope = validateReset(input, configuredRepo);
	const next = checkpoints.filter(c => !(c.repo.toLowerCase() === scope.repo.toLowerCase() && c.policy_id === scope.policy_id && (!scope.target || (c.targetType === scope.target.targetType && c.number === scope.target.number))));
	return { removed: checkpoints.length - next.length, checkpoints: next };
}

export function validateRepo(repo: unknown, configuredRepo = REPO): string {
	if (typeof repo !== "string" || !/^[a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+$/i.test(repo)) throw new Error("repo must be an owner/name pair");
	if (repo.toLowerCase() !== configuredRepo.toLowerCase()) throw new Error(`repo must be the configured repository ${configuredRepo}`);
	return configuredRepo;
}
export function validateTarget(input: ProgressTarget, configuredRepo = REPO): ProgressTarget {
	const repo = validateRepo(input.repo, configuredRepo);
	validateTargetType(input.targetType);
	if (!Number.isSafeInteger(input.number) || input.number <= 0) throw new Error("number must be a positive safe integer");
	return { repo, targetType: input.targetType, number: input.number };
}
export function validateKey(input: ProgressKey, configuredRepo = REPO): ProgressKey {
	validatePolicyId(input.policy_id);
	return { ...validateTarget(input, configuredRepo), policy_id: input.policy_id };
}
export function checkpointKey(input: ProgressKey): string {
	return JSON.stringify([input.repo.toLowerCase(), input.targetType, input.number, input.policy_id]);
}
export function policyTarget(input: PolicyRequest, configuredRepo = REPO) {
	const policy = validatePolicyContract(input.policy);
	const key = { ...validateTarget(input, configuredRepo), policy_id: policy.policy_id };
	return { key, applicable: policy.applicability.includes(key.targetType) };
}
interface Instant { wholeSecondMs: number; fraction: string; }
function compareInstants(a: Instant, b: Instant): number {
	if (a.wholeSecondMs !== b.wholeSecondMs) return a.wholeSecondMs - b.wholeSecondMs;
	// With trailing zeros removed, fractional digits sort in decimal order.
	return a.fraction === b.fraction ? 0 : a.fraction < b.fraction ? -1 : 1;
}
/** ISO timestamp with an explicit timezone; reject date-only/local and invalid dates. */
export function timestampInstant(value: unknown): Instant | undefined {
	if (typeof value !== "string") return undefined;
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
	if (!m) return undefined;
	const [, y, mo, d, h, mi, s, digits = "", zone] = m;
	const days = new Date(`${y}-${mo}-01T00:00:00Z`);
	days.setUTCMonth(days.getUTCMonth() + 1); days.setUTCDate(0);
	if (+mo < 1 || +mo > 12 || +d < 1 || +d > days.getUTCDate() || +h > 23 || +mi > 59 || +s > 59 || (zone !== "Z" && (+zone.slice(1, 3) > 23 || +zone.slice(4) > 59))) return undefined;
	// Parse only the whole second so Date.parse cannot truncate fractional digits.
	const wholeSecondMs = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:${s}${zone}`);
	return Number.isFinite(wholeSecondMs) ? { wholeSecondMs, fraction: digits.replace(/0+$/, "") } : undefined;
}
export function requireTimestamp(value: unknown, field: string): string {
	if (timestampInstant(value) === undefined) throw new Error(`${field} must be a valid ISO timestamp with timezone`);
	return value as string;
}
export function checkPolicyProgress(input: CheckRequest, checkpoints: PolicyCheckpoint[], configuredRepo = REPO) {
	const { key, applicable } = policyTarget(input, configuredRepo);
	const checkpoint = checkpoints.find(c => checkpointKey(c) === checkpointKey(key));
	const currentInstant = timestampInstant(input.updatedAt);
	const basis = { key, updatedAt: input.updatedAt ?? null, evaluatedUpdatedAt: checkpoint?.evaluatedUpdatedAt ?? null, checkpoint: checkpoint ?? null, heuristic: "timestamp-only; not verified evidence coverage" };
	const result = (status: "skip" | "assess" | "not-applicable", reason: string) => ({ ...basis, status, reason });
	if (!applicable) return result("not-applicable", "policy-excludes-target");
	if (input.force !== undefined && typeof input.force !== "boolean") throw new Error("force must be boolean");
	if (input.force) return result("assess", "forced");
	if (input.updatedAt === undefined || input.updatedAt === null) return result("assess", "missing-current-timestamp");
	if (currentInstant === undefined) return result("assess", "invalid-current-timestamp");
	if (!checkpoint) return result("assess", "no-checkpoint");
	return compareInstants(currentInstant, timestampInstant(checkpoint.evaluatedUpdatedAt)!) === 0 ? result("skip", "timestamp-match") : result("assess", "timestamp-changed");
}
