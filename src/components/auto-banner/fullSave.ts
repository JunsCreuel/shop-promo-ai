import { DRAFT_SIZES, type DraftAspect, type DraftInput } from "@/components/admin/fullDraft";
import type { Layer } from "../banner-editor/templates";
import type { IndustryId } from "./brief";
import type { SavePayload, SavedDesign } from "./designsClient";
import type { FullJob } from "./FullResults";
import { WISH_MAX } from "./wish";
import { isCustomerLook, type Contact, type CustomerLook, type GridCell } from "./fullEngine";
import { situationById } from "./situations";
import { webPlaceById } from "./webPlaces";

/**
 * 새 홍보물(전체 렌더) 저장·되살리기 (2026-11-19 보안 점검 1번 "데이터 저장 위치"):
 * 4장이 브라우저 메모리에만 있어 새로고침하면 크레딧을 쓴 결과가 사라졌다 → 내 디자인에 4쪽짜리 디자인 하나(mode "full")로.
 * 쪽마다 그림 한 장(서버가 그림을 비공개 저장소에 올리고 주소로 바꿈), 다시 그리기에 필요한 밑그림 글·기법은 meta.full.
 * 사장님 사진은 저장하지 않는다 (다시 열어 다시 그리면 사진 없이 그림).
 */
export const FULL_MODE = "full";

/**
 * ③ 디자인 2개 먼저 (2026-11-24 사용자 "디자인 2개 먼저, 2개는 원할 때"): 4개짜리 주문은 처음에 2칸만 그리고
 * 나머지 2칸은 "디자인 2개 더 받기"를 누를 때 같은 쿠폰으로 그린다 (원래 2개인 무료 체험·안내문은 그대로).
 * 손님이 직접 고르는 디자인도 2개까지 (BriefForm maxLooks) — 고른 2개를 먼저, "2개 더"는 업종 추천으로 채운 나머지.
 */
export const FIRST_DESIGNS = 2;
export function firstShown(total: number): number {
  return Math.min(total, FIRST_DESIGNS);
}
const TICKET_RE = /^[A-Za-z0-9_-]{10,40}$/;

/** 고치기 전 그림 (이 디자인 저장소 주소) · 그 그림을 그린 글 */
export type SlotPrev = { image: string; drawn: string[] | null };

type FullMeta = {
  v: 1;
  looks: CustomerLook[];
  aspect: DraftAspect;
  draft: DraftInput;
  industry: IndustryId | "";
  industryEn: string;
  subject: string;
  focus?: string;
  bigWord: string;
  watermark: boolean;
  shopName: string;
  /** 장마다 "수정"으로 연 편집 디자인 id (2026-11-19) */
  edits?: (string | null)[];
  /** 장마다 고친 모습 그림 주소 (수정 화면 [완료], P-016 구조 4 — 처음 그림은 pages 에 그대로) */
  edited?: (string | null)[];
  /** 장마다 그 그림을 그린 글 (고쳐 그리기, P-018 C13) */
  drawn?: (string[] | null)[];
  /** 장마다 고치기 전 그림 · 그 글 ("이전 그림으로", 2026-12-07 대표 — 수정이 덮어써 되돌릴 수 없던 것) */
  prev?: (SlotPrev | null)[];
  /** 장마다 다른 크기 결과 { 비율: 그림 주소 } (수정 화면 "이 크기로 다시 그리기") */
  sizes?: (Record<string, string> | null)[];
  /** 장마다 두 시안을 합친 칸이면 { 배경 칸, 글자 칸 } (P-024). 합친 칸은 처음 칸들 뒤에 붙는다 */
  merged?: ({ bg: number; text: number } | null)[];
  /** 메뉴 이름·가격 (정보 패널·체크·가격 줄) */
  items?: GridCell[];
  /** 상업 레이아웃 아래 띠의 전화·주소 (2026-11-24) */
  contact?: Contact;
  /** 지금까지 보여 준 칸 수 (③, 없으면 전부) — 나머지는 "디자인 2개 더 받기" */
  shown?: number;
  /** 나머지 칸을 무료로 그릴 쿠폰과 그 기한 (쿠폰은 내 uid 에만 쓰여 저장해도 남이 못 씀) */
  ticket?: string;
  ticketUntil?: number;
  /** 홍보 종류 (2026-12-04 먼저 제안: 이미 만든 홍보는 다시 권하지 않고, 작년 이맘때 것은 "작년처럼") */
  situation?: string;
  /** 디자인 요청 (다시 그릴 때도 그대로) */
  wish?: string;
  /** 웹배너 올릴 곳 id (P-028 C): 서버가 그 크기로 늘린 그림이라 다시 열어도 결과 칸을 그 비율로 */
  place?: string;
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
  const what =
    job.draft.headline
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .join(" ") ||
    situationById(job.situation)?.label ||
    "새 홍보물";
  return `${what} · ${job.shopName || "우리 가게"}`.slice(0, 60);
}

