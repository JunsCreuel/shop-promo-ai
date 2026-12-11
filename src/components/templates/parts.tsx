import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { templateCssVariables } from "@/lib/templates/registry";
import type { LandingView, ViewEvent, ViewPhoto } from "@/lib/templates/view";
import type { CtaLink } from "@/lib/templates/links";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ui/Icon";

/**
 * 세 템플릿이 같이 쓰는 작은 부품 (서버 컴포넌트, 브라우저 자바스크립트 없음).
 * 색은 CSS 변수(--tpl-*)로만 쓴다 → 원장님 브랜드 색이 그대로 들어간다.
 * 크기는 화면 너비가 아니라 "템플릿 상자 너비"(@container)를 기준으로 바뀐다
 * → 대시보드의 휴대폰 미리보기 틀 안에서도 손님 화면과 똑같이 보인다.
 * 모든 글(AI 문구 포함)은 React 가 글자로만 그린다 (HTML 로 넣지 않음).
 */

/** 템플릿 맨 바깥 상자: 색 변수 + 컨테이너 기준 */
export function TemplateRoot({
  view,
  fullPage = false,
  className,
  children,
}: {
  view: LandingView;
  /** 손님 페이지 전체 화면이면 true (최소 높이 = 화면 높이) */
  fullPage?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "@container relative bg-(--tpl-bg) text-(--tpl-ink)",
        fullPage && "min-h-screen",
        className,
      )}
      style={templateCssVariables(view.colors) as CSSProperties}
      data-template={view.designId}
    >
      {children}
    </div>
  );
}

/** 전화기 모양 (공용 아이콘에 없어서 여기서 그림) */
export function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-5 w-5 shrink-0", className)}
      aria-hidden
    >
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

/** 새 창으로 여는 바깥 링크인지 */
function linkProps(cta: Pick<CtaLink, "kind">) {
  return cta.kind === "link" ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

/** 예약 버튼. tone "primary" = 주 색 바탕, "inverse" = 주 색 바탕 위에 놓는 흰 버튼 */
export function CtaButton({
  cta,
  tone = "primary",
  className,
}: {
  cta: CtaLink;
  tone?: "primary" | "inverse";
  className?: string;
}) {
  return (
    <a
      href={cta.href}
      {...linkProps(cta)}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 px-6 text-[16px] font-semibold transition-opacity hover:opacity-90",
        tone === "primary"
          ? "bg-(--tpl-primary) text-(--tpl-on-primary)"
          : "bg-(--tpl-surface) text-(--tpl-ink)",
        className,
      )}
    >
      {cta.kind === "tel" ? <PhoneIcon /> : <Icon name="calendar" className="h-5 w-5" />}
      {cta.label}
      {cta.kind === "link" && <span className="sr-only">(새 창)</span>}
    </a>
  );
}

/** 전화 버튼 (테두리) */
export function PhoneButton({
  phone,
  className,
}: {
  phone: { href: string; display: string };
  className?: string;
}) {
  return (
    <a
      href={phone.href}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 border px-5 text-[16px] font-semibold transition-colors",
        className,
      )}
    >
      <PhoneIcon />
      전화하기
      <span className="sr-only">{phone.display}</span>
    </a>
  );
}

