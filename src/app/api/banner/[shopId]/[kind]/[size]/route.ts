import { notImplemented } from "@/lib/http";

/**
 * GET /api/banner/[shopId]/[kind]/[size]?target= — 배너 PNG (next/og ImageResponse)
 * [모듈 D 가 구현] kind: event | menuBoard | notice, size: square | portrait | story
 * 크기·글 칸: src/lib/banner/spec.ts, 한글 글꼴: docs/ARCHITECTURE.md "배너 글꼴"
 */
export async function GET() {
  return notImplemented("모듈 D · 배너 이미지");
}