/** 로고 층 이름 (그림 칸의 첫 층 뒤에 붙여 저장소에 올림 — 칸 그림은 늘 layers[0]) */
const LOGO_ID = /^logo-\d$/;

/** 저장된 디자인의 로고 (이 디자인 저장소 주소만, 넣은 차례대로) */
export function savedLogos(pages: { layers: unknown[] }[], id: string): string[] {
  return pages
    .flatMap((p) => p.layers as { id?: unknown; src?: unknown }[])
    .filter(
      (l) =>
        typeof l.id === "string" &&
        LOGO_ID.test(l.id) &&
        typeof l.src === "string" &&
        l.src.startsWith(`/api/designs/${id}/asset/`),
    )
    .map((l) => l.src as string)
    .slice(0, 4);
}

export function fullDesignPayload(
  job: FullJob,
  images: (string | null)[],
  thumb?: string,
): SavePayload {
  const pages = images.map((src) => ({
    background: "#ffffff",
    layers: src ? [imageLayer(src, job.aspect)] : [],
  }));
  // 아래 로고 줄: 그림이 있는 첫 칸의 그림 층 뒤에 (다시 열 때 savedLogos 로 되살림)
  const host = pages.findIndex((p) => p.layers.length > 0);
  if (host >= 0)
    pages[host].layers.push(
      ...(job.logos ?? [])
        .slice(0, 4)
        .map(
          (src, k) =>
            ({ id: `logo-${k}`, kind: "image", src, x: 0, y: 0, width: 1, height: 1 }) as Layer,
        ),
    );
  const meta: FullMeta = {
    v: 1,
    looks: job.looks,
    aspect: job.aspect,
    draft: job.draft,
    industry: job.industry,
    industryEn: job.industryEn,
    subject: job.subject,
    bigWord: job.bigWord,
    watermark: job.watermark,
    shopName: job.shopName,
    ...(job.focus ? { focus: job.focus } : {}),
    ...(job.wish ? { wish: job.wish } : {}),
    ...(job.items?.length ? { items: job.items } : {}),
    ...(job.contact && (job.contact.phone || job.contact.address) ? { contact: job.contact } : {}),
    ...(job.edits?.some(Boolean) ? { edits: job.edits.map((e) => e ?? null) } : {}),
    ...(job.edited?.some(Boolean) ? { edited: job.edited.map((e) => e ?? null) } : {}),
    ...(job.drawn?.some(Boolean) ? { drawn: job.drawn.map((t) => t ?? null) } : {}),
    ...(job.prev?.some(Boolean) ? { prev: job.prev.map((p) => p ?? null) } : {}),
    ...(job.sizes?.some((x) => x && Object.keys(x).length)
      ? { sizes: job.sizes.map((x) => x ?? null) }
      : {}),
    ...(job.merged?.some(Boolean) ? { merged: job.merged.map((x) => x ?? null) } : {}),
    ...(job.shown !== undefined && job.shown < job.looks.length ? { shown: job.shown } : {}),
    ...(job.ticket && job.ticketUntil ? { ticket: job.ticket, ticketUntil: job.ticketUntil } : {}),
    ...(job.place ? { place: job.place } : {}),
    ...(job.situation ? { situation: job.situation } : {}),
  };
  return {
    title: fullTitle(job),
    sizeId: job.sizeId,
    style: "",
    mode: FULL_MODE,
    background: "#ffffff",
    layers: pages[0]?.layers ?? [],
    pages,
    meta: { full: meta },
    ...(thumb ? { thumb } : {}),
  };
}

