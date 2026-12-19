import { isAbsolute, relative, sep } from "node:path";
import { REPO } from "./constants.ts";
import { DISPLAY_NAME, PACKAGE_NAME, ROOT_ENV_VAR, INFO_COMMAND, STATUS_COMMAND, ISSUE_ANALYST, PR_ANALYST, INVESTIGATOR } from "./identity.ts";
import type { Storage } from "./storage.ts";
import { runtimeIdentity } from "./api-runtime.ts";
import { validBenchId, type BenchDefinition } from "./bench-registry.ts";

export interface WorkspaceContextInput {
	pr?: number;
	benchId?: string;
	benchDefinitions?: BenchDefinition[];
	cwd?: string;
}

function firstRelativeSegment(base: string, path: string): string | undefined {
	const rel = relative(base, path);
	if (!rel || rel.startsWith("..") || isAbsolute(rel)) return undefined;
	return rel.split(sep)[0];
}

function prFromBenchSegment(segment?: string): number | undefined {
	const match = segment?.match(/^pr-(\d+)$/);
	if (!match) return undefined;
	return Number(match[1]);
}

export function buildWorkspaceContext(input: WorkspaceContextInput, storage: Storage) {
	const cwd = input.cwd;
	const currentSegment = cwd ? firstRelativeSegment(storage.checkoutRoot, cwd) : undefined;
	const definitions = input.benchDefinitions ?? [];
	const currentBenchId = currentSegment && validBenchId(currentSegment) ? currentSegment : undefined;
	const currentDefinition = definitions.find((bench) => bench.id === currentBenchId);
	const currentPr = currentDefinition?.pr ?? prFromBenchSegment(currentSegment);
	if (input.benchId && !validBenchId(input.benchId)) throw new Error("Invalid Bench ID.");
	if (input.benchId && input.pr) throw new Error("Specify benchId or pr, not both.");
	const targetDefinition = input.pr ? definitions.find((bench) => bench.pr === input.pr) : definitions.find((bench) => bench.id === (input.benchId ?? currentBenchId));
	const targetPr = input.pr ?? targetDefinition?.pr ?? (input.benchId ? prFromBenchSegment(input.benchId) : currentPr);
	const targetBenchId = targetDefinition?.id ?? input.benchId ?? (input.pr ? `pr-${input.pr}` : currentBenchId);
	const currentCheckoutPath = currentBenchId ? storage.bench(currentBenchId).checkout : undefined;
	const targetPaths = targetBenchId ? storage.bench(targetBenchId) : undefined;
	const targetCheckoutPath = targetPaths?.checkout;
	const targetBenchStateDir = targetPaths?.directory;

	return {
		schemaVersion: 1,
		package: {
			name: PACKAGE_NAME,
			displayName: DISPLAY_NAME,
			rootEnvVar: ROOT_ENV_VAR,
			infoCommand: INFO_COMMAND,
			statusCommand: STATUS_COMMAND,
			issueAnalyst: ISSUE_ANALYST,
			prAnalyst: PR_ANALYST,
			investigator: INVESTIGATOR,
		},
		repo: REPO,
		cwd,
		maintainerRoot: storage.root,
		state: {
			stateDir: storage.stateDir,
			snapshotFile: storage.snapshotFile,
			decisionsFile: storage.decisionsFile,
			pendingWorkFile: storage.pendingWorkFile,
			policyProgressFile: storage.policyProgressFile,
			ownership: {
				[storage.snapshotFile]: ["maglev_pr_refresh_metadata"],
				[storage.decisionsFile]: ["maglev_pr_decisions"],
				[storage.policyProgressFile]: ["maglev_policy_progress"],
				[storage.pendingWorkFile]: ["maglev_pending_work_*", "maglev_pr_review_draft_*"],
				...(targetPaths ? { [targetPaths.definition]: ["maglev_bench_start", "maglev_bench_associate_pr", "maglev_bench_close"] } : {}),
			},
			mutationGuidance: "Canonical state is not an ordinary working artifact. Use its owning tools; discovery does not authorize direct editing.",
		},
		benches: {
			checkoutDir: storage.checkoutRoot,
			benchStateDir: storage.benchStateDir,
			currentPr,
			currentBenchId,
			currentBranchName: currentDefinition?.branchName ?? (currentPr ? `pr-${currentPr}` : undefined),
			isCurrentCheckoutBench: Boolean(currentBenchId),
			currentCheckoutPath,
			isCurrentCheckoutPrBench: Boolean(currentPr),
			targetPr,
			targetBenchId,
			targetCheckoutPath,
			targetBenchStateDir,
			targetBranchName: targetDefinition?.branchName ?? (targetPr ? `pr-${targetPr}` : undefined),
			targetTmuxSessionName: targetBenchId,
		},
		artifacts: {
			plansDir: storage.plansDir,
			generatedScriptsDir: storage.scriptsDir,
			pendingContextDir: storage.pendingContextDir,
			reviewDraftStorage: "canonical pending-work proposals; select by repository/PR or proposalId",
			targetReportsDir: targetPaths?.reports,
		},
		maglevCheckout: {
			path: storage.maglevPath,
			resolverTool: "maglev_checkout",
		},
		companionRepos: {
			companionReposDir: storage.companionRepoRoot,
			resolverTool: "maglev_companion_repos_resolve",
		},
		runtimes: {
			runtimeDir: storage.runtimeDir,
			legacySourceRoot: storage.legacySourceRoot,
			legacy: storage.runtime("legacy"),
			target: targetBenchId ? runtimeIdentity({ implementation: "maglev", benchId: targetBenchId }, { storage, cwd: cwd ?? storage.root }) : undefined,
			defaultMaglevPort: 4000,
			defaultLegacyPort: 8080,
		},
		capabilities: {
			apiStartTool: "maglev_api_runtime_start",
			apiStopTool: "maglev_api_runtime_stop",
			apiStatusTool: "maglev_api_runtime_status",
			workspaceContextTool: "maglev_workspace_context",
			checkoutTool: "maglev_checkout",
			companionReposTool: "maglev_companion_repos_resolve",
			snapshotStalenessTool: "maglev_pr_snapshot_staleness",
			refreshMetadataTool: "maglev_pr_refresh_metadata",
			loadMetadataTool: "maglev_pr_load_metadata",
			stateQueryTool: "maglev_pr_state_query",
			benchListTool: "maglev_bench_list",
			benchInspectTool: "maglev_bench_inspect",
			benchStartTool: "maglev_bench_start",
			benchCloseTool: "maglev_bench_close",
			benchResetTool: "maglev_bench_reset",
			benchResolvePrTool: "maglev_bench_resolve_pr",
			benchAssociatePrTool: "maglev_bench_associate_pr",
			reviewDraftSaveTool: "maglev_pr_review_draft_save",
			reviewDraftClearTool: "maglev_pr_review_draft_clear",
			reviewDraftListTool: "maglev_pr_review_draft_list",
			reviewDraftLoadTool: "maglev_pr_review_draft_load",
			decisionsTool: "maglev_pr_decisions",
			policyProgressTool: "maglev_policy_progress",
			pendingWorkListTool: "maglev_pending_work_list",
			pendingWorkLoadTool: "maglev_pending_work_load",
			pendingWorkCreateTool: "maglev_pending_work_create",
			pendingWorkUpdateTool: "maglev_pending_work_update",
			pendingWorkActivityTool: "maglev_pending_work_activity",
			pendingWorkContextTool: "maglev_pending_work_context",
		},
		conventions: {
			prBenchNamePattern: "pr-<PR>",
			branchBenchNamePattern: "branch-<slug>-<hash>",
			generatedReports: "Use artifacts.targetReportsDir for PR or branch Bench reports and handoffs; association never changes paths. Without a target Bench, use artifacts.plansDir, not checkout-local tmp. Respect explicit output destinations.",
			generatedScripts: "Store privileged handoff scripts in artifacts.generatedScriptsDir; request executable mode 0777 filtered by operator umask/default ACLs (typically 0775 or 0770). For a newly generated existing file add execution without stripping inherited group write or ACL access; do not reset modes. Human execution performs listed writes immediately unless preview/apply gates were explicitly requested; generation never authorizes execution.",
		},
	};
}

