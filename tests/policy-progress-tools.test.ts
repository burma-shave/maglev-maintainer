import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const base = { repo: "OneBusAway/maglev", targetType: "issue", number: 123, policy: { policy_id: "cache-policy-triage", applicability: ["issue", "pr"] } };
const A = "2026-12-12T12:00:00Z";
test("registered progress adapter validates contracts, attestations and reset scope; check is read-only", async t => {
	const install = process.env.PI_MANAGED_INSTALL_ROOT;
	if (!install) { t.skip("Pi managed installation unavailable; validate isolated loading separately"); return; }
	const version = (await readFile(join(install, "current-version"), "utf8")).trim();
	const modules = join(install, "releases", version, "node_modules/@earendil-works");
	const { loadExtensions } = await import(pathToFileURL(join(modules, "pi-coding-agent/dist/core/extensions/loader.js")).href);
	const { validateToolArguments } = await import(pathToFileURL(join(modules, "pi-ai/dist/utils/validation.js")).href);
	const root = await mkdtemp(join(tmpdir(), "policy-adapter-")); t.after(() => rm(root, { recursive: true, force: true }));
	const old = process.env.MAGLEV_MAINTAINER_ROOT; process.env.MAGLEV_MAINTAINER_ROOT = join(root, "missing");
	t.after(() => { if (old === undefined) delete process.env.MAGLEV_MAINTAINER_ROOT; else process.env.MAGLEV_MAINTAINER_ROOT = old; });
	const loaded = await loadExtensions([new URL("../extensions/index.ts", import.meta.url).pathname], root);
	assert.deepEqual(loaded.errors, []);
	const tools = loaded.extensions[0].tools;
	const tool = tools.get("maglev_policy_progress").definition;
	assert.equal(tool.namespace.name, "maglev");
	assert.deepEqual(tool.parameters.anyOf.map(s => s.properties.operation.const), ["check", "record", "reset"]);
	assert.ok(tool.parameters.anyOf[2].required.includes("policy_id"));
	assert.ok(tool.parameters.anyOf[1].required.includes("requiredRecordsSaved"));
	// Match Pi's order: raw argument preparation, coercing schema validation, execution.
	const call = async (args: unknown) => {
		const prepared = tool.prepareArguments ? tool.prepareArguments(args) : args;
		const params = validateToolArguments(tool, { type: "toolCall", id: "test", name: tool.name, arguments: prepared });
		return (await tool.execute("test", params, undefined, undefined, { cwd: root })).details;
	};
	const context = (await tools.get("maglev_workspace_context").definition.execute("test", {}, undefined, undefined, { cwd: root })).details;
	assert.equal(context.capabilities.policyProgressTool, "maglev_policy_progress");
	assert.deepEqual(context.state.ownership[context.state.policyProgressFile], ["maglev_policy_progress"]);
	assert.equal((await call({ operation: "check", ...base, updatedAt: A })).data.reason, "no-checkpoint");
	await assert.rejects(call({ operation: "check", ...base, policy: { name: "fallback" } }), /policy_id/);
	const record = { operation: "record", ...base, evaluatedUpdatedAt: A, completed: true, accepted: true, requiredRecordsSaved: true };
	for (const request of [{ operation: "check", ...base, updatedAt: A }, record]) {
		await assert.rejects(call({ ...request, policy: { ...base.policy, applicability: "issue" } }), /applicability/);
		await assert.rejects(call({ ...request, policy: { ...base.policy, policy_id: 123 } }), /policy_id/);
	}
	for (const field of ["completed", "accepted", "requiredRecordsSaved"]) {
		for (const value of [false, 1, "true"]) await assert.rejects(call({ ...record, [field]: value }), new RegExp(field));
	}
	await assert.rejects(call({ operation: "reset", repo: base.repo }), /policy_id/);
	assert.deepEqual(await readdir(root), [], "loading, discovery, checks and rejected mutations do not provision");
	const saved = await call(record);
	assert.equal(saved.policyProgressFile, context.state.policyProgressFile);
	assert.equal(saved.data.status, "recorded");
	assert.equal(saved.data.checkpoint.evaluatedUpdatedAt, A);
	// Null must not be coerced to an omitted target and broaden a scoped reset.
	await assert.rejects(call({ operation: "reset", repo: base.repo, policy_id: base.policy.policy_id, target: null }), /target/);
	await assert.rejects(call({ operation: "reset", repo: base.repo, policy_id: 123 }), /policy_id/);
	assert.equal((await call({ operation: "check", ...base, updatedAt: A })).data.status, "skip");
	assert.equal((await call({ operation: "reset", repo: base.repo, policy_id: base.policy.policy_id, target: { targetType: "issue", number: 123 } })).data.removed, 1);
	assert.deepEqual(await readdir(join(context.maintainerRoot, "state")), ["policy-progress.json"]);
	const source = await readFile(new URL("../extensions/policy-progress-tools.ts", import.meta.url), "utf8");
	assert.doesNotMatch(source, /runJson|runText|sendUserMessage|createProposal|saveDecision/);
	assert.match(tool.description, /no GitHub reads, policy execution or publication/);
});
