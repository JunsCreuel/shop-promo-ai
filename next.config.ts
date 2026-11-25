import type { NextConfig } from "next";
import { API_CSP, staticSecurityHeaders } from "./src/lib/security/csp";

// 에뮬레이터(내 컴퓨터)에서 돌릴 때만 true. 사진 주소가 127.0.0.1 이라서 이미지 최적화가 막히지 않게 한다.
const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

// Firebase App Hosting 은 빌드할 때 웹 앱 설정(FIREBASE_WEBAPP_CONFIG)을 자동으로 넣어 준다.
// 그 값으로 브라우저용 NEXT_PUBLIC_FIREBASE_* 를 채워서, 콘솔에 따로 넣지 않아도 되게 한다.
// (이미 NEXT_PUBLIC_ 값이 있으면 그 값을 쓴다. 이 값들은 공개돼도 되는 로그인용 설정이다.)
function firebaseWebEnv(): Record<string, string> {
  let web: Record<string, string> = {};
  try {
    web = process.env.FIREBASE_WEBAPP_CONFIG ? JSON.parse(process.env.FIREBASE_WEBAPP_CONFIG) : {};
  } catch {
    web = {};
  }
  const pick = (name: string, key: string) => process.env[name] || web[key] || "";
  return {
    NEXT_PUBLIC_FIREBASE_API_KEY: pick("NEXT_PUBLIC_FIREBASE_API_KEY", "apiKey"),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: pick("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "authDomain"),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: pick("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "projectId"),
    NEXT_PUBLIC_FIREBASE_APP_ID: pick("NEXT_PUBLIC_FIREBASE_APP_ID", "appId"),
  };
}

const nextConfig: NextConfig = {
  env: firebaseWebEnv(),
  // Cache Components 는 끈다. 이 서비스는 로그인한 화면이 대부분이라
  // "요청마다 서버에서 그리는" 기본 방식이 이해하기 쉽다. (docs/ARCHITECTURE.md 참고)
  cacheComponents: false,
  // 개발 중 왼쪽 아래 Next.js 표시가 휴대폰 화면의 아래 메뉴를 가려서 끈다.
  devIndicators: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "https", hostname: "storage.googleapis.com" },
      { protocol: "http", hostname: "127.0.0.1", port: "9199" },
      { protocol: "http", hostname: "localhost", port: "9199" },
    ],
    dangerouslyAllowLocalIP: useEmulators,
  },
  // 배너(next/og)용 한글 글꼴 파일을 서버 배포물에 꼭 포함시킨다.
  // 쓰는 굵기(Bold, Regular) 두 개만 넣는다 (전체 9개를 넣으면 약 14MB).
  // pretendard 는 실행할 때 읽으므로 package.json 의 dependencies 에 있어야 한다 (devDependencies 아님).
  outputFileTracingIncludes: {
    "/api/banner/**": [
      "./node_modules/pretendard/dist/public/static/Pretendard-Bold.otf",
      "./node_modules/pretendard/dist/public/static/Pretendard-Regular.otf",
    ],
    // 무료 체험 표시 (lib/auto/freeMark.tsx, 2026-11-25): 배지 글자 · PROMO. 로고
    "/api/auto/full": ["./node_modules/pretendard/dist/public/static/Pretendard-Bold.otf", "./src/app/fonts/GmarketSansBold.woff"],
    "/api/admin/lab": ["./node_modules/pretendard/dist/public/static/Pretendard-Bold.otf", "./src/app/fonts/GmarketSansBold.woff"],
  },
  // 보안 헤더 (모든 응답). 화면의 Content-Security-Policy 는 src/proxy.ts 가 요청마다 붙인다.
  async headers() {
    return [
      { source: "/:path*", headers: staticSecurityHeaders(process.env.NODE_ENV === "production") },
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: API_CSP }] },
    ];
  },
  // 응답에 "X-Powered-By: Next.js" 를 붙이지 않는다 (쓰는 기술을 굳이 알리지 않기)
  poweredByHeader: false,
  // 보안 권고가 있는 버전을 올릴 때 Next.js 업그레이드 도우미가 쓰는 표시 (2026-11-18 16.4.2 → 16.4.6 보안 업그레이드)
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
