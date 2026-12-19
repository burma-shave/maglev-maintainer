import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { makeDecision, makeDecisionsFile, makeSnapshotFile, makeSnapshotPr } from "../testdata/fixtures.ts";
import { fitsPrResponse } from "../extensions/pr-response-budget.ts";

test("isolated Pi discovers triage and recovers bounded bulk through focused tools offline", async (t) => {
	const install = process.env.PI_MANAGED_INSTALL_ROOT;
	if (!install) { t.skip("Pi installation unavailable; isolated extension validation required separately"); return; }
	const version = (await readFile(join(install, "current-version"), "utf8")).trim();
	const core = join(install, "releases", version, "node_modules", "@earendil-works/pi-coding-agent/dist/core");
	const { loadExtensions } = await import(pathToFileURL(join(core, "extensions/loader.js")).href);
	const { loadSkills } = await import(pathToFileURL(join(core, "skills.js")).href);
	const temp = await mkdtemp(join(tmpdir(), "pr-data-pi-"));
	t.after(() => rm(temp, { recursive: true, force: true }));
	const root = join(temp, "root");
	await mkdir(join(root, "state"), { recursive: true });
	const bin = join(temp, "bin");
	await mkdir(bin);
	const ghLog = join(temp, "gh-calls");
	await writeFile(join(bin, "gh"), `#!/bin/sh\nprintf 'unexpected GitHub call\\n' >> '${ghLog}'\nexit 99\n`, { mode: 0o777 });
	const oldRoot = process.env.MAGLEV_MAINTAINER_ROOT;
	const oldPath = process.env.PATH;
	process.env.MAGLEV_MAINTAINER_ROOT = root;
	process.env.PATH = `${bin}:${oldPath ?? ""}`;
	t.after(() => {
		if (oldRoot === undefined) delete process.env.MAGLEV_MAINTAINER_ROOT; else process.env.MAGLEV_MAINTAINER_ROOT = oldRoot;
		if (oldPath === undefined) delete process.env.PATH; else process.env.PATH = oldPath;
	});
	const body = "OFFLINE_DISCUSSION".repeat(5_000);
	const snapshot = { ...makeSnapshotFile(Array.from({ length: 74 }, (_, index) => makeSnapshotPr({
		number: index + 1,
		comments: [{ author: "fixture", createdAt: "2026-01-01T00:00:00Z", body }],
	}))), fetchedAt: new Date().toISOString() };
	const snapshotFile = join(root, "state", "github-snapshot.json");
	await writeFile(snapshotFile, JSON.stringify(snapshot));
	const triaged = makeDecision(1, { basis: { snapshotFetchedAt: snapshot.fetchedAt, meaningfulUpdatedAt: snapshot.pullRequests[0].meaningfulUpdatedAt } });
	await writeFile(join(root, "state", "decisions.json"), JSON.stringify(makeDecisionsFile([triaged])));
	const skills = loadSkills({ cwd: temp, agentDir: join(temp, "agent"), skillPaths: [new URL("../skills", import.meta.url).pathname], includeDefaults: false });
	assert.deepEqual(skills.diagnostics, []);
	assert.ok(!skills.skills.some((entry: { name: string }) => entry.name === "maglev-pr-data"));
	const skill = skills.skills.find((entry: { name: string }) => entry.name === "maglev-pr-triage");
	assert.ok(skill);
	const skillText = await readFile(skill.filePath, "utf8");
	const loaded = await loadExtensions([new URL("../extensions/index.ts", import.meta.url).pathname], temp);
	assert.deepEqual(loaded.errors, []);
	assert.equal(loaded.extensions.length, 1);
	const tools = loaded.extensions[0].tools;
	const call = (name: string, params = {}) => tools.get(name).definition.execute("test", params, undefined, undefined, { cwd: temp });
	const context = await call("maglev_workspace_context");
	assert.equal(context.details.state.snapshotFile, snapshotFile);
	const freshness = await call("maglev_pr_snapshot_staleness");
	assert.equal(freshness.details.shouldRefresh, false);
	// Execute the documented command, including PR 1 despite its saved decision.
	const example = skillText.match(/```bash\n([\s\S]*?)\n```/)![1];
	const output = execFileSync("bash", ["-c", example], {
		env: { ...process.env, snapshot_file: context.details.state.snapshotFile }, encoding: "utf8",
	});
	assert.deepEqual(JSON.parse(output), {
		repo: snapshot.repo, fetchedAt: snapshot.fetchedAt, numbers: snapshot.pullRequests.map((pr) => pr.number),
	});
	for (const name of ["maglev_pr_state_query", "maglev_pr_load_metadata"]) {
		const { description, promptSnippet, promptGuidelines } = tools.get(name).definition;
		assert.doesNotMatch([description, promptSnippet, ...promptGuidelines].join(" "), /maglev-pr-data|SKILL\.md/);
		for (const params of [{}, { selection: "all" }, { selection: "needs-inference" }, { prs: [1, 2] }, { selection: "all", limit: 1 }]) {
			if (name === "maglev_pr_load_metadata" && "limit" in params) continue;
			const result = await call(name, params);
			const text = result.content[0].text;
			const payload = JSON.parse(text);
			assert.ok(fitsPrResponse(text));
			assert.deepEqual(payload, JSON.parse(JSON.stringify(result.details)));
			assert.equal(payload.returned, 0);
			assert.ok(payload.totalSelected > 0);
			assert.equal(payload.truncated, true);
			assert.match(payload.recovery, /empty.*compact PR numbers.*state\.snapshotFile.*freshness.*prs: \[N\].*repo and snapshotFetchedAt/);
			assert.ok(promptGuidelines.includes(payload.recovery));
			assert.ok(!JSON.stringify(result).includes("OFFLINE_DISCUSSION"));
		}
		const focused = await call(name, { prs: [1] });
		assert.ok(focused.content[0].text.includes(body));
		assert.ok(!fitsPrResponse(focused.content[0].text));
		const records = focused.details.rows ?? focused.details.pullRequests;
		assert.equal(records.length, 1);
		assert.equal(focused.details.snapshotFetchedAt, snapshot.fetchedAt);
	}
	await assert.rejects(readFile(ghLog), { code: "ENOENT" });
	assert.equal(await readFile(snapshotFile, "utf8"), JSON.stringify(snapshot));
});
