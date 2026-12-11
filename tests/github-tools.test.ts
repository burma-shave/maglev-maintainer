import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { makeGhPr } from "../testdata/fixtures.ts";

test("registered metadata refresh persists a snapshot through the real atomic writer", async (t) => {
	const install = process.env.PI_MANAGED_INSTALL_ROOT;
	if (!install) { t.skip("Pi installation unavailable; isolated extension validation required separately"); return; }
	const version = (await readFile(join(install, "current-version"), "utf8")).trim();
	const loader = join(install, "releases", version, "node_modules", "@earendil-works/pi-coding-agent/dist/core/extensions/loader.js");
	const { loadExtensions } = await import(pathToFileURL(loader).href);
	const temp = await mkdtemp(join(tmpdir(), "metadata-refresh-tool-"));
	t.after(() => rm(temp, { recursive: true, force: true }));
	const root = join(temp, "state-root");
	const bin = join(temp, "bin");
	await mkdir(bin);
	const pr = makeGhPr({ number: 7 });
	// No live GitHub calls and no writes to real maintainer state.
	await writeFile(join(bin, "gh"), `#!/bin/sh\ncase "$1 $2" in\n'pr list') printf '%s\\n' '[{"number":7,"headRefName":"feature"}]' ;;\n'pr view') printf '%s\\n' '${JSON.stringify(pr).replaceAll("'", "'\\''")}' ;;\n*) exit 1 ;;\nesac\n`, { mode: 0o755 });
	const previousRoot = process.env.MAGLEV_MAINTAINER_ROOT;
	const previousPath = process.env.PATH;
	process.env.MAGLEV_MAINTAINER_ROOT = root;
	process.env.PATH = `${bin}:${previousPath ?? ""}`;
	t.after(() => {
		if (previousRoot === undefined) delete process.env.MAGLEV_MAINTAINER_ROOT; else process.env.MAGLEV_MAINTAINER_ROOT = previousRoot;
		if (previousPath === undefined) delete process.env.PATH; else process.env.PATH = previousPath;
	});
	const loaded = await loadExtensions([new URL("../extensions/index.ts", import.meta.url).pathname], temp);
	assert.deepEqual(loaded.errors, []);
	const tool = loaded.extensions[0].tools.get("maglev_pr_refresh_metadata").definition;
	const result = await tool.execute("test", {}, undefined, undefined, { cwd: temp });
	const snapshotPath = join(root, "state", "github-snapshot.json");
	const snapshot = JSON.parse(await readFile(snapshotPath, "utf8"));
	assert.equal(snapshot.repo, "OneBusAway/maglev");
	assert.deepEqual(snapshot.pullRequests.map((item: { number: number }) => item.number), [7]);
	assert.equal(snapshot.pullRequests[0].headOid, pr.headRefOid);
	assert.equal(result.details.snapshotFile, snapshotPath);
	assert.equal(result.details.count, 1);
});
