import { serveFileFrom } from "../../lib/server/serveFile";
import { getWorkspaceRoot } from "../../lib/server/paths";

export const runtime = "nodejs";

// Product files live in the storage folder the user picked (or public/workspace
// on old installs); this route serves them under /workspace/… in every mode.
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ path: string[] }> }
) {
  const { path } = await ctx.params;
  return serveFileFrom(getWorkspaceRoot(), path);
}
