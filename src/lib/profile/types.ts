/**
 * 가게 프로필 (2026-11-22 사용자 결정 15 ② "만들되 모두 선택 입력", 리서치 점검 "가게 정보가 저장되지 않아 만들 때마다 새로 입력").
 * 사장님이 마이페이지에서 직접 저장한 값만 만들기 화면에 미리 채운다 (가입 질문 답은 쓰지 않음 — 11-22 "내 이름이 왜 들어가 있지").
 * 로고·대표 색(브랜드 키트)은 그리는 엔진에 넣는 일이 따로 있어 다음 단계.
 */
export type ShopProfile = { name: string; phone: string; address: string };
export const EMPTY_PROFILE: ShopProfile = { name: "", phone: "", address: "" };
export const PROFILE_MAX = { name: 40, phone: 30, address: 80 } as const;

/** 만들기에서 적은 칸만 덮어쓴다 (빈 칸은 있던 값 그대로, P-018 B11) */
export function mergedProfile(cur: ShopProfile, typed: Partial<ShopProfile>): ShopProfile {
  return {
    name: typed.name || cur.name,
    phone: typed.phone || cur.phone,
    address: typed.address || cur.address,
  };
}
