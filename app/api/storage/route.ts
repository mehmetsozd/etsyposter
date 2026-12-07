import { NextRequest, NextResponse } from "next/server";
import { getStorageStatus, probeFolder, setStorageDir } from "../../lib/server/storage";

export const runtime = "nodejs";
export const maxDuration = 1800; // moving existing products can take a while

/** GET → current storage folder; GET ?probe=<path> → free space at that path. */
export async function GET(req: NextRequest) {
  const probe = req.nextUrl.searchParams.get("probe");
  try {
    if (probe !== null) return NextResponse.json(await probeFolder(probe));
    return NextResponse.json(await getStorageStatus());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Klasör okunamadı";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** POST { path, moveExisting } → validates, optionally moves products, saves. */
export async function POST(req: NextRequest) {
  let body: { path?: string; moveExisting?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON" }, { status: 400 });
  }
  try {
    const result = await setStorageDir(body.path ?? "", body.moveExisting !== false);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Klasör ayarlanamadı";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