export function formatWorkspaceContext(context: ReturnType<typeof buildWorkspaceContext>): string {
	const lines = [
		`${DISPLAY_NAME} workspace context`,
		`Repo: ${context.repo}`,
		`Issue Analyst: ${context.package.issueAnalyst}`,
		`PR Analyst: ${context.package.prAnalyst}`,
		`Investigator: ${context.package.investigator}`,
		`Maintainer root: ${context.maintainerRoot}`,
		context.cwd ? `Current directory: ${context.cwd}` : undefined,
		context.benches.currentPr ? `Current PR Bench: #${context.benches.currentPr} at ${context.benches.currentCheckoutPath}` : context.benches.currentBenchId ? `Current Bench: ${context.benches.currentBenchId} at ${context.benches.currentCheckoutPath}` : "Current Bench: not detected from cwd",
		context.benches.targetPr ? `Target PR: #${context.benches.targetPr}` : "Target PR: not set",
		context.benches.targetCheckoutPath ? `Target checkout: ${context.benches.targetCheckoutPath}` : undefined,
		context.artifacts.targetReportsDir ? `Target reports: ${context.artifacts.targetReportsDir}` : undefined,
		`Snapshot: ${context.state.snapshotFile}`,
		`Decisions: ${context.state.decisionsFile}`,
		`Policy progress: ${context.state.policyProgressFile}`,
		`Pending work: ${context.state.pendingWorkFile}`,
		`Pending context: ${context.artifacts.pendingContextDir}`,
		`Review drafts: ${context.artifacts.reviewDraftStorage}`,
		`Plans dir: ${context.artifacts.plansDir}`,
		`Generated scripts dir: ${context.artifacts.generatedScriptsDir}`,
		`Canonical state: ${context.state.mutationGuidance}`,
		`Maglev source checkout: ${context.maglevCheckout.path}`,
		`Companion repos dir: ${context.companionRepos.companionReposDir}`,
	].filter(Boolean);
	return lines.join("\n");
}
