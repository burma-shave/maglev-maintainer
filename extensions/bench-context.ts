import { randomUUID } from "node:crypto";
import { nativeFilesystem, type StorageFilesystem } from "./storage-filesystem.ts";
import { benchContextPath } from "./storage-layout.ts";

// Unique files prevent later starts from changing a live session's context.
// Kept outside the checkout, and read by Pi via --append-system-prompt.
export async function writeBenchContext(stateDir: string, context: string, fs: Pick<StorageFilesystem, "mkdir" | "writeFile"> = nativeFilesystem): Promise<string> {
	await fs.mkdir(stateDir, { recursive: true });
	const path = benchContextPath(stateDir, randomUUID());
	await fs.writeFile(path, context, { encoding: "utf8", flag: "wx", mode: 0o600 });
	return path;
}
