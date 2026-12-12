import assert from "node:assert/strict";
import { lstat, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

test("isolated Pi loading exposes only checkout apply/ref and discovery/plans never provision storage", async (t) => {
	const install = process.env.PI_MANAGED_INSTALL_ROOT;
	if (!install) { t.skip("Pi installation unavailable; isolated extension validation required separately"); return; }
	const version = (await readFile(join(install, "current-version"), "utf8")).trim();
	const modules = join(install, "releases", version, "node_modules", "@earendil-works");
	const { loadExtensions } = await import(pathToFileURL(join(modules, "pi-coding-agent/dist/core/extensions/loader.js")).href);
	const { validateToolArguments } = await import(pathToFileURL(join(modules, "pi-ai/dist/utils/validation.js")).href);
	const temp = await mkdtemp(join(tmpdir(), "managed-tool-loading-"));
	t.after(() => rm(temp, { recursive: true, force: true }));
	const root = join(temp, "missing-managed-root");
	const previousRoot = process.env.MAGLEV_MAINTAINER_ROOT;
	const previousWorkspace = process.env.OBA_WORKSPACE;
	process.env.MAGLEV_MAINTAINER_ROOT = root;
	process.env.OBA_WORKSPACE = join(temp, "external");
	t.after(() => {
		if (previousRoot === undefined) delete process.env.MAGLEV_MAINTAINER_ROOT; else process.env.MAGLEV_MAINTAINER_ROOT = previousRoot;
		if (previousWorkspace === undefined) delete process.env.OBA_WORKSPACE; else process.env.OBA_WORKSPACE = previousWorkspace;
	});
	const loaded = await loadExtensions([new URL("../extensions/index.ts", import.meta.url).pathname], temp);
	assert.deepEqual(loaded.errors, []);
	assert.equal(loaded.extensions.length, 1); // Explicit package only, no global/legacy loading.
	await assert.rejects(lstat(root), { code: "ENOENT" });
	const tools = loaded.extensions[0].tools;
	const checkout = tools.get("maglev_checkout").definition;
	assert.equal(checkout.namespace.name, "maglev");
	assert.deepEqual(Object.keys(checkout.parameters.properties).sort(), ["apply", "ref"]);
	assert.equal(checkout.parameters.additionalProperties, false);
	const validate = (args: unknown) => validateToolArguments(checkout, { type: "toolCall", id: "test", name: checkout.name, arguments: args });
	assert.deepEqual(validate({}), {});
	assert.deepEqual(validate({ apply: true, ref: "main" }), { apply: true, ref: "main" });
	for (const key of ["path", "destination", "workingDirectory"]) {
		assert.throws(() => validate({ [key]: "/override" }), /Validation failed/);
		await assert.rejects(checkout.execute("test", { [key]: "/override" }, undefined, undefined, { cwd: temp }), /Unsupported maglev_checkout argument/);
	}
	const contextTool = tools.get("maglev_workspace_context").definition;
	const context = await contextTool.execute("test", {}, undefined, undefined, { cwd: temp });
	assert.equal(context.details.maglevCheckout.path, join(root, "checkouts", "maglev"));
	assert.equal(context.details.artifacts.plansDir, join(root, "plans"));
	assert.equal(context.details.artifacts.generatedScriptsDir, join(root, "scripts"));
	assert.equal(context.details.artifacts.pendingContextDir, join(root, "pending-work", "context"));
	assert.equal(context.details.artifacts.targetReportsDir, undefined);
	assert.deepEqual(context.details.state.ownership[context.details.state.decisionsFile], ["maglev_pr_decisions"]);
	const prContext = await contextTool.execute("test", { pr: 7 }, undefined, undefined, { cwd: temp });
	assert.equal(prContext.details.benches.targetCheckoutPath, join(root, "checkouts", "pr-7"));
	assert.equal(prContext.details.artifacts.targetReportsDir, join(root, "benches", "pr-7", "reports"));
	const runtimeStatus = await tools.get("maglev_api_runtime_status").definition.execute("test", { implementation: "legacy" }, undefined, undefined, { cwd: temp });
	assert.equal(runtimeStatus.details.status, "not-created");
	assert.equal(runtimeStatus.details.manifestPath, context.details.runtimes.legacy.manifest);
	assert.equal(tools.size, 30);
	assert.equal(context.details.capabilities.policyProgressTool, "maglev_policy_progress");
	assert.ok(tools.has(context.details.capabilities.policyProgressTool));
	const plan = await checkout.execute("test", validate({}), undefined, undefined, { cwd: temp });
	assert.equal(plan.details.outcome, "missing");
	assert.equal(plan.details.ready, false);
	assert.equal(plan.details.path, context.details.maglevCheckout.path);
	await assert.rejects(lstat(root), { code: "ENOENT" });
	assert.deepEqual(await readdir(temp), []);
});
