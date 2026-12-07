"use client";

import { useEffect, useState } from "react";

export interface StorageStatus {
  configured: boolean;
  path: string;
  workspaceCount: number;
  suggestions: { path: string; freeBytes: number | null }[];
  queueBusy: boolean;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "?";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
  if (gb >= 10) return `${Math.round(gb)} GB`;
  return `${gb.toFixed(1)} GB`;
}

interface Props {
  status: StorageStatus;
  submitLabel: string;
  /** Pre-fill with the current folder (settings) instead of the best suggestion (first run). */
  prefillCurrent?: boolean;
  onSaved: (result: { path: string; moved: number; skipped: string[] }) => void;
}

/**
 * Pick where products are saved: suggested drives with free space, a native
 * folder picker, or a typed path; optionally move existing products along.
 */
export function StorageFolderForm({ status, submitLabel, prefillCurrent, onSaved }: Props) {
  const [value, setValue] = useState(
    prefillCurrent ? status.path : (status.suggestions[0]?.path ?? "")
  );
  const [free, setFree] = useState<{ path: string; freeBytes: number | null } | null>(null);
  const [moveExisting, setMoveExisting] = useState(true);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Free space for whatever is typed (debounced).
  useEffect(() => {
    const v = value.trim();
    if (!v) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/storage?probe=${encodeURIComponent(v)}`, { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) setFree(res.ok ? data : null);
      } catch {
        if (!cancelled) setFree(null);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [value]);

  const pick = async () => {
    setPicking(true);
    setError(null);
    try {
      const res = await fetch("/api/mockup-templates/pick-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Ürünlerin kaydedileceği klasörü seç" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Klasör seçilemedi");
      if (data.folder) setValue(data.folder);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Klasör seçilemedi");
    } finally {
      setPicking(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: value, moveExisting }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Klasör ayarlanamadı");
      onSaved(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Klasör ayarlanamadı");
    } finally {
      setSaving(false);
    }
  };

  const showMove = status.workspaceCount > 0;
  const lowSpace = free?.freeBytes != null && free.freeBytes < 20 * 1024 ** 3;

  return (
    <div>
      {status.suggestions.length > 0 && (
        <div>
          <div className="text-[12px] font-medium text-slate-500 mb-2">Önerilen konumlar</div>
          <div className="flex flex-wrap gap-2">
            {status.suggestions.map((s) => {
              const active = value.trim().toLowerCase() === s.path.toLowerCase();
              return (
                <button
                  key={s.path}
                  type="button"
                  onClick={() => setValue(s.path)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-brand-800 bg-brand-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-brand-300"
                  }`}
                >
                  <div className="font-mono text-[12.5px]">{s.path}</div>
                  <div className={`text-[11px] ${active ? "text-gold-300" : "text-slate-400"}`}>
                    {formatBytes(s.freeBytes)} boş
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-4">
        <label htmlFor="storage-path" className="text-[12px] font-medium text-slate-500">
          Klasör
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="storage-path"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="D:\PosterStudio"
            spellCheck={false}
            className="min-w-0 flex-1 h-11 rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
          />
          <button
            type="button"
            onClick={() => void pick()}
            disabled={picking || saving}
            className="shrink-0 h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {picking ? "Açılıyor…" : "Klasör seç…"}
          </button>
        </div>
        <div className={`mt-1.5 text-[12px] ${lowSpace ? "text-amber-700" : "text-slate-500"}`}>
          {free && free.path !== value.trim() && <>Kullanılacak klasör: <span className="font-mono">{free.path}</span> · </>}
          {free ? `${formatBytes(free.freeBytes)} boş alan` : " "}
          {lowSpace && " — az; bol alanı olan bir disk seçmen önerilir."}
        </div>
      </div>

      {showMove && (
        <label className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[13px] text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={moveExisting}
            onChange={(e) => setMoveExisting(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-800"
          />
          <span>
            Mevcut <b>{status.workspaceCount}</b> çalışmayı (tüm ürünleriyle) bu klasöre taşı.
            <span className="block text-[11.5px] text-slate-500 font-mono break-all">
              Şu an: {status.path}
            </span>
          </span>
        </label>
      )}

      {status.queueBusy && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Üretim kuyruğu çalışıyor. Klasör, kuyruk bitince değiştirilebilir.
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 whitespace-pre-wrap">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving || !value.trim() || status.queueBusy}
        className="mt-5 w-full inline-flex items-center justify-center gap-2 h-12 rounded-xl bg-brand-900 text-[14px] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
      >
        {saving ? (
          <>
            <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse" />
            {showMove && moveExisting ? "Ürünler taşınıyor, bekle…" : "Kaydediliyor…"}
          </>
        ) : (
          submitLabel
        )}
      </button>
    </div>
  );
}
