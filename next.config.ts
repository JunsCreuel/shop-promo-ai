import type { NextConfig } from "next";
import { API_CSP, staticSecurityHeaders } from "./src/lib/security/csp";

// 에뮬레이터(내 컴퓨터)에서 돌릴 때만 true. 사진 주소가 127.0.0.1 이라서 이미지 최적화가 막히지 않게 한다.
const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

const nextConfig: NextConfig = {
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
