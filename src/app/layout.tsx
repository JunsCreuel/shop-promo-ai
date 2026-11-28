import type { Metadata, Viewport } from "next";
// Pretendard 글꼴 (npm 패키지에서 직접 제공, 필요한 글자 묶음만 내려받는 방식)
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
// 배너용 글꼴 (OFL). 글자 묶음별로 나뉘어 있어 쓰는 글자만 내려받는다
import "@fontsource/noto-serif-kr/500.css";
import "@fontsource/noto-serif-kr/700.css";
import "@fontsource/noto-serif-kr/800.css";
import "@fontsource/gowun-dodum/400.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/500-italic.css";
// 트렌디 배너용 임팩트 글꼴 (모두 OFL, 상업 사용 가능)
import "@fontsource/black-han-sans/400.css";
import "@fontsource/jua/400.css";
import "@fontsource/do-hyeon/400.css";
// 배너 본문용 (요즘 광고·앱에서 많이 쓰는 고딕, 모두 OFL): SUIT, 원티드 산스. Pretendard 는 위에서 이미 불러옴
import "@sun-typeface/suit/fonts/variable/woff2/SUIT-Variable.css";
import "wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.css";
import localFont from "next/font/local";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { KakaoOut } from "@/components/auth/KakaoOut";
import { SITE } from "@/config/site";
import { configuredBase, ogFor } from "@/lib/og";

// G마켓 산스 (G마켓 무료 글꼴, 파일은 src/app/fonts 에 직접 넣어 둠)
const gmarketSans = localFont({
  src: [
    { path: "./fonts/GmarketSansLight.woff", weight: "300" },
    { path: "./fonts/GmarketSansMedium.woff", weight: "500" },
    { path: "./fonts/GmarketSansBold.woff", weight: "700" },
  ],
  variable: "--font-gmarket",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: SITE.name,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  // 공유 미리보기 카드 (P-001). 미리 그려 두는 화면은 APP_URL 이 있을 때만 그림을 넣는다 (lib/og.ts). 첫 화면은 page.tsx 가 요청 주소로 따로 만든다
  ...ogFor({ title: SITE.name, description: SITE.description, base: configuredBase() }),
  // 아이폰 "홈 화면에 추가": 주소창 없이 앱처럼 열기 (아이콘은 src/app/apple-icon.png)
  appleWebApp: { capable: true, title: "PROMO", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`h-full ${gmarketSans.variable}`}>
      <body className="min-h-full antialiased">
        {/* 카카오톡 안 브라우저면 첫 화면에서 바깥 브라우저로 (P-015: 카톡 안에서 구글 로그인을 시작하면 끊김) */}
        <KakaoOut />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
