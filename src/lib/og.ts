import type { Metadata } from "next";
import { SITE } from "@/config/site";

/**
 * 공유 미리보기 카드 (2026-11-17, AGENT_SYNC P-001: 카카오톡·페이스북에 주소를 붙이면 제목·설명·그림 카드가 뜨게).
 * 그림 = public/og.png (1200×630, 새 첫 화면 제목 + 우리 포스터 3장).
 * 그림 주소는 반드시 https://… 전체 주소여야 해서, 요청마다 그리는 화면(첫 화면)은 요청 주소로 만들고,
 * 미리 그려 두는 화면은 APP_URL 이 있을 때만 그림을 넣는다 (없으면 제목·설명만 — 잘못된 localhost 주소를 넣지 않게).
 */

export const OG_IMAGE = {
  path: "/og.png",
  width: 1200,
  height: 630,
  alt: `${SITE.name} | ${SITE.tagline}`,
};

/** "https://example.com" 처럼 끝의 / 없는 주소에서 공유 카드 정보를 만든다. base 가 없으면 그림을 뺀다 */
export function ogFor(input: {
  title: string;
  description: string;
  base: string | null;
  path?: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const image = input.base ? `${input.base}${OG_IMAGE.path}` : null;
  return {
    openGraph: {
      type: "website",
      siteName: SITE.name,
      locale: "ko_KR",
      title: input.title,
      description: input.description,
      ...(input.base ? { url: `${input.base}${input.path ?? "/"}` } : {}),
      ...(image
        ? {
            images: [
              { url: image, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: OG_IMAGE.alt },
            ],
          }
        : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: input.title,
      description: input.description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

/** 설정된 서비스 주소 (APP_URL). 없거나 http(s) 가 아니면 null */
export function configuredBase(): string | null {
  const v = (process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+$/.test(v) ? v : null;
}

/** 요청 머리글에서 우리 주소. 설정된 APP_URL 이 있으면 그것을 먼저 쓴다 */
export function baseFromHeaders(h: Headers): string | null {
  const configured = configuredBase();
  if (configured) return configured;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null;
  const proto =
    (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() ||
    (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto === "http" ? "http" : "https"}://${host}`;
}
