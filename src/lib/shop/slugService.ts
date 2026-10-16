import "server-only";
import { isSlugAvailable } from "@/lib/db";
import { checkSlugRules } from "./fields";
import { numberedSlug, suggestSlugs } from "./slugSuggest";

/**
 * 가게 주소(slug) 확인·추천 (서버 전용). 중복 확인은 slugs 컬렉션을 읽는다.
 */

export interface SlugCheckResult {
  slug: string;
  available: boolean;
  /** 못 쓰는 이유 (쓸 수 있으면 "") */
  message: string;
}

export async function checkSlug(slug: string, myShopId?: string): Promise<SlugCheckResult> {
  const rules = checkSlugRules(slug);
  if (!rules.ok) return { slug, available: false, message: rules.message };
  const available = await isSlugAvailable(slug, myShopId);
  return { slug, available, message: available ? "" : "이미 다른 가게가 쓰고 있는 주소예요." };
}

/** 가게 이름·동네로 만든 후보 중 지금 쓸 수 있는 주소 (최대 3개) */
export async function availableSuggestions(
  input: { name: string; neighborhood?: string },
  myShopId?: string,
): Promise<string[]> {
  const candidates = suggestSlugs(input);
  if (candidates.length === 0) return [];
  const checks = await Promise.all(candidates.map((slug) => isSlugAvailable(slug, myShopId)));
  const free = candidates.filter((_, i) => checks[i]);
  if (free.length > 0) return free.slice(0, 3);

  // 후보가 모두 쓰이고 있으면 첫 후보 뒤에 숫자를 붙여 본다.
  const numbered = [2, 3, 4, 5].map((n) => numberedSlug(candidates[0], n)).filter((s) => checkSlugRules(s).ok);
  const numberedChecks = await Promise.all(numbered.map((slug) => isSlugAvailable(slug, myShopId)));
  return numbered.filter((_, i) => numberedChecks[i]).slice(0, 3);
}
