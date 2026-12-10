import { validatePendingContent } from "./pending-work-schema.ts";
import type { PendingContent } from "./pending-work-schema.ts";

export interface ReviewValidationDeps {
	runJson: <T>(cmd: string, args: string[]) => Promise<T>;
	runText: (cmd: string, args: string[]) => Promise<string>;
}
interface DiffLine { oldLine?: number; newLine?: number; type: "context" | "add" | "del" }
interface DiffFile { oldPath: string; newPath: string; lines: DiffLine[] }
export interface InlineComment { path: string; line: number; side: "LEFT" | "RIGHT"; body: string }

/** Decode Git's C-quoted UTF-8 paths, including octal bytes. */
function decodePath(value: string): string {
	if (!value.startsWith('"')) return value;
	if (!value.endsWith('"')) throw new Error("Malformed quoted diff path");
	const bytes: number[] = [];
	const inner = value.slice(1, -1);
	for (let i = 0; i < inner.length;) {
		if (inner[i] !== "\\") {
			const char = String.fromCodePoint(inner.codePointAt(i)!);
			bytes.push(...Buffer.from(char)); i += char.length; continue;
		}
		i++;
		const octal = inner.slice(i).match(/^[0-7]{1,3}/)?.[0];
		if (octal) { bytes.push(parseInt(octal, 8)); i += octal.length; continue; }
		const escapes: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, "\\": 92 };
		if (!(inner[i] in escapes)) throw new Error("Unsupported diff path escape");
		bytes.push(escapes[inner[i++]]);
	}
	return Buffer.from(bytes).toString("utf8");
}
function filePath(value: string): string { return decodePath(value).replace(/^[ab]\//, ""); }
export function parseUnifiedDiff(diff: string): DiffFile[] {
	const files: DiffFile[] = [];
	let current: DiffFile | undefined, oldLine = 0, newLine = 0, inHunk = false;
	for (const line of diff.split(/\r?\n/)) {
		if (line.startsWith("diff --git ")) {
			// ---/+++ headers below are authoritative for files with hunks. This
			// fallback also supports unquoted paths with spaces and rename-only diffs.
			const pair = line.slice(11).match(/^("(?:\\.|[^"\\])*"|a\/.*?) ("(?:\\.|[^"\\])*"|b\/.*)$/);
			current = { oldPath: pair ? filePath(pair[1]) : "", newPath: pair ? filePath(pair[2]) : "", lines: [] };
			files.push(current); inHunk = false; continue;
		}
		if (!current) continue;
		if (!inHunk && line.startsWith("--- ")) { current.oldPath = filePath(line.slice(4)); continue; }
		if (!inHunk && line.startsWith("+++ ")) { current.newPath = filePath(line.slice(4)); continue; }
		const hunk = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
		if (hunk) { oldLine = Number(hunk[1]); newLine = Number(hunk[2]); inHunk = true; continue; }
		if (!inHunk || !line || line.startsWith("\\")) continue;
		if (line[0] === " ") current.lines.push({ type: "context", oldLine: oldLine++, newLine: newLine++ });
		else if (line[0] === "+") current.lines.push({ type: "add", newLine: newLine++ });
		else if (line[0] === "-") current.lines.push({ type: "del", oldLine: oldLine++ });
	}
	return files;
}
export function validateCommentsAgainstDiff(comments: InlineComment[], diff: string): void {
	const files = parseUnifiedDiff(diff);
	for (const [index, comment] of comments.entries()) {
		const file = files.find(f => (comment.side === "RIGHT" ? f.newPath : f.oldPath) === comment.path);
		if (!file) throw new Error(`comments[${index}] path ${comment.path} does not appear on the selected side of the PR diff`);
		if (!file.lines.some(line => comment.side === "RIGHT" ? line.newLine === comment.line && line.type !== "del" : line.oldLine === comment.line && line.type !== "add")) throw new Error(`comments[${index}] ${comment.path}:${comment.line} ${comment.side} is not a commentable line in the PR diff`);
	}
}

/** Review-content checks only; never used as a remote-completion gate. */
export async function validateReviewContent(content: PendingContent, deps: ReviewValidationDeps): Promise<PendingContent> {
	validatePendingContent(content);
	const { target, payload } = content;
	const args = ["pr", "view", String(target.number), "--repo", target.repo, "--json", "number,headRefOid,title"];
	const before = await deps.runJson<{ number: number; headRefOid: string }>("gh", args);
	if (before.number !== target.number || !/^[a-f0-9]{40}$/i.test(before.headRefOid ?? "")) throw new Error("GitHub returned an invalid PR number or headRefOid");
	if (payload.commit_id !== undefined && payload.commit_id !== before.headRefOid) throw new Error("Review commit differs from the current PR head; reassess the findings before saving");
	const comments = payload.comments as InlineComment[];
	if (comments.length) {
		const diff = await deps.runText("gh", ["pr", "diff", String(target.number), "--repo", target.repo]);
		const after = await deps.runJson<{ number: number; headRefOid: string }>("gh", args);
		if (after.number !== before.number || after.headRefOid !== before.headRefOid) throw new Error("PR head moved while reading the diff; reassess and save again");
		validateCommentsAgainstDiff(comments, diff);
	}
	return { ...structuredClone(content), payload: { ...structuredClone(payload), commit_id: before.headRefOid } };
}
