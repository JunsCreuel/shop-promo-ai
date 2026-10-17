"use client";

import dynamic from "next/dynamic";

/** 캔버스(Konva)는 브라우저에서만 그린다 */
const AutoCreate = dynamic(() => import("./AutoCreate"), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-muted">자동 제작 화면을 불러오는 중이에요…</p>,
});

export default function AutoLoader({ initialName }: { initialName?: string }) {
  return <AutoCreate initialName={initialName} />;
}
