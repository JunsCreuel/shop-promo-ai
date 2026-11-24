import { DRAFT_SIZES, type DraftAspect, type DraftInput } from "@/components/admin/fullDraft";
import type { Layer } from "../banner-editor/templates";
import type { IndustryId } from "./brief";
import type { SavePayload, SavedDesign } from "./designsClient";
import type { FullJob } from "./FullResults";
import { isCustomerLook, type CustomerLook, type GridCell } from "./fullEngine";
import { situationById } from "./situations";
import type { CodeJobData } from "@/components/code-looks";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
/** 저장된 코드 템플릿 값 되살리기 (모양이 틀리면 버림) */
function codeOf(v: unknown): CodeJobData | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const extras = o.extras && typeof o.extras === "object" ? Object.fromEntries(Object.entries(o.extras as Record<string, unknown>).filter(([, x]) => typeof x === "string").map(([k, x]) => [k.slice(0, 20), (x as string).slice(0, 400)]).slice(0, 12)) : {};
  return { lines: Array.isArray(o.lines) ? o.lines.filter((x): x is string => typeof x === "string").slice(0, 5).map((x) => x.slice(0, 60)) : [], period: str(o.period, 60), phone: str(o.phone, 30), address: str(o.address, 80), extras };
}

/**
 * 새 홍보물(전체 렌더) 저장·되살리기 (2026-11-19 보안 점검 1번 "데이터 저장 위치"):
 * 4장이 브라우저 메모리에만 있어 새로고침하면 크레딧을 쓴 결과가 사라졌다 → 내 디자인에 4쪽짜리 디자인 하나(mode "full")로.
 * 쪽마다 그림 한 장(서버가 그림을 비공개 저장소에 올리고 주소로 바꿈), 다시 그리기에 필요한 밑그림 글·기법은 meta.full.
 * 사장님 사진은 저장하지 않는다 (다시 열어 다시 그리면 사진 없이 그림).
 */
export const FULL_MODE = "full";

type FullMeta = {
  v: 1;
  looks: CustomerLook[];
  aspect: DraftAspect;
  draft: DraftInput;
  industry: IndustryId | "";
  industryEn: string;
  subject: string;
  bigWord: string;
  noMood: boolean;
  watermark: boolean;
  shopName: string;
  /** 장마다 "수정"으로 연 편집 디자인 id (2026-11-19) */
  edits?: (string | null)[];
  /** 격자 카탈로그 칸 (2026-11-22) */
  items?: GridCell[];
  /** 코드 템플릿 칸 값 (2026-11-22, 다시 열어 다른 색으로 받기용) */
  code?: CodeJobData;
};

function imageLayer(src: string, aspect: DraftAspect): Layer {
  const { width, height } = DRAFT_SIZES[aspect];
  return { id: "full", kind: "image", src, x: 0, y: 0, width, height } as Layer;
}

/**
 * 내 디자인 이름 (2026-11-22 점검 "이름이 전부 '가게 이름 · 새 홍보물'이라 구분이 안 됨"): 무엇을 알렸는지가 보이게.
 * 큰 제목 → 고른 상황 → "새 홍보물" 순서, 뒤에 가게 이름. 크기·날짜는 목록 줄에 따로 나온다.
 */
export function fullTitle(job: Pick<FullJob, "draft" | "situation" | "shopName">): string {
  const what = job.draft.headline.split("\n").map((l) => l.trim()).filter(Boolean).join(" ") || situationById(job.situation)?.label || "새 홍보물";
  return `${what} · ${job.shopName || "우리 가게"}`.slice(0, 60);
}

export function fullDesignPayload(job: FullJob, images: (string | null)[], thumb?: string): SavePayload {
  const pages = images.map((src) => ({ background: "#ffffff", layers: src ? [imageLayer(src, job.aspect)] : [] }));
  const meta: FullMeta = { v: 1, looks: job.looks, aspect: job.aspect, draft: job.draft, industry: job.industry, industryEn: job.industryEn, subject: job.subject, bigWord: job.bigWord, noMood: job.noMood, watermark: job.watermark, shopName: job.shopName, ...(job.items?.length ? { items: job.items } : {}), ...(job.code ? { code: job.code } : {}), ...(job.edits?.some(Boolean) ? { edits: job.edits.map((e) => e ?? null) } : {}) };
  return { title: fullTitle(job), sizeId: job.sizeId, style: "", mode: FULL_MODE, background: "#ffffff", layers: pages[0]?.layers ?? [], pages, meta: { full: meta }, ...(thumb ? { thumb } : {}) };
}

/** 내 디자인에서 다시 열 때: 저장된 그림과 다시 그리기용 정보 (새 홍보물이 아니면 null) */
export function fullJobFromDesign(d: SavedDesign): { job: Omit<FullJob, "id">; saved: (string | null)[] } | null {
  const m = (d.meta as { full?: Partial<FullMeta> } | null | undefined)?.full;
  if (d.mode !== FULL_MODE || !m || !m.draft || !m.aspect || !(m.aspect in DRAFT_SIZES)) return null;
  const looks = (m.looks ?? []).filter(isCustomerLook);
  const pages = d.pages?.length ? d.pages : [{ background: d.background, layers: d.layers }];
  const saved = pages.map((p) => {
    const l = p.layers[0] as { src?: unknown } | undefined;
    return typeof l?.src === "string" ? l.src : null;
  });
  return {
    job: {
      ticket: null,
      sizeId: d.sizeId,
      draft: m.draft,
      aspect: m.aspect,
      looks: looks.length ? looks : ["studio", "free", "now", "real"].slice(0, saved.length) as CustomerLook[],
      industry: m.industry ?? "",
      industryEn: m.industryEn ?? "",
      subject: m.subject ?? "",
      bigWord: m.bigWord ?? "",
      noMood: Boolean(m.noMood),
      photo: null,
      watermark: Boolean(m.watermark),
      shopName: m.shopName ?? "",
      // 격자 카탈로그 칸: 이름·가격 글만 (다시 열었을 때 다른 디자인 받기용)
      items: Array.isArray(m.items) ? m.items.filter((it) => typeof it?.name === "string" && typeof it?.price === "string").slice(0, 6).map((it) => ({ name: it.name.slice(0, 24), price: it.price.slice(0, 14) })) : [],
      code: codeOf(m.code),
      designId: d.id,
      edits: Array.isArray(m.edits) ? m.edits.map((e) => (typeof e === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(e) ? e : null)) : [],
    },
    saved,
  };
}
