"use client";

import { useEffect, useState } from "react";
import { StorageFolderForm, type StorageStatus } from "./StorageFolderForm";

/**
 * First launch: until a storage folder is chosen, the panel asks where to save
 * products and blocks everything else. Installs updated from an older version
 * see it once too, with the option to move their existing products.
 */
export function StorageGate() {
  const [status, setStatus] = useState<StorageStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/storage", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: StorageStatus | null) => {
        if (!cancelled && d && !d.configured) setStatus(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-brand-900/70 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-gate-title"
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <div className="border-b border-slate-100 px-6 pt-6 pb-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-600">
            İlk kurulum
          </div>
          <h2 id="storage-gate-title" className="mt-1 text-[22px] font-semibold tracking-tight text-brand-900">
            Dosyalar nereye kaydedilsin?
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
            Yüklediğin görseller ve panelin ürettiği her şey (upscale, export JPG/PDF,
            mockup, video) yalnızca bu klasöre kaydedilir. Ürün başına yüzlerce MB
            oluşabilir; <b>boş alanı bol bir disk</b> seç.
          </p>
        </div>
        <div className="px-6 py-5">
          <StorageFolderForm
            status={status}
            submitLabel="Bu klasörü kullan"
            onSaved={() => window.location.reload()}
          />
          <p className="mt-3 text-center text-[11.5px] text-slate-400">
            Daha sonra Ayarlar → Kayıt Klasörü bölümünden değiştirebilirsin.
          </p>
        </div>
      </div>
    </div>
  );
}
