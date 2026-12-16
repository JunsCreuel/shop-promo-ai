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

/** 매니저(관리자) 메뉴 */
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin/app-requests", label: "앱 요청", icon: "message", mobile: true },
  { href: "/admin/stats", label: "통계", icon: "chart", mobile: true },
  { href: "/admin/clients", label: "가게 관리", icon: "users", mobile: true },
  { href: "/admin/briefs", label: "제작 요청", icon: "edit", mobile: true },
  { href: "/admin/leads", label: "상담 신청", icon: "edit", mobile: true },
  { href: "/admin/reels", label: "릴스 만들기", icon: "image", mobile: true },
  { href: "/admin/campaign", label: "매장판 만들기", icon: "copy", mobile: true },
  { href: "/admin/members", label: "회원 관리", icon: "users", mobile: true },
  // 예전 수정 사본 정리 (P-016 구조 5-2, 2026-11-28 대표 "웅" = 대표가 직접 누르는 버튼)
  { href: "/admin/design-copies", label: "수정 사본 정리", icon: "copy", mobile: true },
  { href: "/admin/content", label: "화면·AI 데이터", icon: "edit", mobile: true },
  { href: "/admin/references", label: "배너 레퍼런스", icon: "image", mobile: true },
  { href: "/admin/rate", label: "디자인 평가", icon: "check", mobile: true },
  { href: "/admin/lab", label: "포스터 시험", icon: "sparkle", mobile: true },
];

