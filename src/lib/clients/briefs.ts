import type { ProofStatus } from "./proofs";

/**
 * 홍보물 주문서 (사장님 앱 "홍보물 만들어 보기"). 순수 값 — 화면 · 서버가 같이 씀.
 * 사장님이 PROMO 매니저와 대화로 무엇 · 어떤 느낌을 원하는지 말함 → PROMO 가 정리본을 만듦 → 사장님 "이대로 맡기기"
 * → 대표 확인(review) → 담당자에게 전달(assigned) → 담당자가 만들어 보냄(sent). 대화 전체와 정리본은 clients/{id}/briefs/{briefId}.
 */
export const BRIEF_STATUSES = ["talking", "review", "assigned", "sent", "closed"] as const;
export type BriefStatus = (typeof BRIEF_STATUSES)[number];
export const BRIEF_STATE: Record<BriefStatus, string> = {
  talking: "정리 중",
  review: "대표 확인 대기",
  assigned: "담당자 제작 중",
  sent: "시안 보냄",
  closed: "닫음",
};
export const BRIEF_ID = /^[A-Za-z0-9_-]{6,40}$/;
export const BRIEF_TALK_MAX = 30;
/** "홍보물 만들어 보기" 첫 말 (0원) */
export const BRIEF_OPENER = "어떤 홍보물로 제작을 원하시나요? 알리고 싶은 메뉴나 행사를 편하게 말씀해 주세요.";
/** 주문서 하나에 붙이는 사진 */
export const BRIEF_PHOTO_MAX = 10;
export const BRIEF_TEXT_MAX = 500;

/** 정리본: 담당자가 이것만 보고 바로 만들 수 있게 */
export type BriefSummary = {
  /** 무엇을 만들지 (포스터 · 인스타 게시물 · 전단지 · 메뉴판 · 네이버 플레이스 소식 …) */
  kind: string;
  /** 한 줄 제목 ("밤 라떼 12월 한정 포스터") */
  title: string;
  /** 알릴 내용 (메뉴 · 가격 · 기간 · 혜택, 사장님이 말한 사실만) */
  content: string;
  /** 원하는 느낌 (분위기 · 색 · 글씨 · 참고) */
  feel: string;
  /** 어디에 쓸지 (매장 앞 · 인스타 · 배달앱 …) */
  use: string;
  /** 꼭 들어갈 글 (사장님이 말한 그대로) */
  words: string[];
  /** 담당자에게 남길 말 (날짜 · 수량 · 피할 것) */
  notes: string;
};
export type BriefLine = { who: "owner" | "promo"; text: string; at: string };
export type Brief = {
  id: string;
  status: BriefStatus;
  talk: BriefLine[];
  summary: BriefSummary | null;
  /** 홍보 달력 제안에서 시작했으면 그 제안 ("12월 15일 · 인스타 게시물 · 밤 라떼 한정 소식") */
  from: string;
  /** 그 제안 번호 (맡기면 제안을 "진행 요청함"으로) */
  plan: string;
  /** 사장님이 보낸 사진 (가게 자료 id) */
  photos: string[];
  /** 대표가 담당자에게 남긴 말 */
  memo: string;
  /** 보낸 시안에 사장님이 "고쳐 주세요"로 남긴 말 (다시 제작 중) */
  fix: string;
  /** 고쳐 달라고 한 때 */
  fixAt: string;
  /** 대화에서 바로 그린 기초 시안 (시안 id, 없으면 "") 과 그 시안에 대한 사장님 답 */
  draft: string;
  draftState: ProofStatus;
  /** 맡은 담당자 (관리자 이메일) */
  assignee: string;
  createdAt: string;
  updatedAt: string;
  submittedAt: string;
};

/** 관리자 목록 한 줄. logos = 그 가게가 올려 둔 로고 (기초 시안을 마무리할 때 씀) */
export type BriefRow = Brief & { clientId: string; clientName: string; logos: string[] };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** 글 AI 가 준 정리본 → 정해진 모양 (제목 · 종류가 없으면 정리본이 아님) */
export function cleanSummary(raw: unknown): BriefSummary | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const s: BriefSummary = {
    kind: str(r.kind, 30),
    title: str(r.title, 60),
    content: str(r.content, 300),
    feel: str(r.feel, 200),
    use: str(r.use, 80),
    words: (Array.isArray(r.words) ? r.words : []).map((w) => str(w, 60)).filter(Boolean).slice(0, 6),
    notes: str(r.notes, 200),
  };
  return s.kind && s.title ? s : null;
}

/**
 * 대화 한 번 뒤의 정리본. 이미 정리본이 있었는데 이번 답이 "아직"이면 지우지 않는다
 * (지우면 "이대로 맡기기"가 사라짐) — 이번에 알아낸 정리가 있으면 그것, 없으면 예전 것.
 * 정리본이 없던 주문서는 정리가 끝났을 때만 생긴다.
 */
export function nextSummary(prev: BriefSummary | null, ready: BriefSummary | null, draft: BriefSummary | null): BriefSummary | null {
  if (ready) return ready;
  return prev ? draft ?? prev : null;
}

/** 정리본 → 화면 · 담당자 메모에 쓰는 줄 */
export function summaryLines(s: BriefSummary): Array<[string, string]> {
  return (
    [
      ["만들 것", s.kind],
      ["제목", s.title],
      ["알릴 내용", s.content],
      ["원하는 느낌", s.feel],
      ["쓸 곳", s.use],
      ["꼭 들어갈 글", s.words.join(" / ")],
      ["남길 말", s.notes],
    ] as Array<[string, string]>
  ).filter(([, v]) => v);
}

/** 정리본 → 만들기 화면 대화의 첫 부탁 한 덩이 (담당자가 "이 주문서로 만들기"를 누르면 PROMO 가 읽고 빠진 것만 묻는다) */
export function briefOrder(s: BriefSummary, memo = ""): string {
  const end = (t: string) => (/[.!?요다]$/.test(t) ? t : `${t}.`);
  return [
    `${s.use ? `${s.use}에 쓸 ` : ""}${s.kind} "${s.title}" 만들어 줘.`,
    s.content && end(s.content),
    s.feel && `원하는 느낌: ${end(s.feel)}`,
    s.words.length ? `꼭 들어갈 글: ${s.words.join(" / ")}.` : "",
    s.notes && end(s.notes),
    memo && end(memo),
  ]
    .filter(Boolean)
    .join(" ");
}

/** 대화 전체 → 글 (대표 · 담당자가 읽는 원본) */
export function talkText(talk: readonly BriefLine[]): string {
  return talk.map((l) => `${l.who === "owner" ? "사장님" : "PROMO 매니저"}: ${l.text}`).join("\n");
}

/** 정리 중 주문서를 관리자 목록에 보이는 기간 — 사장님이 맡기기 전에 멈춘 것도 담당자가 보고 먼저 연락할 수 있게 */
export const TALKING_SHOWN_DAYS = 14;

/** 관리자 목록에 넣을 정리 중 주문서: 사장님이 한 번이라도 말했고 최근 것 */
export function talkingShown(b: Pick<Brief, "status" | "talk" | "updatedAt">, now = Date.now()): boolean {
  return b.status === "talking" && b.talk.some((l) => l.who === "owner") && now - Date.parse(b.updatedAt || "0") < TALKING_SHOWN_DAYS * 86_400_000;
}
