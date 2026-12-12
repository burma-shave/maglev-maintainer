import assert from "node:assert/strict";
import test from "node:test";
import { buildStateQuery } from "../extensions/state-query.ts";
import { loadPrMetadata } from "../extensions/triage.ts";
import { makeDecisionsFile } from "../testdata/fixtures.ts";
import { loadMetadataToolResult, stateQueryToolResult } from "../extensions/triage-tool-results.ts";
import type { PrSelectionRequest } from "../extensions/pr-response-budget.ts";
import { fitsPrResponse } from "../extensions/pr-response-budget.ts";
import { makeSnapshotFile, makeSnapshotPr, makeDecision } from "../testdata/fixtures.ts";

const source = { snapshotFile: "/fixture/snapshot.json", decisionsFile: "/fixture/decisions.json", snapshotWarning: "fixture warning" };
const big = makeSnapshotPr({ number: 1, comments: [{ author: "a", createdAt: "2026-01-01T00:00:00Z", body: "PRIVATE_BIG_BODY".repeat(5_000) }] });
const small = makeSnapshotPr({ number: 2 });
const deps = (prs = [big, small]) => ({
	loadSnapshot: async () => makeSnapshotFile(prs),
	loadDecisions: async () => ({ file: makeDecisionsFile([]), importedFromOld: false }),
});

test("metadata counts matches rather than requested missing numbers and preserves provenance", async () => {
	const request = { prs: [1, 2, 999] };
	const original = await loadPrMetadata(request, deps());
	const result = loadMetadataToolResult(original, source.snapshotFile, request);
	const payload = JSON.parse(text(result));
	assert.equal(payload.totalSelected, 2);
	assert.equal(payload.returned, 0);
	assert.deepEqual(payload.missing, [999]);
	assert.equal(payload.repo, original.repo);
	assert.equal(payload.snapshotFetchedAt, original.snapshotFetchedAt);
	assert.equal(payload.snapshotFile, source.snapshotFile);
	assert.deepEqual(payload, JSON.parse(JSON.stringify(result.details)));
	assert.ok(fitsPrResponse(text(result)));
	assert.ok(!JSON.stringify(result).includes("PRIVATE_BIG_BODY"));
});

test("metadata explicit and implied single-number requests retain full facts", async () => {
	for (const selection of [undefined, "numbers"] as const) {
		const request = { selection, prs: [1] };
		const original = await loadPrMetadata(request, deps());
		const result = loadMetadataToolResult(original, source.snapshotFile, request);
		assert.deepEqual(result.details, { snapshotFile: source.snapshotFile, ...original });
		assert.ok(text(result).includes("PRIVATE_BIG_BODY"));
		assert.ok(!fitsPrResponse(text(result)));
	}
});
test("both adapters bound all broad selection forms, including a single oversized match", async () => {
	for (const request of [{}, { selection: "all" }, { selection: "all", prs: [1] }, { selection: "needs-inference" }, { selection: "needs-inference", prs: [1] }, { prs: [1, 2] }, { selection: "numbers", prs: [1, 2] }] satisfies PrSelectionRequest[]) {
		for (const prs of [[big], [big, small], []]) {
			const metadata = loadMetadataToolResult(await loadPrMetadata(request, deps(prs)), source.snapshotFile, request);
			const joined = stateQueryToolResult(state(request, prs), request, source);
			for (const result of [metadata, joined]) {
				const payload = JSON.parse(text(result));
				assert.ok(fitsPrResponse(text(result)));
				assert.deepEqual(payload, JSON.parse(JSON.stringify(result.details)));
				assert.ok(!JSON.stringify(result).includes("PRIVATE_BIG_BODY"));
				if (prs.length) {
					assert.equal(payload.returned, 0);
					assert.equal(payload.truncated, true);
					assert.ok(payload.totalSelected > 0);
					assert.ok(payload.recovery);
				} else if (payload.totalSelected === 0) {
					assert.equal(payload.returned, 0);
					assert.equal(payload.truncated, false);
				}
			}
		}
	}
});

test("both adapters keep fitting bulk order and unrestricted focused output", async () => {
	const prs = [makeSnapshotPr({ number: 8 }), small];
	const request = { prs: [2, 8] };
	const metadata = JSON.parse(text(loadMetadataToolResult(await loadPrMetadata(request, deps(prs)), source.snapshotFile, request)));
	assert.deepEqual(metadata.pullRequests.map((pr: {number: number}) => pr.number), [8, 2]);
	const joined = JSON.parse(text(stateQueryToolResult(state(request, prs), request, source)));
	assert.deepEqual(joined.rows.map((row: {pr: number}) => row.pr), [2, 8]);
	for (const payload of [metadata, joined]) {
		assert.equal(payload.truncated, false);
		assert.equal(payload.totalSelected, 2);
		assert.equal(payload.returned, 2);
		assert.ok(!payload.recovery);
	}
	for (const selection of [undefined, "numbers"] as const) {
		const focused = { selection, prs: [1] };
		const result = stateQueryToolResult(state(focused), focused, { ...source, snapshotWarning: undefined });
		assert.ok(!fitsPrResponse(text(result)));
		assert.ok(text(result).includes("PRIVATE_BIG_BODY"));
		assert.equal(result.details.rows.length, 1);
	}
});

function state(request = {}, prs = [big, small]) {
	return buildStateQuery({ snapshot: makeSnapshotFile(prs), decisions: [makeDecision(1)], benches: [], ...request });
}
function text(result: { content: { text: string }[] }) { return result.content.map((block) => block.text).join("\n"); }

test("state bulk keeps pre-limit counts, missing PRs and warnings inside valid JSON", () => {
	const request = { prs: [1, 2, 999], limit: 1 };
	const result = stateQueryToolResult(state(request), request, source);
	const payload = JSON.parse(text(result));
	assert.deepEqual(payload, JSON.parse(JSON.stringify(result.details)));
	assert.equal(payload.totalSelected, 3);
	assert.equal(payload.returned, 0);
	assert.deepEqual(payload.missingFromSnapshot, [999]);
	assert.deepEqual(payload.truncationCauses, ["caller-limit", "output-limit"]);
	assert.equal(payload.snapshotWarning, source.snapshotWarning);
	assert.ok(fitsPrResponse(text(result)));
	assert.ok(!JSON.stringify(result).includes("PRIVATE_BIG_BODY"));
});

test("state caller-only limit and focused applicability are unchanged", () => {
	const limited = JSON.parse(text(stateQueryToolResult(state({ limit: 1 }, [small, makeSnapshotPr({ number: 3 })]), { }, source)));
	assert.equal(limited.totalSelected, 2);
	assert.equal(limited.returned, 1);
	assert.deepEqual(limited.truncationCauses, ["caller-limit"]);
	const request = { prs: [1] };
	const original = state(request);
	const result = stateQueryToolResult(original, request, source);
	assert.deepEqual(result.details.rows, original.rows);
	assert.deepEqual(result.details.rows[0].applicability, original.rows[0].applicability);
	assert.ok(text(result).includes("PRIVATE_BIG_BODY"));
	assert.ok(text(result).endsWith(`Snapshot freshness unavailable for PR Benches: ${source.snapshotWarning}`));
});
