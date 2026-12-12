import { randomUUID } from "node:crypto";
import { REPO } from "./constants.ts";
import { withDecisionFileLock, type DecisionLockOptions } from "./decision-lock.ts";
import { nativeFilesystem, type StorageFilesystem } from "./storage-filesystem.ts";
import { temporarySibling } from "./storage-layout.ts";
import { checkpointKey, checkPolicyProgress, recordPolicyProgress, resetPolicyProgress, requireTimestamp, validateKey, validateRecord, validateReset, policyTarget } from "./policy-progress.ts";
import type { PolicyCheckpoint, CheckRequest, RecordRequest, ResetRequest } from "./policy-progress.ts";

export interface ProgressDocument { version: 1; checkpoints: PolicyCheckpoint[]; }
export interface ProgressStoreOptions extends Omit<DecisionLockOptions, "fs"> {
	fs?: Pick<StorageFilesystem, "readFile" | "writeFile" | "rename" | "unlink" | "lstat" | "mkdir" | "open" | "rmdir">;
	configuredRepo?: string;
	now?: () => string;
}
export function validateProgressDocument(value: unknown, configuredRepo = REPO): asserts value is ProgressDocument {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a versioned progress document");
	const doc = value as ProgressDocument;
	if (doc.version !== 1 || !Array.isArray(doc.checkpoints)) throw new Error("Expected progress version 1 and checkpoints array");
	const keys = new Set<string>();
	for (const entry of doc.checkpoints) {
		if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error("Malformed progress checkpoint");
		validateKey(entry, configuredRepo);
		requireTimestamp(entry.evaluatedUpdatedAt, "evaluatedUpdatedAt");
		requireTimestamp(entry.completedAt, "completedAt");
		const key = checkpointKey(entry);
		if (keys.has(key)) throw new Error("Duplicate progress checkpoint key");
		keys.add(key);
	}
}
async function rawRead(file: string, fs: Pick<StorageFilesystem, "readFile">) {
	try { return await fs.readFile(file, "utf8"); }
	catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined; throw error; }
}
function parse(raw: string | undefined, file: string, configuredRepo = REPO): ProgressDocument {
	if (raw === undefined) return { version: 1, checkpoints: [] };
	try {
		const doc: unknown = JSON.parse(raw);
		validateProgressDocument(doc, configuredRepo);
		return doc;
	} catch (error) { throw new Error(`Invalid policy progress at ${file}; repair existing state before retrying: ${String(error)}`); }
}
export async function loadPolicyProgress(file: string, options: ProgressStoreOptions = {}): Promise<ProgressDocument> {
	return parse(await rawRead(file, options.fs ?? nativeFilesystem), file, options.configuredRepo);
}
export async function checkStoredPolicyProgress(file: string, input: CheckRequest, options: ProgressStoreOptions = {}) {
	policyTarget(input, options.configuredRepo);
	return checkPolicyProgress(input, (await loadPolicyProgress(file, options)).checkpoints, options.configuredRepo);
}
async function mutate<T>(file: string, change: (doc: ProgressDocument) => { result: T; changed: boolean }, options: ProgressStoreOptions) {
	const fs = options.fs ?? nativeFilesystem;
	return withDecisionFileLock(file, async () => {
		const original = await rawRead(file, fs);
		const doc = parse(original, file, options.configuredRepo);
		const { result, changed } = change(doc);
		validateProgressDocument(doc, options.configuredRepo);
		options.signal?.throwIfAborted();
		if (!changed) return result;
		const temporary = temporarySibling(file, randomUUID());
		try {
			await fs.writeFile(temporary, `${JSON.stringify(doc, null, 2)}\n`, { flag: "wx", mode: 0o666 });
			options.signal?.throwIfAborted();
			if (await rawRead(file, fs) !== original) throw new Error("Policy progress changed outside the mutation lock; reload before retrying");
			options.signal?.throwIfAborted();
			await fs.rename(temporary, file);
		} finally {
			await fs.unlink(temporary).catch(error => { if (error.code !== "ENOENT") throw error; });
		}
		return result;
	}, { ...options, fs });
}
export async function recordStoredPolicyProgress(file: string, input: RecordRequest, options: ProgressStoreOptions = {}) {
	validateRecord(input, options.configuredRepo); // refuse before provisioning even a lock
	return mutate(file, doc => {
		const { checkpoints, ...result } = recordPolicyProgress(input, doc.checkpoints, (options.now ?? (() => new Date().toISOString()))(), options.configuredRepo);
		doc.checkpoints = checkpoints;
		return { result, changed: result.status === "recorded" };
	}, options);
}
export async function resetStoredPolicyProgress(file: string, input: ResetRequest, options: ProgressStoreOptions = {}) {
	validateReset(input, options.configuredRepo);
	return mutate(file, doc => {
		const { checkpoints, removed } = resetPolicyProgress(input, doc.checkpoints, options.configuredRepo);
		doc.checkpoints = checkpoints;
		return { result: { removed }, changed: removed > 0 };
	}, options);
}
