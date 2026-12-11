/**
 * 가게 문서 + 채택 문구 → 템플릿이 그릴 "화면 데이터" (순수 함수).
 *
 * 템플릿 컴포넌트는 Shop 문서를 직접 받지 않고 이 결과(LandingView)만 받는다.
 * 그래서 메모(ownerMemo·managerMemo), 주인 uid, 요금제, 결제 정보가 손님 페이지로 새어 나갈 길이 없다.
 * 숫자(가격·소요 시간·기간·영업시간)는 여기서 데이터로 만들고, AI 문구에는 숫자가 없다.
 */
import type { AdoptedText, LandingContent, Shop, ShopPhoto } from "@/lib/types";
import { PHOTO_KIND_LABELS } from "@/lib/types";
import { formatKoreanDate } from "@/lib/utils/time";
import { formatDuration, formatWon } from "@/lib/utils/won";
import {
  bookingCta,
  displayPhone,
  instagramProfile,
  isAllowedPhotoUrl,
  naverMapSearchUrl,
  telHref,
  type CtaLink,
} from "./links";
import { resolvePublicCopy, type PublicCopy } from "./publicCopy";
import {
  designIdFor,
  resolveTemplateColors,
  type TemplateColors,
  type TemplateDesignId,
} from "./registry";
import {
  buildLandingSlots,
  getLandingTemplate,
  isEventRunning,
  type LandingSlotDef,
} from "./slots";

export interface ViewPhoto {
  url: string;
  alt: string;
}

export interface ViewMenu {
  id: string;
  name: string;
  isSignature: boolean;
  /** "70,000원" (가격이 없으면 "") */
  priceText: string;
  /** "1시간" (없으면 "") */
  durationText: string;
  /** 채택된 메뉴 소개 (없으면 "") */
  intro: string;
}

export interface ViewEvent {
  id: string;
  title: string;
  intro: string;
  benefitText: string;
  conditions: string;
  target: string;
  /** "2026년 10월 1일 ~ 2026년 11월 30일" (없으면 "") */
  periodText: string;
}

export interface LandingView {
  designId: TemplateDesignId;
  colors: TemplateColors;
  shopName: string;
  /** 첫 화면 위 작은 글. 예: "성수동 · 피부관리실" */
  eyebrow: string;
  hero: { headline: string; subcopy: string; photo: ViewPhoto | null };
  /** 예약 버튼 (없으면 null) */
  cta: CtaLink | null;
  /** 가게 대표 전화 (예약 버튼이 이미 같은 전화면 null) */
  phone: { href: string; display: string } | null;
  benefits: Array<{ title: string; desc: string }>;
  recommend: string[];
  menus: ViewMenu[];
  events: ViewEvent[];
  faq: Array<{ question: string; answer: string }>;
  gallery: ViewPhoto[];
  location: {
    guide: string;
    address: string;
    mapUrl: string | null;
    station: string;
    parking: string;
    hoursText: string;
  };
  instagram: { href: string; handle: string } | null;
  closing: string;
  /** 검색·공유 미리보기용 설명 */
  seoDescription: string;
}

export interface BuildViewOptions {
  /** 한국 시간 오늘 "YYYY-MM-DD" (진행 중 이벤트 고르기) */
  today: string;
  /** 사진 주소로 허용할 추가 origin (에뮬레이터). 예: ["http://127.0.0.1:9199/"] */
  extraPhotoOrigins?: string[];
}

/** 가게에서 지금 쓰는 칸 목록 (템플릿 + 메뉴·진행 중 이벤트) */
export function landingSlotsForShop(
  shop: Pick<Shop, "templateId" | "menus" | "events">,
  today: string,
): LandingSlotDef[] {
  return buildLandingSlots(getLandingTemplate(shop.templateId), shop, today);
}

function photoAlt(shop: Pick<Shop, "name">, photo: ShopPhoto): string {
  const note = photo.note.trim();
  if (note) return note;
  return `${shop.name ? `${shop.name} ` : ""}${PHOTO_KIND_LABELS[photo.kind]} 사진`;
}

function periodText(start: string | null, end: string | null): string {
  if (start && end) return `${formatKoreanDate(start)} ~ ${formatKoreanDate(end)}`;
  if (end) return `${formatKoreanDate(end)}까지`;
  if (start) return `${formatKoreanDate(start)}부터`;
  return "";
}

