"use client";

import dynamic from "next/dynamic";

// 캔버스는 브라우저에서만 그릴 수 있어서 서버에서는 불러오지 않는다.
const BannerEditor = dynamic(() => import("./BannerEditor"), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-muted">불러오는 중…</p>,
});

export default function EditorLoader({ designId, hq, watermark, screenOnly, unlimited, tool }: { designId?: string | null; hq?: boolean; watermark?: boolean; screenOnly?: boolean; unlimited?: boolean; tool?: "text" | "photo" | "size" | "move" | null }) {
  return <BannerEditor designId={designId} hq={hq} watermark={watermark} screenOnly={screenOnly} unlimited={unlimited} tool={tool} />;
}
