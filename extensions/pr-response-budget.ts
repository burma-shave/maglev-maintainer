export const PR_RESPONSE_MAX_BYTES = 51_200;
export const PR_RESPONSE_MAX_LINES = 2_000;

export interface PrSelectionRequest {
	selection?: "all" | "numbers" | "needs-inference";
	prs?: readonly number[];
}

// Classify the request, not the selected result or caller's row limit.
export function isFocusedPrRequest(request: PrSelectionRequest): boolean {
	const selection = request.selection ?? (request.prs?.length ? "numbers" : "all");
	return selection === "numbers" && request.prs?.length === 1;
}

export function fitsPrResponse(text: string): boolean {
	return Buffer.byteLength(text, "utf8") <= PR_RESPONSE_MAX_BYTES
		&& text.split("\n").length <= PR_RESPONSE_MAX_LINES;
}

export const PR_RECOVERY = "A truncated prefix can be empty. The parent can enumerate compact PR numbers from maglev_workspace_context state.snapshotFile after checking freshness. Retrieve one assigned PR with prs: [N] and verify repo and snapshotFetchedAt against the original capture.";

// Presentation only: domain selection, ordering, joins and counts are unchanged.
export function budgetPrResponse<T>(
	auxiliary: Record<string, unknown>,
	recordKey: "rows" | "pullRequests",
	records: readonly T[],
	totalSelected: number,
) {
	const callerLimited = records.length < totalSelected;
	const make = (aux: Record<string, unknown>, count: number, outputLimited: boolean) => ({
		...aux,
		totalSelected,
		returned: count,
		truncated: callerLimited || outputLimited,
		truncationCauses: [callerLimited ? "caller-limit" : undefined, outputLimited ? "output-limit" : undefined].filter(Boolean),
		...(callerLimited || outputLimited ? { recovery: PR_RECOVERY } : {}),
		[recordKey]: records.slice(0, count),
	});
	let aux = auxiliary;
	let payload = make(aux, records.length, false);
	let text = JSON.stringify(payload, null, 2);
	if (fitsPrResponse(text)) return { text, payload };

	// Auxiliary data can itself exceed the budget. Label every replacement and
	// retain small source identity values even when paths/warnings/lists are huge.
	if (!fitsPrResponse(JSON.stringify(make(aux, 0, true), null, 2))) {
		aux = Object.fromEntries(Object.entries(auxiliary).map(([key, value]) => {
			const serialized = JSON.stringify(value);
			return [key, serialized !== undefined && Buffer.byteLength(serialized, "utf8") > 256
				? { omitted: true, ...(Array.isArray(value) ? { count: value.length } : {}), reason: "output-limit" }
				: value];
		}));
	}
	// The adapters supply a fixed, small set of auxiliary fields. Binary search
	// finds the longest fitting ordered prefix; never skip an oversized first row.
	let low = 0;
	let high = records.length;
	while (low < high) {
		const mid = Math.ceil((low + high) / 2);
		if (fitsPrResponse(JSON.stringify(make(aux, mid, true), null, 2))) low = mid;
		else high = mid - 1;
	}
	payload = make(aux, low, true);
	text = JSON.stringify(payload, null, 2);
	if (!fitsPrResponse(text)) throw new Error("PR response auxiliary envelope exceeds output budget");
	return { text, payload };
}
