import path from "node:path";

export const projectRoot = process.cwd();

/** Where products lived before the storage folder became configurable. */
export const legacyWorkspaceRoot = path.join(/*turbopackIgnore: true*/ projectRoot, "public", "workspace");

/**
 * The folder the user chose on first launch (STORAGE_DIR in .env.local).
 * Read at call time so a change from the setup screen applies immediately.
 */
export function getStorageDir(): string | null {
  const raw = (process.env.STORAGE_DIR || "").trim();
  return raw ? path.resolve(/*turbopackIgnore: true*/ raw) : null;
}

/** Root that holds every workspace (upload batch) and its products. */
export function getWorkspaceRoot(): string {
  return getStorageDir() ?? legacyWorkspaceRoot;
}

// Workspace / product ids become folder names; never let one escape the root.
function assertSafeId(id: string, kind: string): string {
  if (!id || id === "." || id === ".." || /[\\/:*?"<>|\0]/.test(id)) {
    throw new Error(`Geçersiz ${kind}: ${id}`);
  }
  return id;
}

export function workspaceDir(workspaceId: string) {
  return path.join(/*turbopackIgnore: true*/ getWorkspaceRoot(), assertSafeId(workspaceId, "workspace"));
}

export function productDir(workspaceId: string, productId: string) {
  return path.join(/*turbopackIgnore: true*/ workspaceDir(workspaceId), assertSafeId(productId, "ürün"));
}

export interface ProductSubdirs {
  root: string;
  original: string;
  upscaled: string;
  exports: string;
  mockups: string;
  videos: string;
  seo: string;
  temp: string;
}

export function productSubdirs(
  workspaceId: string,
  productId: string
): ProductSubdirs {
  const root = productDir(workspaceId, productId);
  return {
    root,
    original: path.join(/*turbopackIgnore: true*/ root, "original"),
    upscaled: path.join(/*turbopackIgnore: true*/ root, "upscaled"),
    exports: path.join(/*turbopackIgnore: true*/ root, "exports"),
    mockups: path.join(/*turbopackIgnore: true*/ root, "mockups"),
    videos: path.join(/*turbopackIgnore: true*/ root, "videos"),
    seo: path.join(/*turbopackIgnore: true*/ root, "seo"),
    temp: path.join(/*turbopackIgnore: true*/ root, ".temp"),
  };
}

export function isInside(child: string, parent: string): boolean {
  const rel = path.relative(/*turbopackIgnore: true*/ parent, child);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * Browser URL for a file the panel produced. Product files are served under
 * /workspace/… by app/workspace/[...path]/route.ts from wherever the storage
 * folder is; anything else must live in public/.
 */
export function toPublicUrl(absolutePath: string): string {
  const root = getWorkspaceRoot();
  if (isInside(absolutePath, root)) {
    return "/workspace/" + path.relative(/*turbopackIgnore: true*/ root, absolutePath).split(path.sep).join("/");
  }
  const publicDir = path.join(/*turbopackIgnore: true*/ projectRoot, "public");
  if (!isInside(absolutePath, publicDir)) {
    throw new Error(`Dosya kayıt klasörünün dışında: ${absolutePath}`);
  }
  return "/" + path.relative(/*turbopackIgnore: true*/ publicDir, absolutePath).split(path.sep).join("/");
}
