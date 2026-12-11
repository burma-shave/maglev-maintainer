import assert from "node:assert/strict";
import { Storage } from "../extensions/storage.ts";
import { test } from "node:test";
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { manageRuntime, runtimeIdentity, waitForRuntime, probeReady, type RuntimeDeps } from "../extensions/api-runtime.ts";
import { executeCheckout } from "../extensions/checkout-core.ts";

async function fixture(t: { after: (fn: () => Promise<void>) => void }) {
	const root = await mkdtemp(join(tmpdir(), "mpr-runtime-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const cwd = join(root, "checkout");
	await mkdir(cwd);
	await writeFile(join(cwd, "Dockerfile"), "FROM scratch\n");
	await writeFile(join(cwd, "config.example.json"), JSON.stringify({ "gtfs-rt-feeds": [{ id: "example" }] }));
	const calls: string[][] = [];
	const deps: RuntimeDeps = { storage: new Storage(root), cwd, run: async (args) => { calls.push(args); return ""; }, probe: async () => true };
	return { root, cwd, calls, deps };
}

test("start planning is non-mutating and executes no commands", async (t) => {
	const { deps, root, calls } = await fixture(t);
	const result = await manageRuntime("start", { implementation: "maglev" }, deps);
	assert.equal(result.applied, false);
	assert.equal(result.baseUrl, "http://127.0.0.1:4000");
	assert.deepEqual(calls, []);
	assert.deepEqual(await readdir(root), ["checkout"]);
});

test("external runtime sources do not redefine managed outputs or subprocess paths", async (t) => {
	const { deps, cwd, calls, root } = await fixture(t);
	// Source is explicitly outside the selected managed root.
	const storage = new Storage(join(root, "managed", "missing"));
	deps.storage = storage;
	const params = { implementation: "maglev" as const, workingDirectory: cwd };
	const sourceBefore = await readFile(join(cwd, "config.example.json"), "utf8");
	const planned = await manageRuntime("start", params, deps);
	assert.equal(planned.sourcePath, cwd);
	assert.deepEqual(await readdir(root), ["checkout"]);
	const result = await manageRuntime("start", { ...params, apply: true }, deps);
	const identity = runtimeIdentity(params, deps);
	assert.equal(result.directory, identity.directory);
	assert.ok(result.directory.startsWith(storage.runtimeDir + "/"));
	const manifest = JSON.parse(await readFile(identity.manifestPath, "utf8"));
	const compose = JSON.parse(await readFile(identity.composePath, "utf8"));
	assert.equal(manifest.sourcePath, cwd);
	assert.equal(compose.services.maglev.build.context, cwd);
	assert.deepEqual(compose.services.maglev.volumes, [`${identity.configPath}:/app/config.json:ro`, "maglev-data:/app/data"]);
	assert.deepEqual(calls[0], ["docker", "compose", "--project-name", identity.project, "-f", identity.composePath, "up", "--build", "-d"]);
	assert.equal(await readFile(join(cwd, "config.example.json"), "utf8"), sourceBefore);
	assert.deepEqual((await readdir(cwd)).sort(), ["Dockerfile", "config.example.json"]);
	const before = await readdir(identity.directory);
	await manageRuntime("status", params, deps);
	assert.deepEqual(await readdir(identity.directory), before);
});

test("Maglev start generates isolated config and stop preserves data by default", async (t) => {
	const { deps, cwd, calls } = await fixture(t);
	const before = await readFile(join(cwd, "config.example.json"), "utf8");
	const params = { implementation: "maglev" as const, apply: true, port: 4100 };
	const result = await manageRuntime("start", params, deps);
	assert.equal(result.ready, true);
	assert.equal(result.applied, true);
	assert.match(result.project, /^mpr-[a-f0-9]{8}-maglev-/);
	const config = JSON.parse(await readFile(join(result.directory, "config.json"), "utf8"));
	assert.deepEqual(config["gtfs-rt-feeds"], []);
	assert.equal(config["data-path"], "/app/data/gtfs.db");
	assert.equal(await readFile(join(cwd, "config.example.json"), "utf8"), before);
	const compose = JSON.parse(await readFile(result.composePath, "utf8"));
	assert.deepEqual(compose.services.maglev.ports, ["127.0.0.1:4100:4000"]);
	assert.equal(compose.services.maglev.container_name, undefined);
	const planned = await manageRuntime("stop", { implementation: "maglev" }, deps);
	assert.deepEqual(planned.plan, ["down"]);
	assert.equal(calls.length, 1);
	await manageRuntime("stop", { implementation: "maglev", apply: true }, deps);
	assert.equal(calls.at(-1)?.at(-1), "down");
	await manageRuntime("stop", { implementation: "maglev", apply: true, removeVolumes: true, removeImages: true }, deps);
	assert.deepEqual(calls.at(-1)?.slice(-4), ["down", "--volumes", "--rmi", "local"]);
});

test("legacy pins source and uses internal MySQL and separate persistent volumes", async (t) => {
	const { deps, root, calls } = await fixture(t);
	const source = join(root, "source");
	async function git(args: string[]) {
		const result = await executeCheckout("git", args);
		assert.equal(result.ok, true, result.stderr);
		return result.stdout.trim();
	}
	await git(["init", "--initial-branch=main", source]);
	await git(["-C", source, "config", "user.name", "Test"]);
	await git(["-C", source, "config", "user.email", "test@example.com"]);
	await writeFile(join(source, "tracked"), "pinned");
	await git(["-C", source, "add", "."]);
	await git(["-C", source, "commit", "-m", "initial"]);
	await git(["-C", source, "tag", "v2.7.1"]);
	deps.run = async (args) => {
		calls.push(args);
		if (args[0] !== "git") return "";
		const mapped = args.slice(1).map((arg) => arg === "https://github.com/OneBusAway/onebusaway-application-modules.git" ? `file://${source}` : arg);
		const result = await git(mapped);
		if (args[1] === "clone") await git(["-C", args.at(-1)!, "config", "remote.origin.url", "https://github.com/OneBusAway/onebusaway-application-modules.git"]);
		return result;
	};
	const plan = await manageRuntime("start", { implementation: "legacy" }, deps);
	assert.equal(plan.version, "2.7.1");
	assert.match(plan.sourcePath, /oba-2\.7\.1$/);
	assert.equal(calls.length, 0);
	const result = await manageRuntime("start", { implementation: "legacy", apply: true }, deps);
	assert.equal(calls[0]?.[0], "git");
	assert.ok(calls[0]?.includes("v2.7.1"));
	assert.ok(calls[0]?.includes("core.sharedRepository=group"));
	assert.equal(await git(["-C", result.sourcePath, "config", "--local", "--get", "core.sharedRepository"]), "group");
	assert.equal(await git(["-C", result.sourcePath, "rev-parse", "HEAD"]), await git(["-C", source, "rev-parse", "v2.7.1"]));
	assert.equal(await git(["-C", result.sourcePath, "rev-parse", "--is-shallow-repository"]), "true");
	calls.length = 0;
	await manageRuntime("start", { implementation: "legacy", apply: true }, deps);
	assert.equal(calls.some((args) => args[1] === "clone"), false);
	const compose = JSON.parse(await readFile(result.composePath, "utf8"));
	assert.equal(compose.services.oba_database.ports, undefined);
	assert.equal(compose.services.oba_app.container_name, undefined);
	assert.deepEqual(compose.services.oba_app.ports, ["127.0.0.1:8080:8080"]);
	assert.ok(compose.volumes["oba-bundle"]);
});

test("legacy plans/status never create sources and creation failures precede compose/build", async (t) => {
	const { deps, root, calls } = await fixture(t);
	let creations = 0;
	deps.checkoutManager = { checkoutLegacySource: async (version, options) => {
		creations++;
		assert.equal(options?.apply, true);
		return { path: join(root, "runtimes", "source", `oba-${version}`), url: "unused", outcome: "refused", ok: false, ready: false, errors: ["injected clone failure"] };
	} };
	await manageRuntime("start", { implementation: "legacy" }, deps);
	await manageRuntime("status", { implementation: "legacy" }, deps);
	assert.equal(creations, 0);
	assert.deepEqual(await readdir(root), ["checkout"]);
	await assert.rejects(manageRuntime("start", { implementation: "legacy", apply: true }, deps), /injected clone failure/);
	assert.equal(creations, 1);
	assert.deepEqual(calls, []);
	assert.deepEqual(await readdir(join(root, "runtimes", "legacy")), []);
});

test("identity rejects ambiguous targets and isolates checkout projects", async (t) => {
	const { deps } = await fixture(t);
	assert.throws(() => runtimeIdentity({ implementation: "legacy", pr: 1 }, deps), /Legacy/);
	assert.throws(() => runtimeIdentity({ implementation: "maglev", pr: 1, workingDirectory: "/x" }, deps), /not both/);
	assert.notEqual(runtimeIdentity({ implementation: "maglev", pr: 1 }, deps).project, runtimeIdentity({ implementation: "maglev", pr: 2 }, deps).project);
	assert.notEqual(runtimeIdentity({ implementation: "legacy" }, deps).project, runtimeIdentity({ implementation: "legacy" }, { ...deps, storage: new Storage("/different-root") }).project);
	await assert.rejects(manageRuntime("start", { implementation: "maglev", port: 1.5 }, deps), /port/);
	await assert.rejects(manageRuntime("start", { implementation: "legacy", gtfsUrl: "file:///etc/passwd" }, deps), /HTTP/);
});

test("status/stop missing runtimes do not start or write; saved settings cannot drift", async (t) => {
	const { deps, calls } = await fixture(t);
	assert.equal((await manageRuntime("status", { implementation: "legacy" }, deps)).status, "not-created");
	assert.equal((await manageRuntime("stop", { implementation: "legacy", apply: true }, deps)).applied, false);
	assert.equal(calls.length, 0);
	await manageRuntime("start", { implementation: "maglev", apply: true }, deps);
	await assert.rejects(manageRuntime("start", { implementation: "maglev", port: 4999 }, deps), /configuration differs/);
	let probes = 0;
	deps.probe = async () => { probes++; return true; };
	const stopped = await manageRuntime("status", { implementation: "maglev" }, deps);
	assert.equal(stopped.ready, false);
	assert.equal(probes, 0);
	deps.run = async (args) => args.includes("--services") ? "maglev\n" : "[]";
	assert.equal((await manageRuntime("status", { implementation: "maglev" }, deps)).ready, true);
});

test("readiness waits for loaded agencies, times out and supports cancellation", async () => {
	let clock = 0;
	let probes = 0;
	const deps: RuntimeDeps = { storage: new Storage("/unused"), cwd: "/unused", now: () => clock, sleep: async (ms) => { clock += ms; }, probe: async () => ++probes > 1 };
	await waitForRuntime("http://example", 10, deps);
	assert.equal(probes, 2);
	deps.probe = async () => false;
	await assert.rejects(waitForRuntime("http://example", 1, deps), /did not load agencies/);
	await assert.rejects(waitForRuntime("http://example", 1, deps, AbortSignal.abort()), /abort/i);
	const original = globalThis.fetch;
	try {
		for (const body of [{ code: 200, data: { list: [] } }, { code: 500, data: { list: [{}] } }, { code: 200, data: { list: [{}] } }]) {
			globalThis.fetch = async () => new Response(JSON.stringify(body));
			assert.equal(await probeReady("http://example"), body.code === 200 && body.data.list.length > 0);
		}
	} finally { globalThis.fetch = original; }
});

test("failed startup is not reported ready and leaves a stoppable manifest", async (t) => {
	const { deps } = await fixture(t);
	deps.run = async () => { throw new Error("build failed"); };
	await assert.rejects(manageRuntime("start", { implementation: "maglev", apply: true }, deps), /build failed/);
	const stop = await manageRuntime("stop", { implementation: "maglev" }, deps);
	assert.deepEqual(stop.plan, ["down"]);
});
