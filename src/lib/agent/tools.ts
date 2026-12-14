import "server-only";
import { z } from "zod";
import { shopFacts } from "@/lib/app/managerTalk";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import { researchMarket } from "@/lib/auto/research";
import { monthKey } from "@/lib/clients/plan";
import { approvedLine, changeLines, cleanChange } from "@/lib/clients/proofs";
import { BRIEF_OPENER } from "@/lib/clients/briefs";
import { briefFromChat, followProof } from "@/lib/clients/briefStore";
import { decideProof, getClient, getPlan, listProofs } from "@/lib/clients/store";
import { applyShopChange, MEMO_LINE_MAX, MEMO_MAX } from "./store";
import type { AgentTool } from "./types";
import { DraftInput, draftSummary } from "./draft";
import { canDraft, startDraft } from "./draftJob";

/**
 * 두뇌가 부를 수 있는 도구. 지금 있는 가게 데이터 · 시안 · 주문서 · 시세 조사 · 홍보 달력을 그대로 쓴다.
 * 확인(confirm)이 붙은 도구는 두뇌가 불러도 확인 카드만 생기고, 사장님이 누른 뒤에 실행된다.
 * 준비 중(stub) 도구는 자리만 있다: 인스타 · 플레이스 게시.
 */

const tool = <S extends z.ZodType>(t: AgentTool<S>) => t as unknown as AgentTool;

const ShopChangeInput = z.strictObject({
  menu: z
    .array(z.strictObject({ name: z.string().min(1).max(30).describe("가게 메뉴에 있는 이름 그대로"), price: z.number().int().min(100).max(10_000_000).describe("원 단위 정수") }))
    .max(10)
    .optional(),
  phone: z.string().max(20).optional(),
  address: z.string().max(80).optional(),
});

