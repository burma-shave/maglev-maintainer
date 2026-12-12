import { Storage } from "../extensions/storage.ts";
import { recordStoredPolicyProgress } from "../extensions/policy-progress-store.ts";
import { lockPaths } from "../extensions/storage-layout.ts";
const [file, serialized] = process.argv.slice(2);
const fs = new Storage(process.env.MAGLEV_MAINTAINER_ROOT).fs;
let held = false;
const release = new Promise<void>(resolve => process.on("message", message => { if (message === "release") resolve(); }));
try {
	const result = await recordStoredPolicyProgress(file, JSON.parse(serialized), { fs: {
		...fs,
		mkdir: (async (...args) => {
			try { return await fs.mkdir(...args); }
			catch (error) {
				if (args[0] === lockPaths(file).directory && error.code === "EEXIST") process.send?.({ event: "contended" });
				throw error;
			}
		}) as typeof fs.mkdir,
		readFile: (async (...args) => {
			if (args[0] === file && !held) {
				held = true; process.send?.({ event: "loaded" }); await release;
			}
			return fs.readFile(...args);
		}) as typeof fs.readFile,
	} });
	process.send?.({ event: "done", result });
} catch (error) { process.send?.({ event: "error", message: String(error) }); process.exitCode = 1; }
process.disconnect?.();
