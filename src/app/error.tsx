"use client";

import { ErrorScreen, type ErrorScreenProps } from "@/components/layout/ErrorScreen";

/** 화면 오류 (2026-11-19 보안 점검 3번). 화면 틀(layout.tsx) 안에서 난 오류를 받는다 — 틀 자체 오류는 global-error.tsx */
export default function ErrorPage(props: ErrorScreenProps) {
  return <ErrorScreen {...props} />;
}