export const AGENT_TOOLS: readonly AgentTool[] = [
  tool({
    name: "get_shop_info",
    description: "이 가게의 지금 정보(이름 · 업종 · 지역 · 전화 · 주소 · 메뉴와 가격 · 대표 색 · 느낌)를 읽는다. 가격 · 전화 · 주소를 말하기 전에 먼저 읽는다.",
    input: z.strictObject({}),
    run: async (_i, ctx) => {
      const c = (await getClient(ctx.client.id)) ?? ctx.client;
      return shopFacts(c) || "등록된 가게 정보가 없어요.";
    },
  }),
  tool({
    name: "propose_shop_change",
    description: "사장님이 말한 가게 정보 변경(메뉴 가격 · 전화 · 주소)을 확인 카드로 올린다. 사장님이 카드에서 누르면 가게 정보에 들어간다. 사장님 말에 있는 값만 넣는다.",
    input: ShopChangeInput,
    confirm: true,
    summary: (i) => `가게 정보 바꾸기: ${changeLines(cleanChange(i) ?? {}).join(", ") || "바꿀 것 없음"}`,
    run: async (i, ctx) => {
      const change = cleanChange(i);
      if (!change) return "바꿀 내용이 없어요.";
      return (await applyShopChange(ctx.client.id, change)) ? `가게 정보를 바꿨어요: ${changeLines(change).join(", ")}` : "가게를 찾지 못해 바꾸지 못했어요.";
    },
  }),
  tool({
    name: "list_drafts",
    description: "사장님께 보낸 시안 목록(최근 것부터)과 상태(sent 확인 대기 · approved 확정 · revise 수정 요청)를 본다.",
    input: z.strictObject({}),
    run: async (_i, ctx) => {
      const rows = await listProofs(ctx.client.id);
      return rows.length ? rows.slice(0, 10).map((p) => `${p.id} · ${p.title} · ${p.stage === "draft" ? "기초 시안" : "완성본"} · ${p.status}${p.note ? ` · ${p.note}` : ""}`).join("\n") : "보낸 시안이 없어요.";
    },
  }),
  tool({
    name: "decide_draft",
    description: "시안에 사장님 답을 적는다. revise 는 고칠 점을 바로 적고, approve(확정)는 되돌릴 수 없어서 확인 카드로 올린다. draftId 는 list_drafts 에서 본 값만.",
    input: z.strictObject({ draftId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/), decision: z.enum(["approve", "revise"]), note: z.string().max(200).describe("revise 일 때 디자이너가 바로 알아볼 고칠 점 한 줄") }),
    confirm: (i) => i.decision === "approve",
    summary: (i) => (i.decision === "approve" ? "보내 드린 시안으로 정해요 (정한 뒤에는 바꿀 수 없어요)" : `시안 수정 요청: ${i.note}`),
    run: async (i, ctx) => {
      const p = await decideProof(ctx.client.id, i.draftId, i.decision === "approve" ? "approved" : "revise", i.note);
      if (!p) return "그 시안을 찾지 못했거나 이미 확정된 시안이에요.";
      await followProof(ctx.client.id, p.id, p.status === "approved" ? "approved" : "revise", i.note).catch(() => null);
      return p.status === "approved" ? approvedLine(p.stage) : `"${p.title}" 시안에 고칠 점을 적었어요.`;
    },
  }),
  tool({
    name: "request_promo",
    description: "홍보물 제작 부탁을 주문서로 남긴다 (PROMO 담당 팀이 보고 시안을 만든다). 무엇을 · 언제 · 어떤 내용인지 사장님 말에서 한 줄로.",
    input: z.strictObject({ what: z.string().min(2).max(120).describe("예: 딸기 라떼 출시 포스터, 12월 15일 출시") }),
    run: async (i, ctx) => {
      await briefFromChat(ctx.client.id, BRIEF_OPENER, i.what, "");
      return `주문서에 남겼어요: ${i.what}`;
    },
  }),
  tool({
    name: "make_draft_now",
    description:
      "홍보물 기초 시안을 지금 바로 한 장 만들어 사장님 앱으로 보낸다 (그림 원가가 들어 확인 카드가 나감). 로고와 마무리는 그 뒤에 디자이너가 한다. 넣을 글을 정확히 채운다: 가격 · 날짜 · 혜택은 사장님이 말했거나 가게 메뉴에 있는 것만. 무엇을 알릴지 모르면 먼저 묻는다. 담당자가 손으로 만들기를 원하면 request_promo.",
    input: DraftInput,
    confirm: true,
    summary: (i) => draftSummary(i),
    when: canDraft,
    run: async (i, ctx) => startDraft(i, ctx),
  }),
  tool({
    name: "post_promo",
    description: "확정한 홍보물을 인스타그램이나 네이버 플레이스에 올린다.",
    input: z.strictObject({ draftId: z.string().max(40), where: z.enum(["instagram", "naver_place"]) }),
    confirm: true,
    stub: true,
    summary: (i) => `${i.where === "instagram" ? "인스타그램" : "네이버 플레이스"}에 올리기`,
    run: async () => "준비 중",
  }),
  tool({
    name: "search_nearby_prices",
    description: "같은 지역 · 같은 업종의 가격과 메뉴 짜임새를 웹에서 조사한다 (한 번에 시간이 걸리고 원가가 든다. 사장님이 시세를 물을 때만). 결과 숫자는 참고값이라 가게 정보나 홍보물에 바로 넣지 않는다.",
    input: z.strictObject({ question: z.string().min(2).max(200) }),
    run: async (i, ctx) => {
      const c = ctx.client;
      const r = await researchMarket({ question: i.question, shop: { name: c.name, category: INDUSTRY_TILES.find((t) => t.id === c.industry)?.label ?? c.industry, address: c.address || c.area } });
      const prices = r.prices.map((p) => `${p.item}: 흔한 값 ${p.typical || "-"}원 (최저 ${p.low || "-"} · 최고 ${p.high || "-"}, ${p.count}곳)`);
      const programs = r.programs.map((p) => `${p.name}: ${p.outline}`);
      return [r.summary, ...prices, ...programs, r.notes && `확인할 점: ${r.notes}`].filter(Boolean).join("\n") || "찾은 것이 없어요.";
    },
  }),
  tool({
    name: "get_promo_calendar",
    description: "이번 달 홍보 달력(제안된 홍보와 상태)을 본다.",
    input: z.strictObject({}),
    run: async (_i, ctx) => {
      const plan = await getPlan(ctx.client.id, monthKey(ctx.now));
      return plan?.items.length ? plan.items.map((p) => `${p.when} · ${p.kind} · ${p.title} · ${p.status}`).join("\n") : "이번 달 홍보 달력이 아직 없어요.";
    },
  }),
  tool({
    name: "remember",
    description: `사장님이 앞으로도 지켜 달라고 한 규칙이나 분명히 말한 취향을 이 가게 메모에 한 줄로 남긴다 (최대 ${MEMO_MAX}줄, 오래된 것부터 밀려남). 짐작은 남기지 않는다.`,
    input: z.strictObject({ note: z.string().min(2).max(MEMO_LINE_MAX) }),
    run: async (i, ctx) => {
      const notes = await ctx.store.memo(ctx.client.id);
      if (notes.includes(i.note)) return "이미 적어 둔 내용이에요.";
      await ctx.store.setMemo(ctx.client.id, [...notes, i.note].slice(-MEMO_MAX));
      return "메모에 남겼어요.";
    },
  }),
];
