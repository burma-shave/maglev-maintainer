import { randomUUID } from "node:crypto";
import { nativeFilesystem, type StorageFilesystem } from "./storage-filesystem.ts";
import { temporarySibling } from "./storage-layout.ts";
import { withDecisionFileLock } from "./decision-lock.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";
import { contentRevision, documentFingerprint, emptyPendingWork, parsePendingWork, validatePendingWork } from "./pending-work-schema.ts";
import type { PendingNote, PendingProposal, PendingRevision, PendingWorkDocument } from "./pending-work-schema.ts";

export interface PendingStoreOptions extends Omit<DecisionLockOptions, "fs"> {
	fs?: Pick<StorageFilesystem, "readFile" | "writeFile" | "rename" | "unlink" | "lstat" | "mkdir" | "open" | "rmdir">;
}
async function rawRead(file: string, fs: Pick<StorageFilesystem, "readFile">): Promise<string | undefined> {
	try { return await fs.readFile(file, "utf8"); }
	catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined; throw error; }
}
export async function loadPendingWork(file: string, fs: Pick<StorageFilesystem, "readFile"> = nativeFilesystem): Promise<PendingWorkDocument> {
	const raw = await rawRead(file, fs);
	return raw === undefined ? emptyPendingWork() : parsePendingWork(raw);
}
/** Local overwrite token over all proposal fields, NOT evidence of publication. */
export function localEditToken(proposal: PendingProposal): string { return documentFingerprint(proposal); }

/** The callback runs under the lock; never perform remote writes here. */
export async function mutatePendingWork<T>(file: string, change: (doc: PendingWorkDocument) => T | Promise<T>, options: PendingStoreOptions = {}): Promise<T> {
	const fs = options.fs ?? nativeFilesystem;
	const { writeFile, rename, unlink } = fs;
	return withDecisionFileLock(file, async () => {
		const original = await rawRead(file, fs);
		const doc = original === undefined ? emptyPendingWork() : parsePendingWork(original);
		const result = await change(doc);
		validatePendingWork(doc);
		options.signal?.throwIfAborted();
		const temporary = temporarySibling(file, randomUUID());
		try {
			await writeFile(temporary, `${JSON.stringify(doc, null, 2)}\n`, { flag: "wx", mode: 0o600 });
			options.signal?.throwIfAborted();
			// Manual editors do not honor our lock. Detect changes up to this check;
			// no filesystem compare-and-swap can exclude an editor racing the rename.
			if (await rawRead(file, fs) !== original) throw new Error("Stale pending-work file: changed outside the mutation lock; reload before editing");
			await rename(temporary, file);
		} finally {
			await unlink(temporary).catch(error => { if (error.code !== "ENOENT") throw error; });
		}
		return result;
	}, options);
}
export async function createPendingProposal(file: string, input: PendingRevision, options: PendingStoreOptions = {}) {
	return mutatePendingWork(file, doc => {
		const proposal: PendingProposal = { ...structuredClone(input), id: `proposal-${randomUUID()}`, history: [] };
		doc.proposals.push(proposal);
		return { proposal, editToken: localEditToken(proposal) };
	}, options);
}
export interface PendingUpdate {
	changes?: Partial<Omit<PendingRevision, "notes" | "revision">>;
	note: PendingNote;
}
/** Explicit agent/user judgment; no outcome, fingerprint, or remote action auto-completes work. */
export async function updatePendingProposal(file: string, id: string, expectedToken: string, update: PendingUpdate, options: PendingStoreOptions = {}) {
	const current = (await loadPendingWork(file, options.fs)).proposals.find(p => p.id === id);
	if (!current) throw new Error(`Unknown pending proposal ${id}`);
	if (!update.note) throw new Error("A brief dated explanation is required");
	const { id: _, history, ...earlier } = current;
	const next = { ...earlier, ...structuredClone(update.changes ?? {}), notes: [...earlier.notes, structuredClone(update.note)] };
	if (earlier.revision !== undefined) next.revision = contentRevision(next);
	return replacePendingProposal(file, id, expectedToken, next, options);
}

export async function replacePendingProposal(file: string, id: string, expectedToken: string, input: PendingRevision, options: PendingStoreOptions = {}) {
	return mutatePendingWork(file, doc => {
		const index = doc.proposals.findIndex(p => p.id === id);
		if (index < 0) throw new Error(`Unknown pending proposal ${id}`);
		const current = doc.proposals[index];
		if (!expectedToken || expectedToken !== localEditToken(current)) throw new Error(`Stale local edit for ${id}; reload the proposal`);
		const { id: _, history, ...earlier } = current;
		const proposal: PendingProposal = { ...structuredClone(input), id, history: [...history, earlier] };
		doc.proposals[index] = proposal;
		return { proposal, editToken: localEditToken(proposal) };
	}, options);
}
