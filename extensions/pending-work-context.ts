import { randomUUID } from "node:crypto";
import { lstat, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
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
async function safeDirectory(path: string, missingAllowed = false) {
	try { const info = await lstat(path); if (!info.isDirectory() || info.isSymbolicLink()) throw new Error(`Expected real context directory, not a link: ${path}`); }
	catch (error) { if (!missingAllowed || (error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}
function contributionPath(root: string, id: string) {
	if (!/^contribution-[a-f0-9-]{36}$/.test(id)) throw new Error("Invalid contribution ID");
	return join(resolve(root), id);
}
export async function createPendingContext(root: string, summary: string) {
	if (typeof summary !== "string" || !summary.trim()) throw new Error("Contribution summary is required");
	await safeDirectory(root, true);
	await mkdir(root, { recursive: true });
	const id = `contribution-${randomUUID()}`, path = contributionPath(root, id);
	await mkdir(path, { mode: 0o700 });
	await writeFile(join(path, "contribution.md"), `${summary}\n`, { flag: "wx", mode: 0o600 });
	return { id, path, notePath: join(path, "contribution.md"), instruction: "Leave targets, evidence, proposed changes, uncertainties and useful sources here. Parent reviews and accepts into canonical pending work; this directory alone is not an accepted proposal. Keep until explicitly safe to clean up." };
}
export async function listPendingContexts(root: string, file: string) {
	await safeDirectory(root, true);
	let names: string[];
	try { names = await readdir(root); } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
	const doc = await loadPendingWork(file);
	const result = [];
	for (const id of names.sort()) {
		const path = contributionPath(root, id);
		await safeDirectory(path);
		result.push({ id, path, notePath: join(path, "contribution.md"), references: references(doc, path) });
	}
	return result;
}
export async function cleanupPendingContext(root: string, file: string, input: { id: string; apply?: boolean; incorporated?: boolean; noUnresolvedOrUniqueEvidence?: boolean; explanation?: string }, options: DecisionLockOptions = {}) {
	await safeDirectory(root);
	const path = contributionPath(root, input.id);
	await safeDirectory(path);
	// Lock reference inspection and deletion against canonical mutations. A parent
	// must also coordinate child writers; external writers cannot be excluded.
	return withDecisionFileLock(file, async () => {
		const refs = references(await loadPendingWork(file), path);
		const blockers = [...refs.map(ref => `Referenced by ${ref}`)];
		if (!input.incorporated) blockers.push("Confirm useful material was incorporated or preserved elsewhere");
		if (!input.noUnresolvedOrUniqueEvidence) blockers.push("Confirm no unresolved or uniquely useful evidence remains");
		if (!input.explanation?.trim()) blockers.push("Explain why cleanup is safe");
		if (input.apply && blockers.length) throw new Error(`Context cleanup refused: ${blockers.join("; ")}`);
		if (input.apply) { options.signal?.throwIfAborted(); await rm(path, { recursive: true }); }
		return { path, references: refs, blockers, removed: Boolean(input.apply), explanation: input.explanation };
	}, options);
}
