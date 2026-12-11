import { execFile } from "node:child_process";
import { nativeFilesystem, type StorageFilesystem } from "./storage-filesystem.ts";
import { checkoutStagingPrefix, stagedCheckout, incompleteCheckoutMarker, scopedChild } from "./storage-layout.ts";
import { dirname, resolve } from "node:path";
import { promisify } from "node:util";

export interface ExecutionResult { ok: boolean; stdout: string; stderr: string }
export type ExecuteCheckout = (command: string, args: string[]) => Promise<ExecutionResult>;
export interface CloneOptions {
	backend?: "git" | "gh";
	depth?: number;
	branch?: string;
	noCheckout?: boolean;
}
export interface CheckoutRequest {
	destination: string;
	url: string;
	apply?: boolean;
	clone?: CloneOptions;
	/** Only invocation-owned new staged repositories are passed to this hook. */
	prepare?: (stagedPath: string) => Promise<void>;
}
export interface CheckoutResult {
	path: string;
	url: string;
	outcome: "missing" | "existing" | "created" | "refused";
	ok: boolean;
	ready: boolean;
	errors: string[];
}
export type CheckoutFilesystem = Pick<StorageFilesystem, "lstat" | "mkdir" | "mkdtemp" | "readdir" | "realpath" | "rename" | "rm" | "stat" | "unlink" | "writeFile">;
export interface CheckoutDependencies {
	fs?: CheckoutFilesystem;
	execute?: ExecuteCheckout;
	/** Injectable publication primitive for deterministic filesystem-failure tests. */
	moveEntry?: StorageFilesystem["rename"];
}
const exec = promisify(execFile);
export const executeCheckout: ExecuteCheckout = async (command, args) => {
	try {
		const { stdout, stderr } = await exec(command, args, { timeout: 120_000, maxBuffer: 10 * 1024 * 1024,
			env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" } });
		return { ok: true, stdout, stderr };
	} catch (error) {
		const e = error as { stdout?: string; stderr?: string; message?: string };
		return { ok: false, stdout: String(e.stdout ?? ""), stderr: String(e.stderr || e.message || "execution failed") };
	}
};

function originIdentity(url: string): string {
	const normalized = url.trim().replace(/^git@github\.com:/i, "https://github.com/")
		.replace(/^(?:ssh:\/\/git@|git:\/\/)github\.com\//i, "https://github.com/")
		.replace(/^http:\/\/github\.com\//i, "https://github.com/");
	return /^https:\/\/github\.com\//i.test(normalized)
		? normalized.replace(/\/$/, "").replace(/\.git$/i, "").toLowerCase() : normalized;
}

/** Structured options only; never accept an arbitrary clone routine or shell string. */
export function cloneCommand(url: string, destination: string, options: CloneOptions = {}): { command: string; args: string[] } {
	if (!url || url.startsWith("-") || /[\x00-\x20]/.test(url)) throw new Error("Invalid repository URL");
	if (options.backend !== undefined && !["git", "gh"].includes(options.backend)) throw new Error("Invalid clone backend");
	if (options.depth !== undefined && (!Number.isSafeInteger(options.depth) || options.depth < 1)) throw new Error("Invalid clone depth");
	if (options.branch !== undefined && (!options.branch || options.branch.startsWith("-") || /[\x00-\x20~^:?*\\[\\]/.test(options.branch))) throw new Error("Invalid clone branch/tag");
	const flags = ["--config", "core.sharedRepository=group",
		...(options.depth ? ["--depth", String(options.depth)] : []),
		...(options.branch ? ["--branch", options.branch] : []),
		...(options.noCheckout ? ["--no-checkout"] : [])];
	return options.backend === "gh"
		? { command: "gh", args: ["repo", "clone", url, destination, "--", ...flags] }
		: { command: "git", args: ["clone", ...flags, "--", url, destination] };
}

async function inspectCheckout(path: string, url: string, execute: ExecuteCheckout, fs: CheckoutFilesystem): Promise<void> {
	const { stat, lstat, realpath } = fs;
	if (!(await stat(path)).isDirectory()) throw new Error("Destination is not a directory");
	try {
		await lstat(incompleteCheckoutMarker(path));
		throw new Error("Incomplete publication preserved for inspection; no automatic recovery performed");
	} catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
	const top = await execute("git", ["-C", path, "rev-parse", "--show-toplevel"]);
	if (!top.ok) throw new Error(`Not a Git checkout root: ${top.stderr}`);
	if (await realpath(top.stdout.trim()) !== await realpath(path)) throw new Error("Destination is not a Git checkout root");
	const origin = await execute("git", ["-C", path, "config", "--get", "remote.origin.url"]);
	if (!origin.ok) throw new Error(`Could not inspect origin: ${origin.stderr}`);
	if (originIdentity(origin.stdout) !== originIdentity(url)) throw new Error("Destination does not have the expected origin");
}

/** No storage configuration or parent provisioning: destination's parent must exist. */
export async function checkoutCore(request: CheckoutRequest, dependencies: CheckoutDependencies = {}): Promise<CheckoutResult> {
	const path = resolve(request.destination);
	const result: CheckoutResult = { path, url: request.url, outcome: "refused", ok: false, ready: false, errors: [] };
	const execute = dependencies.execute ?? executeCheckout;
	const fs = dependencies.fs ?? nativeFilesystem;
	const { lstat, mkdir, mkdtemp, readdir, rename, rm, stat, unlink, writeFile } = fs;
	let staging: string | undefined;
	try {
		// Validate options even in plan/reuse mode; no commands or writes needed.
		cloneCommand(request.url, path, request.clone);
		let exists = false;
		try { await lstat(path); exists = true; }
		catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
		if (exists) {
			await inspectCheckout(path, request.url, execute, fs);
			return { ...result, outcome: "existing", ok: true, ready: true };
		}
		if (!request.apply) return { ...result, outcome: "missing", ok: true };
		if (!(await stat(dirname(path))).isDirectory()) throw new Error(`Checkout parent is not a directory: ${dirname(path)}`);
		// Private outer scratch stays under the destination's parent, inheriting
		// its group/setgid/default ACL policy. Git creates a distinct child root
		// with ordinary directory modes; the container's 0700 is not published.
		staging = await mkdtemp(checkoutStagingPrefix(path));
		const checkout = stagedCheckout(staging);
		const command = cloneCommand(request.url, checkout, request.clone);
		const clone = await execute(command.command, command.args);
		if (!clone.ok) throw new Error(`Clone failed: ${clone.stderr}`);
		const sharing = await execute("git", ["-C", checkout, "config", "--local", "--get", "core.sharedRepository"]);
		if (!sharing.ok || !["group", "true", "1", "2", "0660", "660"].includes(sharing.stdout.trim())) {
			throw new Error(`Could not verify local group sharing: ${sharing.stderr || sharing.stdout}`);
		}
		await inspectCheckout(checkout, request.url, execute, fs);
		await request.prepare?.(checkout);
		await inspectCheckout(checkout, request.url, execute, fs);
		try { await mkdir(path); }
		catch (error) {
			if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new Error("Target appeared during cloning; it was not replaced");
			throw error;
		}
		try {
			// A persistent marker makes later resolution fail closed after partial publication.
			await writeFile(incompleteCheckoutMarker(path), "Publication incomplete\n", { flag: "wx" });
			// Keep the reservation's inherited access policy. Copying a staged
			// mode here could suppress group write or clobber its inherited ACL mask.
			// Entries were created beneath this same parent's sharing policy.
			for (const entry of await readdir(checkout)) {
				await (dependencies.moveEntry ?? rename)(scopedChild(checkout, entry), scopedChild(path, entry));
			}
			await unlink(incompleteCheckoutMarker(path));
		} catch (error) {
			throw new Error(`Could not publish checkout: ${String(error)}. Partial destination ${path} preserved for inspection`);
		}
		return { ...result, outcome: "created", ok: true, ready: true };
	} catch (error) {
		result.errors.push(`Checkout ${path}: ${String(error)}`);
		return result;
	} finally {
		if (staging) await rm(staging, { recursive: true, force: true });
	}
}
