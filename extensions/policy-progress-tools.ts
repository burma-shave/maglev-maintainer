import { type ExtensionAPI, withFileMutationQueue } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { Check, Errors } from "typebox/value";
import { StringEnum } from "@earendil-works/pi-ai";
import { MAGLEV_TOOL_NAMESPACE } from "./tool-namespace.ts";
import { STORAGE } from "./paths.ts";
import type { Storage } from "./storage.ts";
import { checkStoredPolicyProgress, recordStoredPolicyProgress, resetStoredPolicyProgress } from "./policy-progress-store.ts";
import { toolResult } from "./utils.ts";

const text = () => Type.String({ minLength: 1 });
const policyId = () => Type.String({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" });
const targetType = StringEnum(["issue", "pr"] as const);
const target = { targetType, number: Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }) };
const policy = Type.Object({ policy_id: policyId(), applicability: Type.Array(targetType, { minItems: 1, uniqueItems: true }) }, { additionalProperties: false });
const common = { repo: text(), ...target, policy };
export const PolicyProgressSchema = Type.Union([
	Type.Object({ operation: Type.Literal("check"), ...common, updatedAt: Type.Optional(Type.Union([Type.String(), Type.Null()])), force: Type.Optional(Type.Boolean()) }, { additionalProperties: false }),
	Type.Object({ operation: Type.Literal("record"), ...common, evaluatedUpdatedAt: text(), completed: Type.Boolean(), accepted: Type.Boolean(), requiredRecordsSaved: Type.Boolean() }, { additionalProperties: false }),
	Type.Object({ operation: Type.Literal("reset"), repo: text(), policy_id: policyId(), target: Type.Optional(Type.Object(target, { additionalProperties: false })) }, { additionalProperties: false }),
]);

export function registerPolicyProgressTool(pi: ExtensionAPI, storage: Storage = STORAGE) {
	const file = storage.policyProgressFile;
	pi.registerTool({
		name: "maglev_policy_progress", namespace: MAGLEV_TOOL_NAMESPACE, label: "Policy progress",
		description: "Check, record or explicitly reset scoped issue/PR policy checkpoints. Timestamp-only heuristic; supplied facts only, no GitHub reads, policy execution or publication. Checks never write.",
		promptSnippet: "Check or maintain local timestamp-only policy triage progress.",
		promptGuidelines: ["Read the declared policy contract; validate distinct selected policy IDs. Caller acquires fresh updatedAt. Check before dispatch; parent accepts completed work and saves required history/proposals before recording the evaluated timestamp last. Pure skips are not new analyses; retain visibility of pending proposals and unresolved decisions. Force preserves old matches; stop/drain scoped work before explicit reset. Never infer code-review coverage or action authorization."],
		parameters: PolicyProgressSchema,
		prepareArguments(args) {
			// Pi coerces arguments before execute. Check the original types, including
			// list applicability, literal attestations and optional reset scope.
			const operation = args && typeof args === "object" && "operation" in args ? args.operation : undefined;
			const schema = PolicyProgressSchema.anyOf.find(s => s.properties.operation.const === operation);
			if (!schema) throw new Error("operation must be check, record or reset");
			if (!Check(schema, args)) {
				const [error] = Errors(schema, args);
				throw new Error(`Invalid policy progress arguments at ${error.instancePath || "root"}: ${error.message}`);
			}
			return args;
		},
		async execute(_id, params, signal) {
			signal?.throwIfAborted();
			const options = { fs: storage.fs, signal };
			let data;
			if (params.operation === "check") data = await checkStoredPolicyProgress(file, params, options);
			else if (params.operation === "record") data = await withFileMutationQueue(file, () => recordStoredPolicyProgress(file, params, options));
			else if (params.operation === "reset") data = await withFileMutationQueue(file, () => resetStoredPolicyProgress(file, params, options));
			else throw new Error("operation must be check, record or reset");
			const result = { policyProgressFile: file, data };
			return toolResult(JSON.stringify(result, null, 2), result);
		},
	});
}
