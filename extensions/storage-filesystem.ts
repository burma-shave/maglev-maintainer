import { readFileSync } from "node:fs";
import { access, appendFile, chmod, lstat, mkdir, mkdtemp, open, readFile, readdir, realpath, rename, rm, rmdir, stat, unlink, writeFile } from "node:fs/promises";

/** Root-free native mechanics only. Native overloads, handles and error codes are
 * deliberately preserved; domain modules own validation and transaction policy.
 * Consumers can depend on Pick<StorageFilesystem, ...> rather than the full set.
 */
export interface StorageFilesystem {
	readFileSync: typeof readFileSync;
	access: typeof access;
	appendFile: typeof appendFile;
	chmod: typeof chmod;
	lstat: typeof lstat;
	mkdir: typeof mkdir;
	mkdtemp: typeof mkdtemp;
	open: typeof open;
	readFile: typeof readFile;
	readdir: typeof readdir;
	realpath: typeof realpath;
	rename: typeof rename;
	rm: typeof rm;
	rmdir: typeof rmdir;
	stat: typeof stat;
	unlink: typeof unlink;
	writeFile: typeof writeFile;
}
export const nativeFilesystem: Readonly<StorageFilesystem> = Object.freeze({ readFileSync, access, appendFile, chmod, lstat, mkdir, mkdtemp, open, readFile, readdir, realpath, rename, rm, rmdir, stat, unlink, writeFile });
