import assert from "node:assert/strict";
import test from "node:test";
import { budgetPrResponse, fitsPrResponse, isFocusedPrRequest } from "../extensions/pr-response-budget.ts";

test("only one supplied number with effective numbers selection is focused", () => {
	for (const selection of [undefined, "all", "numbers", "needs-inference"] as const) {
		for (const prs of [undefined, [], [1], [1, 1], [1, 2]]) {
			assert.equal(isFocusedPrRequest({ selection, prs }), (selection === undefined || selection === "numbers") && prs?.length === 1);
		}
	}
});

test("budgets count exact UTF-8 bytes and lines inclusively", () => {
	assert.ok(fitsPrResponse("é".repeat(25_600)));
	assert.ok(!fitsPrResponse("é".repeat(25_600) + "a"));
	assert.ok(fitsPrResponse("\n".repeat(1_999)));
	assert.ok(!fitsPrResponse("\n".repeat(2_000)));
});

test("final envelopes fit and preserve the longest complete prefix including recovery", () => {
	for (const records of [Array.from({ length: 10 }, (_, id) => ({ id, body: "é".repeat(4_000) })), Array.from({ length: 900 }, (_, id) => ({ id }))]) {
		const result = budgetPrResponse({ repo: "fixture", snapshotFetchedAt: "source" }, "rows", records, records.length);
		assert.ok(fitsPrResponse(result.text));
		assert.deepEqual(JSON.parse(result.text), result.payload);
		const rows = result.payload.rows as typeof records;
		assert.deepEqual(rows, records.slice(0, rows.length));
		assert.ok(rows.length > 0 && rows.length < records.length);
		assert.deepEqual(result.payload.truncationCauses, ["output-limit"]);
		const next = { ...result.payload, returned: rows.length + 1, rows: records.slice(0, rows.length + 1) };
		assert.ok(!fitsPrResponse(JSON.stringify(next, null, 2)));
	}
});

test("oversized first record is not skipped and caller/output causes coexist", () => {
	const result = budgetPrResponse({}, "rows", [{ body: "x".repeat(60_000) }, { body: "small" }], 20);
	assert.equal(result.payload.returned, 0);
	assert.equal(result.payload.totalSelected, 20);
	assert.deepEqual(result.payload.truncationCauses, ["caller-limit", "output-limit"]);
	assert.ok(fitsPrResponse(result.text));
});

test("oversized auxiliary lists and warnings become labeled incomplete markers", () => {
	const result = budgetPrResponse({ repo: "fixture", snapshotFetchedAt: "source", missing: Array.from({ length: 20_000 }, (_, i) => i), snapshotWarning: "é".repeat(60_000) }, "pullRequests", [], 0);
	assert.ok(fitsPrResponse(result.text));
	assert.equal(result.payload.repo, "fixture");
	assert.equal(result.payload.snapshotFetchedAt, "source");
	assert.deepEqual(result.payload.missing, { omitted: true, count: 20_000, reason: "output-limit" });
	assert.deepEqual(result.payload.snapshotWarning, { omitted: true, reason: "output-limit" });
	assert.equal(result.payload.truncated, true);
	assert.deepEqual(JSON.parse(result.text), result.payload);
});

test("fitting results and caller-only limits report accurate coverage", () => {
	const full = budgetPrResponse({}, "rows", [1, 2], 2);
	assert.equal(full.payload.truncated, false);
	assert.ok(!full.text.includes("recovery"));
	const limited = budgetPrResponse({}, "rows", [1], 20);
	assert.deepEqual(limited.payload.truncationCauses, ["caller-limit"]);
	assert.equal(limited.payload.totalSelected, 20);
	assert.ok(limited.payload.recovery);
});
