import assert from "node:assert/strict";
import test from "node:test";
import { fork } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadPolicyProgress } from "../extensions/policy-progress-store.ts";
const A = "2026-12-12T12:00:00Z", B = "2026-12-12T13:00:00Z";
const input = { repo: "OneBusAway/maglev", targetType: "issue", number: 123, policy: { policy_id: "cache-policy-triage", applicability: ["issue"] }, evaluatedUpdatedAt: A, completed: true, accepted: true, requiredRecordsSaved: true };
function child(t: test.TestContext, root: string, file: string, request: typeof input) {
	const worker = fork(new URL("../testdata/policy-progress-process.ts", import.meta.url), [file, JSON.stringify(request)], { env: { ...process.env, MAGLEV_MAINTAINER_ROOT: root }, stdio: ["ignore", "pipe", "pipe", "ipc"] });
	t.after(() => { if (worker.exitCode === null) worker.kill("SIGKILL"); });
	const events: any[] = []; const waiters: (() => void)[] = [];
	let exited = false, stderr = "";
	worker.stderr?.on("data", data => { stderr += data; });
	worker.on("message", event => { events.push(event); for (const fn of waiters.splice(0)) fn(); });
	worker.on("exit", () => { exited = true; for (const fn of waiters.splice(0)) fn(); });
	async function wait(name: string): Promise<any> {
		for (;;) {
			const error = events.find(e => e.event === "error"); assert.equal(error, undefined, error?.message);
			const event = events.find(e => e.event === name); if (event) return event;
			assert.equal(exited, false, `worker exited: ${stderr}`);
			await new Promise<void>(resolve => waiters.push(resolve));
		}
	}
	return { worker, wait };
}
for (const scenario of ["different-key", "late-older", "identical-retry"]) {
	test(`cross-process ${scenario} preserves progress under real contention`, { timeout: 10_000 }, async t => {
		const root = await mkdtemp(join(tmpdir(), "policy-concurrent-"));
		t.after(() => rm(root, { recursive: true, force: true }));
		const file = join(root, "state", "progress.json");
		const firstInput = { ...input, evaluatedUpdatedAt: scenario === "late-older" ? B : A };
		const secondInput = { ...input, number: scenario === "different-key" ? 124 : 123 };
		const first = child(t, root, file, firstInput);
		await first.wait("loaded");
		const second = child(t, root, file, secondInput);
		await second.wait("contended");
		first.worker.send("release");
		const one = (await first.wait("done")).result;
		await second.wait("loaded"); second.worker.send("release");
		const two = (await second.wait("done")).result;
		const doc = await loadPolicyProgress(file);
		assert.equal(doc.checkpoints.length, scenario === "different-key" ? 2 : 1);
		assert.equal(two.status, scenario === "different-key" ? "recorded" : scenario === "late-older" ? "ignored-older" : "unchanged");
		if (scenario !== "different-key") assert.deepEqual(two.checkpoint, one.checkpoint);
		if (scenario === "late-older") assert.equal(doc.checkpoints[0].evaluatedUpdatedAt, B);
	});
}
