import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs/promises";
import {
  getWorkspaceRoot,
  productDir,
  workspaceDir,
} from "../../lib/server/paths";

const execFileAsync = promisify(execFile);

export const runtime = "nodejs";

interface RequestBody {
  workspaceId: string;
  productId?: string;
}

export async function POST(req: NextRequest) {
  if (process.platform !== "darwin" && process.platform !== "win32") {
    return NextResponse.json(
      { error: "Klasör açma yalnızca macOS ve Windows'ta destekleniyor." },
      { status: 400 }
    );
  }

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi" }, { status: 400 });
  }

  if (!body.workspaceId) {
    return NextResponse.json(
      { error: "workspaceId zorunlu" },
      { status: 400 }
    );
  }

  let target: string;
  try {
    target = body.productId
      ? productDir(body.workspaceId, body.productId)
      : workspaceDir(body.workspaceId);
  } catch {
    return NextResponse.json({ error: "Geçersiz klasör yolu" }, { status: 400 });
  }

  const resolvedTarget = path.resolve(target);
  const resolvedRoot = path.resolve(getWorkspaceRoot());
  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    return NextResponse.json(
      { error: "Geçersiz klasör yolu" },
      { status: 400 }
    );
  }

  try {
    await fs.access(resolvedTarget);
  } catch {
    return NextResponse.json(
      { error: `Klasör bulunamadı: ${resolvedTarget}` },
      { status: 404 }
    );
  }

  try {
    if (process.platform === "darwin") {
      await execFileAsync("open", [resolvedTarget]);
    } else {
      // explorer.exe Finder benzeri klasör penceresi açar. Başarılı durumda
      // bile bazen non-zero exit kodu döner (Windows tuhaflığı) — bu yüzden
      // hatayı yutuyoruz; klasör penceresi yine de açılır.
      try {
        await execFileAsync("explorer.exe", [resolvedTarget]);
      } catch {
        // ignore explorer.exe non-zero exit
      }
    }
    return NextResponse.json({ ok: true, path: resolvedTarget });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Klasör açılamadı";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