/** 사진 (Storage 사진만 들어옴). 부모 상자에 크기·relative 가 있어야 한다. */
export function TemplatePhoto({
  photo,
  sizes,
  eager = false,
  className,
}: {
  photo: ViewPhoto;
  sizes: string;
  /** 첫 화면 사진이면 true (먼저 불러옴) */
  eager?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={photo.url}
      alt={photo.alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      className={cn("object-cover", className)}
    />
  );
}

/**
 * 사진 크기 안내(sizes). 손님 페이지는 화면 너비 기준, 대시보드 미리보기는 틀 너비(최대 약 880px) 기준.
 * (맞지 않으면 브라우저가 너무 큰 사진을 내려받는다)
 */
export function heroPhotoSizes(fullPage: boolean, framed = false): string {
  if (!fullPage) return "880px";
  return framed ? "(min-width: 768px) 768px, 100vw" : "100vw";
}

/** 사진 모음 */
export function Gallery({
  photos,
  fullPage = true,
  className,
  itemClassName,
}: {
  photos: ViewPhoto[];
  /** false = 대시보드 미리보기 */
  fullPage?: boolean;
  className?: string;
  itemClassName?: string;
}) {
  if (photos.length === 0) return null;
  return (
    <ul className={cn("grid grid-cols-2 gap-2 @2xl:grid-cols-3", className)}>
      {photos.map((photo) => (
        <li
          key={photo.url}
          className={cn("relative aspect-square overflow-hidden bg-(--tpl-line)", itemClassName)}
        >
          <TemplatePhoto
            photo={photo}
            sizes={fullPage ? "(min-width: 768px) 33vw, 50vw" : "300px"}
          />
        </li>
      ))}
    </ul>
  );
}

/** 가격·시간 (데이터에서 바로 표시) */
export function PriceDuration({
  priceText,
  durationText,
  className,
}: {
  priceText: string;
  durationText: string;
  className?: string;
}) {
  if (!priceText && !durationText) return null;
  return (
    <span className={cn("flex shrink-0 flex-col items-end text-right", className)}>
      {priceText && (
        <span className="text-[16px] font-bold whitespace-nowrap text-(--tpl-primary-text)">
          {priceText}
        </span>
      )}
      {durationText && (
        <span className="text-sm whitespace-nowrap text-(--tpl-muted)">{durationText}</span>
      )}
    </span>
  );
}

/** 이벤트 상세 (대상·기간·조건 — 혜택 크기와 조건은 데이터 원문 그대로) */
export function EventDetails({
  event,
  className,
  labelClassName,
}: {
  event: ViewEvent;
  className?: string;
  labelClassName?: string;
}) {
  const rows = [
    { label: "대상", value: event.target },
    { label: "기간", value: event.periodText },
    { label: "조건", value: event.conditions },
  ].filter((r) => r.value);
  if (rows.length === 0) return null;
  return (
    <dl className={cn("space-y-1.5 text-[15px] leading-relaxed", className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex gap-3">
          <dt className={cn("w-10 shrink-0 font-semibold", labelClassName)}>{row.label}</dt>
          <dd className="min-w-0 flex-1">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 자주 묻는 질문 (자바스크립트 없이 열고 닫히는 <details>) */
export function FaqList({
  items,
  className,
  itemClassName,
}: {
  items: LandingView["faq"];
  className?: string;
  itemClassName?: string;
}) {
  return (
    <div className={className}>
      {items.map((item) => (
        <details key={item.question} className={cn("group", itemClassName)}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <Icon
              name="plus"
              className="h-5 w-5 shrink-0 text-(--tpl-muted) transition-transform group-open:rotate-45"
            />
          </summary>
          <p className="pb-4 text-[15px] leading-relaxed text-(--tpl-muted)">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** 오시는 길·영업시간·주차 */
export function InfoRows({
  view,
  className,
  rowClassName,
}: {
  view: LandingView;
  className?: string;
  rowClassName?: string;
}) {
  const { location } = view;
  const rows = [
    { label: "주소", value: location.address },
    { label: "가까운 역", value: location.station },
    { label: "영업시간", value: location.hoursText },
    { label: "주차", value: location.parking },
  ].filter((r) => r.value);
  if (rows.length === 0) return null;
  return (
    <dl className={cn("text-[15px] leading-relaxed", className)}>
      {rows.map((row) => (
        <div key={row.label} className={cn("flex gap-4 py-2.5", rowClassName)}>
          <dt className="w-18 shrink-0 font-semibold">{row.label}</dt>
          <dd className="min-w-0 flex-1 text-(--tpl-muted)">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 네이버 지도 링크 */
export function MapLink({ href, className }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold underline-offset-4 hover:underline",
        className,
      )}
    >
      <Icon name="external" className="h-4 w-4" />
      네이버 지도에서 보기
      <span className="sr-only">(새 창)</span>
    </a>
  );
}

/** 인스타그램 링크 */
export function InstagramLink({
  instagram,
  className,
}: {
  instagram: NonNullable<LandingView["instagram"]>;
  className?: string;
}) {
  return (
    <a
      href={instagram.href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold underline-offset-4 hover:underline",
        className,
      )}
    >
      <Icon name="image" className="h-5 w-5" />
      인스타그램{instagram.handle ? ` @${instagram.handle}` : ""}
      <span className="sr-only">(새 창)</span>
    </a>
  );
}

/**
 * 휴대폰 아래쪽에 붙어 있는 예약 줄. 넓은 화면(@3xl 이상)에서는 숨긴다.
 * 템플릿 상자 안에서만 붙어 있으므로 미리보기 틀 밖으로 나가지 않는다.
 */
export function StickyCta({ view, className }: { view: LandingView; className?: string }) {
  if (!view.cta && !view.phone) return null;
  return (
    <div
      data-sticky-cta
      className={cn(
        "sticky bottom-[var(--tabbar,0px)] z-10 flex gap-2 border-t border-(--tpl-line) bg-(--tpl-surface)/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur @3xl:hidden",
        className,
      )}
    >
      {view.cta && <CtaButton cta={view.cta} className="flex-1 rounded-xl" />}
      {view.phone && (
        <PhoneButton
          phone={view.phone}
          className={cn("rounded-xl border-(--tpl-line) text-(--tpl-ink)", !view.cta && "flex-1")}
        />
      )}
    </div>
  );
}

/** 가게 페이지 맨 아래 */
export function TemplateFooter({ view, className }: { view: LandingView; className?: string }) {
  return (
    <footer className={cn("px-5 py-8 text-center text-sm text-(--tpl-muted)", className)}>
      <p className="font-semibold">{view.shopName}</p>
      {view.location.address && <p className="mt-1">{view.location.address}</p>}
      {view.phone && (
        <p className="mt-1">
          <a href={view.phone.href} className="underline-offset-4 hover:underline">
            {view.phone.display}
          </a>
        </p>
      )}
    </footer>
  );
}
