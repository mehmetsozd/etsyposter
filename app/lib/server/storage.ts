import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  getStorageDir,
  getWorkspaceRoot,
  isInside,
  projectRoot,
} from "./paths";
import { writeEnvValues } from "./settings";
import { isQueueBusy } from "./queue";

/**
 * Storage folder for everything the panel produces (uploads, upscales,
 * exports, mockups, videos). Chosen by the user on first launch and stored as
 * STORAGE_DIR in .env.local. Until then products go to public/workspace —
 * which is where installs from before this setting keep their old products.
 */

const DEFAULT_FOLDER_NAME = "PosterStudio";

export interface DriveSuggestion {
  path: string;
  freeBytes: number | null;
}

export interface StorageStatus {
  configured: boolean;
  /** Current folder in use (chosen folder, or the legacy one). */
  path: string;
  /** Workspaces sitting in the current folder (moved along on a change). */
  workspaceCount: number;
  suggestions: DriveSuggestion[];
  queueBusy: boolean;
}

async function freeBytes(target: string): Promise<number | null> {
  // statfs needs an existing path: walk up to the closest one.
  let p = path.resolve(target);
  for (;;) {
    try {
      const s = await fs.statfs(p);
      return Number(s.bavail) * Number(s.bsize);
    } catch {
      const parent = path.dirname(p);
      if (parent === p) return null;
      p = parent;
    }
  }
}

async function countWorkspaces(root: string): Promise<number> {
  try {
    const entries = await fs.readdir(root, { withFileTypes: true });
    let n = 0;
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      try {
        await fs.access(path.join(root, e.name, "meta.json"));
        n++;
      } catch {}
    }
    return n;
  } catch {
    return 0;
  }
}

async function driveSuggestions(): Promise<DriveSuggestion[]> {
  if (process.platform !== "win32") {
    const p = path.join(os.homedir(), DEFAULT_FOLDER_NAME);
    return [{ path: p, freeBytes: await freeBytes(p) }];
  }
  const out: DriveSuggestion[] = [];
  for (const letter of "CDEFGHIJKLMNOPQRSTUVWXYZ") {
    const root = `${letter}:\\`;
    try {
      const s = await fs.statfs(root);
      out.push({
        path: `${letter}:\\${DEFAULT_FOLDER_NAME}`,
        freeBytes: Number(s.bavail) * Number(s.bsize),
      });
    } catch {
      // no such drive (or a disconnected/empty one)
    }
  }
  // Most free space first; C: is usually the fullest.
  return out.sort((a, b) => (b.freeBytes ?? 0) - (a.freeBytes ?? 0));
}

export async function getStorageStatus(): Promise<StorageStatus> {
  const current = getWorkspaceRoot();
  return {
    configured: getStorageDir() !== null,
    path: current,
    workspaceCount: await countWorkspaces(current),
    suggestions: await driveSuggestions(),
    queueBusy: isQueueBusy(),
  };
}

export async function probeFolder(input: string): Promise<{ path: string; freeBytes: number | null }> {
  const target = normalizeTarget(input);
  return { path: target, freeBytes: await freeBytes(target) };
}

function normalizeTarget(input: string): string {
  const raw = (input || "").trim().replace(/^"(.*)"$/, "$1");
  if (!raw) throw new Error("Bir klasör seç ya da yaz.");
  if (!path.isAbsolute(raw)) {
    throw new Error("Tam bir klasör yolu yaz (ör. D:\\PosterStudio).");
  }
  let target = path.resolve(raw);
  // A bare drive (D:\) would scatter folders over the whole disk.
  if (path.parse(target).root === target) target = path.join(target, DEFAULT_FOLDER_NAME);
  return target;
}

async function moveDir(from: string, to: string): Promise<void> {
  try {
    await fs.rename(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
    // Different drive: copy, then remove the original.
    await fs.cp(from, to, { recursive: true, errorOnExist: true, force: false });
    await fs.rm(from, { recursive: true, force: true });
  }
}

/**
 * Sets the storage folder. With `moveExisting`, workspaces in the folder used
 * until now are moved into it (skipping any whose name already exists there).
 */
export async function setStorageDir(
  input: string,
  moveExisting: boolean
): Promise<{ path: string; moved: number; skipped: string[] }> {
  if (isQueueBusy()) {
    throw new Error("Üretim kuyruğu çalışıyor. Kuyruk bitince kayıt klasörünü değiştir.");
  }
  const target = normalizeTarget(input);
  if (target === projectRoot || isInside(target, projectRoot)) {
    throw new Error(
      "Panel klasörünün dışında bir yer seç; panel klasörü güncellemelerde değişebilir."
    );
  }

  await fs.mkdir(target, { recursive: true });
  const probe = path.join(target, `.poster-studio-write-test-${process.pid}`);
  try {
    await fs.writeFile(probe, "ok");
    await fs.rm(probe, { force: true });
  } catch {
    throw new Error(`Bu klasöre yazılamıyor: ${target}. Başka bir klasör seç.`);
  }

  const previous = getWorkspaceRoot();
  let moved = 0;
  const skipped: string[] = [];
  if (moveExisting && path.resolve(previous) !== target && !isInside(target, previous)) {
    let entries: import("node:fs").Dirent[] = [];
    try {
      entries = await fs.readdir(previous, { withFileTypes: true });
    } catch {}
    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      const from = path.join(previous, e.name);
      const to = path.join(target, e.name);
      try {
        await fs.access(path.join(from, "meta.json"));
      } catch {
        continue; // not a panel workspace
      }
      try {
        await fs.access(to);
        skipped.push(e.name);
        continue;
      } catch {}
      await moveDir(from, to);
      moved++;
    }
  }

  // Forward slashes: Windows accepts them, and .env parsing can never mangle
  // them the way it can a backslash followed by "n" or "r".
  await writeEnvValues({ STORAGE_DIR: target.split(path.sep).join("/") });
  return { path: target, moved, skipped };
}
