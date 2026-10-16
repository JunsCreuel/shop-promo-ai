import type { BannerType } from "@/lib/types";

/**
 * content/banners 문서 안에서 배너 하나를 가리키는 키 (순수 함수).
 * 예: bannerKey("event", "e1") → "event__e1", bannerKey("menuBoard") → "menuBoard__menuBoard"
 */
export function bannerKey(bannerType: BannerType, targetId?: string): string {
  const target = targetId && targetId.length > 0 ? targetId : bannerType;
  return `${bannerType}__${target}`;
}

/** P9 에서 원장님이 "사실이에요"로 확인한 이슈를 기억하는 키. */
export function p9IssueKey(path: string, quote: string): string {
  return `${path}::${quote}`;
}
