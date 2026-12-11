import { Storage } from "./storage.ts";

export const STORAGE = new Storage();
export const MAINTAINER_ROOT = STORAGE.root;

export const STATE_DIR = STORAGE.stateDir;
export const SNAPSHOT_FILE = STORAGE.snapshotFile;
export const DECISIONS_FILE = STORAGE.decisionsFile;
export const PENDING_WORK_FILE = STORAGE.pendingWorkFile;
export const PENDING_CONTEXT_DIR = STORAGE.pendingContextDir;
export const BENCH_STATE_DIR = STORAGE.benchStateDir;
export const BENCH_CHECKOUTS_DIR = STORAGE.checkoutRoot;
export const COMPANION_REPOS_DIR = STORAGE.companionRepoRoot;
