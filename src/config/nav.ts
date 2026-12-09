/**
 * 화면 이동 메뉴. 경로를 바꾸면 여기 한 곳만 고친다.
 * icon 이름은 src/components/ui/Icon.tsx 의 IconName.
 */
import type { IconName } from "@/components/ui/Icon";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** 휴대폰 아래쪽 메뉴에 보일지 (최대 5개) */
  mobile?: boolean;
  /** 메뉴 옆 숫자 (처리할 것, 0 이면 안 보임) */
  count?: number;
  /** 휴대폰 아래쪽 메뉴에서 쓸 짧은 이름 (없으면 label) */
  shortLabel?: string;
  /** 하위 메뉴 */
  children?: Array<{ href: string; label: string }>;
}

/** 원장님 대시보드 메뉴 */
export const DASHBOARD_NAV: NavItem[] = [
  { href: "/dashboard", label: "홈", icon: "home", mobile: true },
  { href: "/dashboard/shop", label: "가게 정보", icon: "store", mobile: true },
  { href: "/dashboard/design", label: "페이지 문구", icon: "layout", mobile: true },
  { href: "/dashboard/publish", label: "미리보기·공개", icon: "eye" },
  { href: "/dashboard/banners", label: "배너", icon: "image", mobile: true },
  {
    href: "/dashboard/content",
    label: "SNS·플레이스 글",
    shortLabel: "SNS 글",
    icon: "message",
    mobile: true,
    children: [
      { href: "/dashboard/content/instagram", label: "인스타그램" },
      { href: "/dashboard/content/place", label: "네이버 플레이스" },
      { href: "/dashboard/content/events", label: "이벤트 제안" },
      { href: "/dashboard/content/reviews", label: "리뷰 답글" },
    ],
  },
  { href: "/dashboard/billing", label: "요금제·결제", icon: "card" },
  { href: "/dashboard/account", label: "내 계정", icon: "users" },
];

/** 매니저(관리자) 메뉴 */
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin/stats", label: "통계", icon: "chart", mobile: true },
  { href: "/admin/clients", label: "가게 관리", icon: "users", mobile: true },
  { href: "/admin/briefs", label: "제작 요청", icon: "edit", mobile: true },
  { href: "/admin/leads", label: "상담 신청", icon: "edit", mobile: true },
  { href: "/admin/campaign", label: "매장판 만들기", icon: "copy", mobile: true },
  { href: "/admin/members", label: "회원 관리", icon: "users", mobile: true },
  // 예전 수정 사본 정리 (P-016 구조 5-2, 2026-11-28 대표 "웅" = 대표가 직접 누르는 버튼)
  { href: "/admin/design-copies", label: "수정 사본 정리", icon: "copy", mobile: true },
  { href: "/admin", label: "가게 목록", icon: "users", mobile: true },
  { href: "/admin/content", label: "화면·AI 데이터", icon: "edit", mobile: true },
  { href: "/admin/references", label: "배너 레퍼런스", icon: "image", mobile: true },
  { href: "/admin/rate", label: "디자인 평가", icon: "check", mobile: true },
  { href: "/admin/lab", label: "포스터 시험", icon: "sparkle", mobile: true },
];

/** 매니저의 가게 상세 안 메뉴 */
export function adminShopNav(shopId: string): Array<{ href: string; label: string }> {
  return [
    { href: `/admin/shops/${shopId}`, label: "가게 상세" },
    { href: `/admin/shops/${shopId}/visits`, label: "방문 기록" },
    { href: `/admin/shops/${shopId}/monthly`, label: "월간 계획·리포트" },
  ];
}

/** 모든 경로 (문서·테스트용). 각 경로를 맡은 모듈은 docs/ARCHITECTURE.md 표 참고 */
export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  dashboard: "/dashboard",
  shop: "/dashboard/shop",
  design: "/dashboard/design",
  publish: "/dashboard/publish",
  banners: "/dashboard/banners",
  content: "/dashboard/content",
  contentInstagram: "/dashboard/content/instagram",
  contentPlace: "/dashboard/content/place",
  contentEvents: "/dashboard/content/events",
  contentReviews: "/dashboard/content/reviews",
  billing: "/dashboard/billing",
  account: "/dashboard/account",
  resetPassword: "/reset-password",
  privacy: "/privacy",
  terms: "/terms",
  admin: "/admin",
  adminShop: (shopId: string) => `/admin/shops/${shopId}`,
  adminShopVisits: (shopId: string) => `/admin/shops/${shopId}/visits`,
  adminShopMonthly: (shopId: string) => `/admin/shops/${shopId}/monthly`,
  publicShop: (slug: string) => `/s/${slug}`,
} as const;
