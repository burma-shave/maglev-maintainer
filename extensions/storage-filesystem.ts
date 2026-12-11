import { readFileSync } from "node:fs";
import { access, appendFile, chmod, lstat, mkdir, mkdtemp, open, readFile, readdir, realpath, rename, rm, rmdir, stat, unlink, writeFile } from "node:fs/promises";

/** Shared managed creation uses native defaults: files 0666, directories 0777,
 * filtered by operator umask/default ACLs; setgid parents supply group identity.
 * Do not reset modes after creation or change the process-wide umask. Exclusive
 * sibling replacements must request these same modes, not inherit the old file's
 * mode by assumption. Invocation-local scratch (e.g. mkdtemp containers) may be
 * private, but retained/promoted content must use the shared creation convention.
 * Executable artifacts request 0777 at creation, subject to deployment policy.
 *
 * Root-free native mechanics only. Native overloads, handles and error codes are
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
