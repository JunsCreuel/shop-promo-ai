import { INDUSTRY_TILES } from "../brief";
import { OPEN_INDUSTRIES } from "../situations";
import { CHAT_GOODS } from "./goods";
import { FIRST_PRICE, SHOWN_PRICE_ITEMS } from "@/lib/credits/plans";

/**
 * 만들기 대화 에이전트 1단계 (2026-12-02 대표 "문답이라는 게 에이전트와 사용자 간의 소통이 가능해야 한다" → "1단계부터 진행해").
 * 사장님이 글을 보낼 때마다 글 AI(/api/auto/understand) 가 칸을 채우는 것과 함께 kind(주문 · 질문 · 잡담)와 짧은 답(reply)을 준다.
 * 이 파일은 서버·화면이 같이 쓰는 순수 부분: 서비스 사실표(답은 이 안에서만) · 답 검사 · 대화 기록 꼴.
 */

/** order = 주문 내용 · 지금 질문의 답 / question = 서비스에 대한 질문 / chat = 인사 · 그 밖의 말 */
export type TalkKind = "order" | "question" | "chat";
export const TALK_KINDS: readonly TalkKind[] = ["order", "question", "chat"];
/** 화면이 서버에 보내는 지난 대화 (최근 것만) */
export type TalkLine = { who: "owner" | "promo"; text: string };
export const TALK_KEEP = 6;
export const REPLY_MAX = 160;

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const label = (id: string) => INDUSTRY_TILES.find((t) => !t.later && (t.members as readonly string[]).includes(id))?.label ?? id;

/** 글 AI 가 답할 때 쓰는 사실 (가격 · 상품 · 업종은 코드의 표에서 — 사이트와 어긋나지 않게) */
export function serviceFacts(): string {
  const goods = CHAT_GOODS.filter((g) => !g.soon).map((g) => `${g.name}(${g.spec})`);
  const soonGoods = CHAT_GOODS.filter((g) => g.soon).map((g) => g.name);
  const open = [...OPEN_INDUSTRIES].map(label);
  const closed = INDUSTRY_TILES.filter((t) => t.later || t.members.every((m) => !OPEN_INDUSTRIES.has(m))).map((t) => t.label);
  const prices = SHOWN_PRICE_ITEMS.map((p) => `${p.name} ${won(p.price)}: ${p.lines.join(", ")}`);
  return [
    "- PROMO 는 동네 가게 홍보물을 만들어 주는 서비스. 사장님이 알릴 내용을 적으면 완성된 홍보물 시안이 나온다 (템플릿을 고치는 도구가 아님).",
    `- 지금 만들 수 있는 것: ${goods.join(", ")}`,
    `- 준비 중인 것: ${soonGoods.join(", ")}`,
    `- 지금 되는 업종: ${open.join(", ")}. 준비 중인 업종: ${closed.join(", ")}`,
    "- 개인(가게 없이)도 웹 배너 · SNS 피드를 만들 수 있다 (화면 맨 위 '개인').",
    "- 한 번 만들면 서로 다른 디자인 시안 2개가 먼저 나오고, '다른 시안 세트 추가제작'으로 2개씩 더 볼 수 있다.",
    "- 시안마다 '문구 수정'(글자 고치기) · '디테일 수정'(말로 부탁하기)이 있다. 입력한 가격 · 날짜를 시안의 글자와 대조해 틀린 시안은 보여 주지 않는다.",
    "- 사장님 상품 · 가게 사진을 올리면 그 사진으로 만든다 (입력창 왼쪽 +).",
    `- 요금(건당, 부가세 포함): ${prices.join(" / ")}. 처음 1건은 ${won(FIRST_PRICE)}.`,
    "- 가입하면 무료 체험 1건(시안 2개, 미리보기 표시가 들어감)으로 먼저 만들어 볼 수 있다. 결제는 아직 준비 중.",
    "- 로그인은 구글 계정으로, '만들기'를 누를 때 한다.",
  ].join("\n");
}

/** 숫자 속 쉼표만 뺀다 (9,000 = 9000) — 띄어쓰기는 숫자를 나누는 자리라 둔다 */
const squash = (s: string) => s.replace(/(\d),(?=\d{3})/g, "$1");
/**
 * 글 AI 의 답 검사 (지어내지 않게): 사장님 글 · 사실표에 없는 숫자, "AI" 같은 말, 너무 긴 답은 버린다 (빈 글 → 화면은 답 없이 다음 질문).
 */
export function checkReply(reply: string, ownerTexts: readonly string[], facts: string): string {
  const r = reply.replace(/\s+/g, " ").trim();
  if (!r || r.length > REPLY_MAX) return "";
  if (/\bAI\b|인공지능|챗봇|GPT|Claude|클로드/i.test(r)) return "";
  const have = new Set(squash([...ownerTexts, facts].join(" ")).match(/\d+/g) ?? []);
  const nums = squash(r).match(/\d+/g) ?? [];
  if (!nums.every((n) => have.has(n))) return "";
  return r;
}
