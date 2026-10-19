"use client";

import dynamic from "next/dynamic";

const InfoTemplates = dynamic(() => import("./InfoTemplates"), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-muted">템플릿을 불러오는 중이에요…</p>,
});

export default function InfoTemplatesLoader() {
  return <InfoTemplates />;
}
