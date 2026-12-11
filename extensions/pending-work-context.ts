import { randomUUID } from "node:crypto";
import { basename } from "node:path";
import type { Storage } from "./storage.ts";
import { withDecisionFileLock } from "./decision-lock.ts";
import type { DecisionLockOptions } from "./decision-lock.ts";
import { loadPendingWork } from "./pending-work-store.ts";
import type { PendingWorkDocument } from "./pending-work-schema.ts";

function references(doc: PendingWorkDocument, directory: string) {
	const mentions = (record: unknown) => {
		let value = JSON.stringify(record); try { value = decodeURI(value); } catch { /* retain literal */ }
		// Conservative: include relative links, notes and retained content, not just
		// current absolute context paths. False positives keep evidence safe.
		return value.includes(directory) || value.includes(basename(directory));
	};
	return [
		...doc.proposals.filter(mentions).map(p => `proposal:${p.id}`),
		...doc.activities.filter(mentions).map(a => `activity:${a.id}`),
	];
}
async function safeDirectory(storage: Storage, path: string, missingAllowed = false) {
	try { const info = await storage.fs.lstat(path); if (!info.isDirectory() || info.isSymbolicLink()) throw new Error(`Expected real context directory, not a link: ${path}`); }
	catch (error) { if (!missingAllowed || (error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}
export async function createPendingContext(storage: Storage, summary: string) {
	const root = storage.pendingContextDir;
	const { mkdir, writeFile } = storage.fs;
	if (typeof summary !== "string" || !summary.trim()) throw new Error("Contribution summary is required");
	await safeDirectory(storage, root, true);
	await mkdir(root, { recursive: true });
	const id = `contribution-${randomUUID()}`, { directory: path, note: notePath } = storage.contribution(id);
	await mkdir(path, { mode: 0o700 });
	await writeFile(notePath, `${summary}\n`, { flag: "wx", mode: 0o600 });
	return { id, path, notePath, instruction: "Leave targets, evidence, proposed changes, uncertainties and useful sources here. Parent reviews and accepts into canonical pending work; this directory alone is not an accepted proposal. Keep until explicitly safe to clean up." };
}
export async function listPendingContexts(storage: Storage) {
	const root = storage.pendingContextDir;
	await safeDirectory(storage, root, true);
	let names: string[];
	try { names = await storage.fs.readdir(root); } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
	const doc = await loadPendingWork(storage.pendingWorkFile, storage.fs);
	const result = [];
	for (const id of names.sort()) {
		const { directory: path, note: notePath } = storage.contribution(id);
		await safeDirectory(storage, path);
		result.push({ id, path, notePath, references: references(doc, path) });
	}
	return result;
}
export async function cleanupPendingContext(storage: Storage, input: { id: string; apply?: boolean; incorporated?: boolean; noUnresolvedOrUniqueEvidence?: boolean; explanation?: string }, options: DecisionLockOptions = {}) {
	const file = storage.pendingWorkFile;
	await safeDirectory(storage, storage.pendingContextDir);
	const path = storage.contribution(input.id).directory;
	await safeDirectory(storage, path);
	// Lock reference inspection and deletion against canonical mutations. A parent
	// must also coordinate child writers; external writers cannot be excluded.
	return withDecisionFileLock(file, async () => {
		const refs = references(await loadPendingWork(file, storage.fs), path);
		const blockers = [...refs.map(ref => `Referenced by ${ref}`)];
		if (!input.incorporated) blockers.push("Confirm useful material was incorporated or preserved elsewhere");
		if (!input.noUnresolvedOrUniqueEvidence) blockers.push("Confirm no unresolved or uniquely useful evidence remains");
		if (!input.explanation?.trim()) blockers.push("Explain why cleanup is safe");
		if (input.apply && blockers.length) throw new Error(`Context cleanup refused: ${blockers.join("; ")}`);
		if (input.apply) { options.signal?.throwIfAborted(); await storage.fs.rm(path, { recursive: true }); }
		return { path, references: refs, blockers, removed: Boolean(input.apply), explanation: input.explanation };
	}, { ...options, fs: storage.fs });
}
