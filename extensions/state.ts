import { STORAGE } from "./paths.ts";
import { loadDecisionsFromFile, loadSnapshotFromFile, loadSnapshotOptionalFromFile, writeDecisionsToFile } from "./state-core.ts";
import type { DecisionsFile, SnapshotFile } from "./types.ts";

export async function loadSnapshot(): Promise<SnapshotFile> {
	return loadSnapshotFromFile(STORAGE.snapshotFile, STORAGE.fs);
}

export async function loadSnapshotOptional(): Promise<{ snapshot?: SnapshotFile; warning?: string }> {
	return loadSnapshotOptionalFromFile(STORAGE.snapshotFile, STORAGE.fs);
}

export async function loadDecisions() {
	return loadDecisionsFromFile(STORAGE.decisionsFile, STORAGE.fs);
}

export async function writeDecisions(file: DecisionsFile): Promise<void> {
	await writeDecisionsToFile(STORAGE.decisionsFile, file, STORAGE.fs);
}
