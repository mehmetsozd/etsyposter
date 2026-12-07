"use client";

import { useCallback, useEffect, useState } from "react";
import { StorageFolderForm, type StorageStatus } from "./StorageFolderForm";

/** Ayarlar → Kayıt Klasörü: where products are saved, and changing it. */
export function StorageSection({ onToast }: { onToast: (msg: string) => void }) {
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/storage", { cache: "no-store" });
      if (res.ok) setStatus(await res.json());
    } catch {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (!cancelled) await load();
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Kayıt Klasörü
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Yüklenen görseller ve tüm çıktılar (upscale, export, mockup, video) buraya kaydedilir.
          </div>
          <div className="mt-2 font-mono text-[13px] text-brand-900 break-all">
            {status ? status.path : "…"}
          </div>
          {status && (
            <div className="mt-0.5 text-[11.5px] text-slate-400">
              {status.workspaceCount} çalışma
            </div>
          )}
        </div>
        {status && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-xl border border-slate-200 px-4 h-10 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Değiştir
          </button>
        )}
      </div>

      {status && editing && (
        <div className="mt-5 border-t border-slate-100 pt-5">
          <StorageFolderForm
            status={status}
            prefillCurrent
            submitLabel="Klasörü değiştir"
            onSaved={(r) => {
              onToast(
                r.moved > 0
                  ? `Kayıt klasörü değişti, ${r.moved} çalışma taşındı`
                  : "Kayıt klasörü değişti"
              );
              if (r.skipped.length > 0) {
                alert(
                  `Yeni klasörde aynı adla zaten bulunduğu için taşınmayanlar:\n${r.skipped.join("\n")}`
                );
              }
              setEditing(false);
              void load();
            }}
          />
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="mt-2 w-full h-9 text-sm text-slate-500 hover:text-slate-800"
          >
            Vazgeç
          </button>
        </div>
      )}
    </section>
  );
}
