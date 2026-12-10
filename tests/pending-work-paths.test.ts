import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildWorkspaceContext } from "../extensions/workspace-context.ts";
import { parsePendingWork } from "../extensions/pending-work-schema.ts";
import { loadPendingWork } from "../extensions/pending-work-store.ts";

test("format examples pass production validation without fingerprints", async () => {
	const text = await readFile(new URL("../docs/pending-work.md", import.meta.url), "utf8");
	const examples = [...text.matchAll(/```json\n([\s\S]*?)\n```/g)];
	assert.ok(examples.length);
	for (const [, example] of examples) {
		const doc = parsePendingWork(example);
		assert.equal(doc.proposals[0].revision, undefined);
	}
});

test("configured paths expose durable state/context without startup writes; Bench removal leaves evidence", async t => {
	const root = await mkdtemp(join(tmpdir(), "pending-paths-")); t.after(() => rm(root, { recursive: true, force: true }));
	const configured = join(root, "configured");
	const moduleUrl = new URL("../extensions/paths.ts", import.meta.url).href;
	const code = `import {PENDING_WORK_FILE,PENDING_CONTEXT_DIR} from ${JSON.stringify(moduleUrl)}; console.log(JSON.stringify({PENDING_WORK_FILE,PENDING_CONTEXT_DIR}));`;
	const { stdout } = await promisify(execFile)(process.execPath, ["--input-type=module", "-e", code], { env: { ...process.env, MAGLEV_MAINTAINER_ROOT: configured } });
	const paths = JSON.parse(stdout);
	assert.equal(paths.PENDING_WORK_FILE, join(configured, "state", "pending-work.json"));
	assert.equal(paths.PENDING_CONTEXT_DIR, join(configured, "pending-work", "context"));
	const context = buildWorkspaceContext({ pr: 7 }, { maintainerRoot: configured, stateDir: join(configured, "state"), snapshotFile: "unused", decisionsFile: "unused", benchStateDir: join(configured, "benches"), checkoutDir: join(configured, "checkouts"), companionReposDir: join(configured, "companion-repos") });
	assert.equal(context.state.pendingWorkFile, paths.PENDING_WORK_FILE);
	assert.equal(context.artifacts.pendingContextDir, paths.PENDING_CONTEXT_DIR);
	assert.equal(context.capabilities.pendingWorkUpdateTool, "maglev_pending_work_update");
	await assert.rejects(access(configured), { code: "ENOENT" });
	const docs = await readFile(new URL("../docs/pending-work.md", import.meta.url), "utf8");
	const doc = parsePendingWork([...docs.matchAll(/```json\n([\s\S]*?)\n```/g)][0][1]);
	const evidence = join(paths.PENDING_CONTEXT_DIR, "child", "evidence.md");
	doc.proposals[0].context.push(evidence);
	await mkdir(join(paths.PENDING_CONTEXT_DIR, "child"), { recursive: true });
	await writeFile(evidence, "Useful child evidence");
	await mkdir(join(configured, "state"), { recursive: true });
	await writeFile(paths.PENDING_WORK_FILE, JSON.stringify(doc));
	for (const path of [context.benches.targetBenchStateDir!, context.benches.targetCheckoutPath!]) {
		await mkdir(path, { recursive: true }); await writeFile(join(path, "scratch"), "Bench-only scratch");
		await rm(path, { recursive: true }); // isolated simulated Bench cleanup only
	}
	assert.deepEqual(await loadPendingWork(paths.PENDING_WORK_FILE), doc);
	assert.equal(await readFile(evidence, "utf8"), "Useful child evidence");
});
