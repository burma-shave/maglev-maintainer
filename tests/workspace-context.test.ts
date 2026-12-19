import assert from "node:assert/strict";
import test from "node:test";
import { access, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { branchBenchDefinition } from "../extensions/bench-registry.ts";
import { runtimeIdentity } from "../extensions/api-runtime.ts";
import { CheckoutManager } from "../extensions/checkout-manager.ts";
import { buildWorkspaceContext, formatWorkspaceContext } from "../extensions/workspace-context.ts";

import { Storage } from "../extensions/storage.ts";
const paths = new Storage("/var/lib/maglev-maintainer");

test("buildWorkspaceContext detects current PR Bench from cwd", () => {
	const context = buildWorkspaceContext({ cwd: "/var/lib/maglev-maintainer/checkouts/pr-1416/internal/restapi" }, paths);

	assert.equal(context.schemaVersion, 1);
	assert.equal(context.maglevCheckout.path, "/var/lib/maglev-maintainer/checkouts/maglev");
	assert.equal(context.package.name, "maglev-maintainer");
	assert.equal(context.package.rootEnvVar, "MAGLEV_MAINTAINER_ROOT");
	assert.equal(context.package.investigator, "maglev-maintainer.investigator");
	assert.equal(context.package.issueAnalyst, "maglev-maintainer.issue-analyst");
	assert.equal(context.package.prAnalyst, "maglev-maintainer.pr-analyst");
	assert.equal(context.package.statusCommand, "maglev-maintainer-status");
	assert.equal(context.maglevCheckout.resolverTool, "maglev_checkout");
	assert.equal(context.capabilities.checkoutTool, "maglev_checkout");
	assert.equal(context.capabilities.workspaceContextTool, "maglev_workspace_context");
	assert.equal(context.capabilities.benchResolvePrTool, "maglev_bench_resolve_pr");
	assert.equal(context.capabilities.benchStartTool, "maglev_bench_start");
	assert.equal(context.capabilities.benchInspectTool, "maglev_bench_inspect");
	assert.equal(context.capabilities.benchCloseTool, "maglev_bench_close");
	assert.equal(context.capabilities.benchResetTool, "maglev_bench_reset");
	assert.ok(!("generalBenchStartTool" in context.capabilities));
	assert.equal(context.capabilities.companionReposTool, "maglev_companion_repos_resolve");
	assert.ok(!("reviewInstructionsLoadTool" in context.capabilities));
	assert.equal(context.capabilities.decisionsTool, "maglev_pr_decisions");
	assert.equal(context.capabilities.reviewDraftSaveTool, "maglev_pr_review_draft_save");
	assert.equal(context.capabilities.reviewDraftClearTool, "maglev_pr_review_draft_clear");
	assert.equal(context.capabilities.reviewDraftListTool, "maglev_pr_review_draft_list");
	assert.equal(context.capabilities.reviewDraftLoadTool, "maglev_pr_review_draft_load");
	assert.ok(!("benchKickoffTool" in context.capabilities));
	assert.ok(!("reviewJsonTool" in context.capabilities));
	assert.ok(!("reviewJsonLoadTool" in context.capabilities));
	assert.equal(context.benches.currentPr, 1416);
	assert.equal(context.benches.isCurrentCheckoutPrBench, true);
	assert.equal(context.benches.currentCheckoutPath, "/var/lib/maglev-maintainer/checkouts/pr-1416");
	assert.equal(context.benches.targetPr, 1416);
	assert.equal(context.benches.targetCheckoutPath, "/var/lib/maglev-maintainer/checkouts/pr-1416");
	assert.equal(context.benches.targetBenchStateDir, "/var/lib/maglev-maintainer/benches/pr-1416");
	assert.equal(context.artifacts.targetReportsDir, "/var/lib/maglev-maintainer/benches/pr-1416/reports");
	assert.equal(context.companionRepos.companionReposDir, "/var/lib/maglev-maintainer/companion-repos");
	assert.equal(context.runtimes.runtimeDir, "/var/lib/maglev-maintainer/runtimes");
	assert.equal(context.capabilities.apiStartTool, "maglev_api_runtime_start");
	assert.equal(context.capabilities.apiStopTool, "maglev_api_runtime_stop");
	assert.equal(context.capabilities.apiStatusTool, "maglev_api_runtime_status");
});

test("buildWorkspaceContext allows explicit target PR outside a PR Bench", () => {
	const context = buildWorkspaceContext({ pr: 2000, cwd: "/workspace/maglev" }, paths);

	assert.equal(context.benches.currentPr, undefined);
	assert.equal(context.benches.isCurrentCheckoutPrBench, false);
	assert.equal(context.benches.targetPr, 2000);
	assert.equal(context.benches.targetBranchName, "pr-2000");
	assert.equal(context.artifacts.targetReportsDir, "/var/lib/maglev-maintainer/benches/pr-2000/reports");
});

test("buildWorkspaceContext ignores obsolete workspace placement", () => {
	const supplied = Object.assign(new Storage(paths.root), { obaWorkspace: "/custom/oba" });
	const context = buildWorkspaceContext({}, supplied);
	assert.equal(context.maglevCheckout.path, "/var/lib/maglev-maintainer/checkouts/maglev");
});

test("generated scripts use the configured shared root, independently of Bench", () => {
	const context = buildWorkspaceContext({ pr: 7 }, new Storage("/custom/maintainer"));
	assert.equal(context.artifacts.generatedScriptsDir, "/custom/maintainer/scripts");
	assert.match(context.conventions.generatedScripts, /0777.*umask\/default ACLs/);
	assert.match(context.conventions.generatedScripts, /without stripping inherited group write/);
	assert.match(context.conventions.generatedScripts, /Human execution performs listed writes immediately/);
	assert.match(context.conventions.generatedScripts, /generation never authorizes execution/);
	assert.match(context.conventions.generatedReports, /Without a target Bench, use artifacts.plansDir/);
	assert.equal(buildWorkspaceContext({}, paths).artifacts.generatedScriptsDir, "/var/lib/maglev-maintainer/scripts");
});

test("discovery and operations share exact alternate-root paths without provisioning", async t => {
	const temp = await mkdtemp(join(tmpdir(), "context-layout-"));
	t.after(() => rm(temp, { recursive: true, force: true }));
	const storage = new Storage(join(temp, "missing"));
	const branch = branchBenchDefinition("feature/coherent-layout");
	const associated = { ...branch, pr: 42 };
	const general = buildWorkspaceContext({}, storage);
	assert.equal(general.state.policyProgressFile, storage.policyProgressFile);
	assert.equal(storage.policyProgressFile, join(storage.root, "state", "policy-progress.json"));
	assert.deepEqual(general.state.ownership[storage.policyProgressFile], ["maglev_policy_progress"]);
	assert.equal(general.capabilities.policyProgressTool, "maglev_policy_progress");
	const { checkStoredPolicyProgress } = await import("../extensions/policy-progress-store.ts");
	assert.equal((await checkStoredPolicyProgress(storage.policyProgressFile, { repo: general.repo, targetType: "issue", number: 1, policy: { policy_id: "example", applicability: ["issue"] } }, { fs: storage.fs })).status, "assess");
	assert.equal(general.artifacts.targetReportsDir, undefined);
	assert.equal(general.runtimes.target, undefined);
	assert.equal(general.artifacts.plansDir, storage.plansDir);
	assert.equal(general.artifacts.generatedScriptsDir, storage.scriptsDir);
	assert.equal(general.artifacts.pendingContextDir, storage.pendingContextDir);
	assert.equal(general.runtimes.runtimeDir, storage.runtimeDir);
	assert.deepEqual(general.runtimes.legacy, storage.runtime("legacy"));
	assert.equal(general.maglevCheckout.path, new CheckoutManager(storage).maglevPath);
	assert.equal(general.companionRepos.companionReposDir, storage.companionRepoRoot);
	for (const [input, id] of [
		[{ pr: 7 }, "pr-7"],
		[{ benchId: branch.id, benchDefinitions: [branch] }, branch.id],
		[{ pr: 42, benchDefinitions: [associated] }, branch.id],
		[{ cwd: join(storage.bench(branch.id).checkout, "src"), benchDefinitions: [associated] }, branch.id],
	] as const) {
		const context = buildWorkspaceContext(input, storage);
		assert.equal(context.benches.targetCheckoutPath, storage.bench(id).checkout);
		assert.equal(context.benches.targetBenchStateDir, storage.bench(id).directory);
		assert.equal(context.artifacts.targetReportsDir, storage.bench(id).reports);
		assert.deepEqual(context.runtimes.target, runtimeIdentity({ implementation: "maglev", benchId: id }, { storage, cwd: input.cwd ?? storage.root }));
		assert.deepEqual(context.state.ownership[storage.snapshotFile], ["maglev_pr_refresh_metadata"]);
		assert.deepEqual(context.state.ownership[storage.decisionsFile], ["maglev_pr_decisions"]);
		assert.ok(context.state.ownership[storage.pendingWorkFile].includes("maglev_pending_work_*"));
		assert.ok(context.state.ownership[storage.bench(id).definition].includes("maglev_bench_associate_pr"));
		assert.match(context.state.mutationGuidance, /does not authorize direct editing/);
	}
	await assert.rejects(access(storage.root), { code: "ENOENT" });
	assert.deepEqual(await readdir(temp), []);
});

test("formatWorkspaceContext summarizes key paths", () => {
	const text = formatWorkspaceContext(buildWorkspaceContext({ pr: 7, cwd: "/workspace/maglev" }, paths));

	assert.match(text, /Maglev Maintainer workspace context/);
	assert.match(text, /Target PR: #7/);
	assert.match(text, /Target reports: \/var\/lib\/maglev-maintainer\/benches\/pr-7\/reports/);
	assert.match(text, /Snapshot: \/var\/lib\/maglev-maintainer\/state\/github-snapshot.json/);
	assert.match(text, /Generated scripts dir: \/var\/lib\/maglev-maintainer\/scripts/);
	assert.match(text, /Companion repos dir: \/var\/lib\/maglev-maintainer\/companion-repos/);
});
