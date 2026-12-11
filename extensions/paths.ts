import { join } from "node:path";
import { Storage } from "./storage.ts";

export const STORAGE = new Storage();
export const MAINTAINER_ROOT = STORAGE.root;

export const STATE_DIR = join(MAINTAINER_ROOT, "state");
export const SNAPSHOT_FILE = join(STATE_DIR, "github-snapshot.json");
export const DECISIONS_FILE = join(STATE_DIR, "decisions.json");
export const PENDING_WORK_FILE = join(STATE_DIR, "pending-work.json");
export const PENDING_CONTEXT_DIR = join(MAINTAINER_ROOT, "pending-work", "context");
export const BENCH_STATE_DIR = join(MAINTAINER_ROOT, "benches");
export const BENCH_CHECKOUTS_DIR = STORAGE.checkoutRoot;
export const COMPANION_REPOS_DIR = STORAGE.companionRepoRoot;