/** 내 디자인에서 다시 열 때: 저장된 그림과 다시 그리기용 정보 (새 홍보물이 아니면 null) */
export function fullJobFromDesign(
  d: SavedDesign,
  now = Date.now(),
): { job: Omit<FullJob, "id">; saved: (string | null)[] } | null {
  const m = (d.meta as { full?: Partial<FullMeta> } | null | undefined)?.full;
  if (d.mode !== FULL_MODE || !m || !m.draft || !m.aspect || !(m.aspect in DRAFT_SIZES))
    return null;
  const looks = (m.looks ?? []).filter(isCustomerLook);
  const sit = situationById(m.situation);
  const pages = d.pages?.length ? d.pages : [{ background: d.background, layers: d.layers }];
  const saved = pages.map((p) => {
    const l = p.layers[0] as { src?: unknown } | undefined;
    return typeof l?.src === "string" ? l.src : null;
  });
  // 쿠폰은 기한 안일 때만 되살린다 (지난 쿠폰으로 보내면 서버가 크레딧을 받으므로 화면도 크레딧으로 보여 줌)
  const ticket =
    typeof m.ticket === "string" &&
    TICKET_RE.test(m.ticket) &&
    typeof m.ticketUntil === "number" &&
    m.ticketUntil > now
      ? m.ticket
      : null;
  const shown =
    typeof m.shown === "number" &&
    Number.isInteger(m.shown) &&
    m.shown >= 1 &&
    m.shown < saved.length
      ? m.shown
      : undefined;
  return {
    job: {
      ticket,
      ...(ticket ? { ticketUntil: m.ticketUntil } : {}),
      ...(shown !== undefined ? { shown } : {}),
      sizeId: d.sizeId,
      draft: m.draft,
      aspect: m.aspect,
      // 아는 올릴 곳만 (다른 값이면 예전처럼 job.aspect 칸)
      ...(typeof m.place === "string" && webPlaceById(m.place) ? { place: m.place } : {}),
      // 홍보 종류도 되살린다 (다시 저장할 때 사라지지 않게). 사람 소개는 사진을 저장하지 않아 빼 둔다 — 넣으면 서버가 사진이 없다고 수정을 거절함
      ...(sit && !sit.photoRequired ? { situation: sit.id } : {}),
      looks: looks.length
        ? looks
        : (["studio", "free", "now", "real"].slice(0, saved.length) as CustomerLook[]),
      industry: m.industry ?? "",
      industryEn: m.industryEn ?? "",
      subject: m.subject ?? "",
      ...(typeof m.focus === "string" && m.focus ? { focus: m.focus.slice(0, 200) } : {}),
      ...(typeof m.wish === "string" && m.wish ? { wish: m.wish.slice(0, WISH_MAX) } : {}),
      bigWord: m.bigWord ?? "",
      photo: null,
      logos: savedLogos(pages, d.id),
      watermark: Boolean(m.watermark),
      shopName: m.shopName ?? "",
      // 메뉴 이름·가격 글만 (다시 열었을 때 다른 디자인 받기용)
      items: Array.isArray(m.items)
        ? m.items
            .filter((it) => typeof it?.name === "string" && typeof it?.price === "string")
            .slice(0, 6)
            .map((it) => ({ name: it.name.slice(0, 24), price: it.price.slice(0, 14) }))
        : [],
      contact:
        m.contact && typeof m.contact === "object"
          ? {
              phone: String(m.contact.phone ?? "").slice(0, 40),
              address: String(m.contact.address ?? "").slice(0, 40),
            }
          : null,
      designId: d.id,
      hqFreeLeft: d.hqFreeLeft,
      edits: Array.isArray(m.edits)
        ? m.edits.map((e) => (typeof e === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(e) ? e : null))
        : [],
      // 고친 모습은 이 디자인 저장소 주소만 (남의 주소를 끼워 넣지 못하게)
      edited: Array.isArray(m.edited)
        ? m.edited.map((e) =>
            typeof e === "string" && e.startsWith(`/api/designs/${d.id}/asset/`) ? e : null,
          )
        : [],
      // 다른 크기: 이 디자인 저장소 주소 · 아는 비율만
      sizes: Array.isArray(m.sizes)
        ? m.sizes.map((x) =>
            x && typeof x === "object"
              ? Object.fromEntries(
                  Object.entries(x as Record<string, unknown>).filter(
                    ([a, u]) =>
                      /^\d{1,2}:\d{1,2}$/.test(a) &&
                      typeof u === "string" &&
                      u.startsWith(`/api/designs/${d.id}/asset/`),
                  ) as [string, string][],
                )
              : null,
          )
        : [],
      // 합친 칸: 이 디자인 안의 서로 다른 두 칸만
      merged: Array.isArray(m.merged)
        ? m.merged.map((x) =>
            x &&
            typeof x === "object" &&
            Number.isInteger(x.bg) &&
            Number.isInteger(x.text) &&
            x.bg !== x.text &&
            [x.bg, x.text].every((n) => n >= 0 && n < saved.length)
              ? { bg: x.bg, text: x.text }
              : null,
          )
        : [],
      // 이전 그림: 이 디자인 저장소 주소만
      prev: Array.isArray(m.prev)
        ? m.prev.map((p) =>
            p &&
            typeof p === "object" &&
            typeof p.image === "string" &&
            p.image.startsWith(`/api/designs/${d.id}/asset/`)
              ? {
                  image: p.image,
                  drawn:
                    Array.isArray(p.drawn) && p.drawn.every((x) => typeof x === "string")
                      ? p.drawn.slice(0, 18).map((x) => x.slice(0, 40))
                      : null,
                }
              : null,
          )
        : [],
      drawn: Array.isArray(m.drawn)
        ? m.drawn.map((t) =>
            Array.isArray(t) && t.length && t.every((x) => typeof x === "string")
              ? (t as string[]).slice(0, 18).map((x) => x.slice(0, 40))
              : null,
          )
        : [],
    },
    saved,
  };
}
