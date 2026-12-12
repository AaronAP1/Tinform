"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Código QR de una URL (data URI generado en el navegador). */
export function QrImage({ url, label, className }: { url: string; label: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#17171C", light: "#FFFFFF" } })
      .then((dataUrl) => !cancelled && setSrc(dataUrl))
      .catch(() => !cancelled && setSrc(null));
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className={className ?? "grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5"}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URI generado en el cliente
        <img src={src} alt={label} className="size-full" />
      ) : (
        <span className="size-6 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
      )}
    </div>
  );
}

/** Botón "Copiar" con estado; si el navegador no deja, avisa. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
