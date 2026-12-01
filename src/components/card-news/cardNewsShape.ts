/**
 * 카드뉴스 한 벌의 짜임 값 — 화면 · 서버가 같이 쓴다 ("use client" 없음, 서버가 불러도 됨).
 * 근거 docs/design/cardnews-refs/README.md 「카드뉴스 짜임 지침」. 그림 지시는 서버 lib/auto/cardLooks.ts.
 */
export type InnerLook = "cninner" | "cnlist" | "cntext";
export const INNER_LOOKS: readonly InnerLook[] = ["cninner", "cnlist", "cntext"];
export const INNER_LABEL: Record<InnerLook, string> = { cninner: "사진 + 글", cnlist: "체크 목록", cntext: "글 중심" };
/** 짜임마다 넣을 글 줄 수 상한 (소제목 포함) — 그림 한 장에 들어가는 만큼 */
export const LINE_MAX: Record<InnerLook | "cncover" | "cnsummary" | "cnshop", number> = { cninner: 5, cnlist: 5, cntext: 7, cncover: 3, cnsummary: 8, cnshop: 3 };
/** 안쪽 장 수 상한 (8장 묶음 = 표지 + 안쪽 5 + 요약 + 가게, 직접 늘리면 6까지) */
export const INNER_MAX = 6;
