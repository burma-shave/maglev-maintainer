import { type ExtensionAPI, truncateHead, withFileMutationQueue } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { StringEnum } from "@earendil-works/pi-ai";
import { MAGLEV_TOOL_NAMESPACE } from "./tool-namespace.ts";
import { PENDING_WORK_FILE, PENDING_CONTEXT_DIR } from "./paths.ts";
import { createPendingContext, listPendingContexts, cleanupPendingContext } from "./pending-work-context.ts";
import { createProposal, updateProposal } from "./pending-work-operations.ts";
import type { ReviewValidationDeps } from "./review-validation.ts";
import { runJson, runText } from "./utils.ts";
import { listPendingProposals, loadPendingProposals, savePendingActivity } from "./pending-work.ts";
import type { PendingRevision } from "./pending-work-schema.ts";
import { toolResult } from "./utils.ts";

const text = () => Type.String({ minLength: 1 });
const strings = () => Type.Array(text());
const disposition = StringEnum(["pending", "completed", "discarded"] as const);
const kind = StringEnum(["issue-comment", "pr-comment", "pr-review", "issue-create", "thread-resolve", "pr-description", "labels"] as const);
const target = Type.Object({ repo: text(), type: StringEnum(["issue", "pr", "repository"] as const), number: Type.Optional(Type.Integer({ minimum: 1 })), threadId: Type.Optional(text()) }, { additionalProperties: false });
const note = Type.Object({ at: text(), source: StringEnum(["user", "agent", "result"] as const), text: text(), outcome: Type.Optional(StringEnum(["succeeded", "failed", "unknown"] as const)) }, { additionalProperties: false });
const fields = { target, kind, payload: Type.Record(Type.String(), Type.Unknown()), rationale: text(), context: strings(), activities: strings(), disposition };
export const PendingCreateSchema = Type.Object({ proposal: Type.Object({ ...fields, revision: Type.Optional(text()), notes: Type.Array(note) }, { additionalProperties: false }) }, { additionalProperties: false });
export const PendingUpdateSchema = Type.Object({ id: text(), expectedToken: text(), changes: Type.Optional(Type.Partial(Type.Object(fields, { additionalProperties: false }))), note }, { additionalProperties: false });
export const PendingListSchema = Type.Object({ repo: Type.Optional(text()), target: Type.Optional(Type.Partial(target)), activity: Type.Optional(text()), kind: Type.Optional(kind), disposition: Type.Optional(StringEnum(["pending", "completed", "discarded", "all"] as const)), offset: Type.Optional(Type.Integer({ minimum: 0 })), limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })) }, { additionalProperties: false });
export const PendingLoadSchema = Type.Object({ ids: Type.Optional(strings()), activityIds: Type.Optional(strings()) }, { additionalProperties: false });
export const PendingActivitySchema = Type.Object({ id: Type.Optional(text()), expectedToken: Type.Optional(text()), summary: text(), context: strings(), notes: Type.Array(Type.Object({ at: text(), text: text() }, { additionalProperties: false })) }, { additionalProperties: false });

export function registerPendingWorkTools(pi: ExtensionAPI, file = PENDING_WORK_FILE, contextRoot = PENDING_CONTEXT_DIR, validation?: ReviewValidationDeps) {
	const remote = (signal?: AbortSignal): ReviewValidationDeps => validation ?? { runJson: (cmd, args) => runJson(cmd, args, signal), runText: (cmd, args) => runText(cmd, args, undefined, signal) };
	const register = (action: string, parameters: any, description: string, mutate: boolean, run: (params: any, signal?: AbortSignal) => Promise<unknown>) => pi.registerTool({
		name: `maglev_pending_work_${action}`, namespace: MAGLEV_TOOL_NAMESPACE, label: `Pending work ${action}`,
		description: `${description} Persists local JSON; review-content saves perform read-only GitHub validation. Never publishes. Output capped at 2000 lines/50 KiB; load fewer IDs or read the pending-work path for omitted content.`,
		promptSnippet: description,
		promptGuidelines: ["Use maglev_workspace_context for configured paths. Use maglev_pending_work_list before creating related work, maglev_pending_work_load for selected details and local edit tokens, and maglev_pending_work_update for explicit dated agent/user judgments. Saving, keeping, or selecting proposals never authorizes publication, requests a script, or completes work. Fingerprints/results are not completion gates; preserve earlier content and uncertainty. PR decisions/history remain separate."],
		parameters,
		async execute(_id, params, signal) {
			const data = mutate ? await withFileMutationQueue(file, () => run(params, signal)) : await run(params, signal);
			const text = JSON.stringify({ pendingWorkPath: file, data }, null, 2);
			const truncated = truncateHead(text);
			return toolResult(truncated.content + (truncated.truncated ? `\n[Truncated. Full canonical content: ${file}. Load fewer IDs or read with offset/limit.]` : ""), { pendingWorkPath: file, data, truncated: truncated.truncated });
		},
	});
	register("context", Type.Object({ action: StringEnum(["create", "list", "cleanup"] as const), summary: Type.Optional(text()), id: Type.Optional(text()), apply: Type.Optional(Type.Boolean()), incorporated: Type.Optional(Type.Boolean()), noUnresolvedOrUniqueEvidence: Type.Optional(Type.Boolean()), explanation: Type.Optional(text()) }, { additionalProperties: false }), "Discover or create unique durable child contribution directories. Cleanup plans by default; apply only on explicit request after parent acceptance and reference checks.", true, async (params, signal) => {
		if (params.action === "list") return listPendingContexts(contextRoot, file);
		if (params.action === "create") return createPendingContext(contextRoot, params.summary);
		return cleanupPendingContext(contextRoot, file, params, { signal });
	});
	register("list", PendingListSchema, "List compact filtered pending proposals and activity summaries.", false, params => listPendingProposals(file, params));
	register("load", PendingLoadSchema, "Load selected proposals together, including earlier content, notes, linked activities, and local edit tokens.", false, params => loadPendingProposals(file, params.ids ?? [], params.activityIds ?? []));
	register("create", PendingCreateSchema, "Create a structured pending proposal with a stable ID, explicit target, private rationale and sources.", true, (params, signal) => createProposal(file, params.proposal as PendingRevision, remote(signal), { signal }));
	register("update", PendingUpdateSchema, "Update, complete, or discard a proposal with a dated explanation; retain earlier content and notes.", true, (params, signal) => updateProposal(file, params.id, params.expectedToken, { changes: params.changes, note: params.note }, remote(signal), { signal }));
	register("activity", PendingActivitySchema, "Create or update shared activity context; append notes, including no-change outcomes without proposals.", true, (params, signal) => savePendingActivity(file, params, { signal }));
}