function firstSentence(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function buildLandingView(
  shop: Shop,
  landing: Pick<LandingContent, "slots"> | null,
  options: BuildViewOptions,
): { view: LandingView; publicCopy: PublicCopy } {
  const slotDefs = landingSlotsForShop(shop, options.today);
  const adopted: Record<string, AdoptedText> = landing?.slots ?? {};
  const publicCopy = resolvePublicCopy(slotDefs, adopted);
  const copy = (slotId: string) => publicCopy.texts[slotId] ?? "";

  const designId = designIdFor(shop.templateId);
  const colors = resolveTemplateColors(designId, shop.brandColors);

  // 사진: 우리 Storage 주소만, 순서대로. 첫 화면은 role "hero" 우선
  const photos = [...shop.photos]
    .filter((p) => isAllowedPhotoUrl(p.url, options.extraPhotoOrigins))
    .sort((a, b) => a.order - b.order);
  const heroPhoto = photos.find((p) => p.role === "hero") ?? photos[0] ?? null;
  const gallery = photos.filter((p) => p !== heroPhoto).slice(0, 6);

  // 예약 버튼 + 대표 전화
  const cta = bookingCta(shop, copy("hero.ctaLabel"));
  const shopTel = telHref(shop.phone);
  const phone =
    shopTel && !(cta?.kind === "tel" && cta.href === shopTel)
      ? { href: shopTel, display: displayPhone(shop.phone) }
      : null;

  // 짝 칸 묶기 (번호 순서 그대로)
  const benefits = [1, 2, 3]
    .map((n) => ({ title: copy(`benefit${n}.title`), desc: copy(`benefit${n}.desc`) }))
    .filter((b) => b.title && b.desc);
  const recommend = [1, 2, 3].map((n) => copy(`recommend${n}`)).filter(Boolean);
  const faq = [1, 2, 3, 4, 5]
    .map((n) => ({ question: copy(`faq${n}.question`), answer: copy(`faq${n}.answer`) }))
    .filter((f) => f.question && f.answer);

  const menus: ViewMenu[] = [...shop.menus]
    .sort((a, b) => a.order - b.order)
    .map((m) => ({
      id: m.id,
      name: m.name,
      isSignature: m.isSignature,
      priceText: formatWon(m.price),
      durationText: formatDuration(m.durationMin),
      intro: copy(`menu.${m.id}.intro`),
    }));

  const events: ViewEvent[] = shop.events
    .filter((e) => isEventRunning(e, options.today))
    .map((e) => ({
      id: e.id,
      title: e.title,
      intro: copy(`event.${e.id}.intro`),
      benefitText: e.benefitText,
      conditions: e.conditions,
      target: e.target,
      periodText: periodText(e.startDate, e.endDate),
    }));

  const region = shop.region;
  const eyebrow = [region.neighborhood || region.district, shop.category]
    .filter(Boolean)
    .join(" · ");
  const station = [region.station, region.stationExit].filter(Boolean).join(" ");
  const mapQuery = shop.address || [shop.name, region.neighborhood].filter(Boolean).join(" ");

  const headline = copy("hero.headline") || shop.name;
  const subcopy = copy("hero.subcopy") || shop.tagline;

  const view: LandingView = {
    designId,
    colors,
    shopName: shop.name,
    eyebrow,
    hero: {
      headline,
      subcopy,
      photo: heroPhoto ? { url: heroPhoto.url, alt: photoAlt(shop, heroPhoto) } : null,
    },
    cta,
    phone,
    benefits,
    recommend,
    menus,
    events,
    faq,
    gallery: gallery.map((p) => ({ url: p.url, alt: photoAlt(shop, p) })),
    location: {
      guide: copy("location.guide"),
      address: shop.address,
      mapUrl: naverMapSearchUrl(mapQuery),
      station,
      parking: shop.parking,
      hoursText: shop.hours.text,
    },
    instagram: instagramProfile(shop.instagram),
    closing: copy("closing.line"),
    seoDescription: firstSentence(subcopy || shop.tagline || shop.intro),
  };
  return { view, publicCopy };
}
