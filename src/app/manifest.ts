import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

/**
 * 홈 화면에 추가 (PWA, 2026-10-25 사용자 결정: 앱 출시 대신 웹을 앱처럼).
 * 휴대폰에서 "홈 화면에 추가"하면 주소창 없이 열리고 바로 작업 화면(/create)으로 간다.
 * 서비스 워커(오프라인 저장)는 두지 않는다: 늘 최신 배포를 보여 주려고.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: "PROMO",
    description: SITE.description,
    lang: "ko",
    start_url: "/create",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
