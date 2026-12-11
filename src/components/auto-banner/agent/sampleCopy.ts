import type { IndustryId } from "../brief";
import { isWideSize, lookImage, type CustomerLook } from "../fullEngine";

/**
 * 그림 속에 가게 고유 정보 없는 칭찬·분위기 줄이 있는 견본 (2026-11-28 대표 "견본 칭찬 줄 있는 건 목록에서 빼", 카피 기준집 3장 "가게 고유 정보 없음").
 * 값 = 걸린 줄 (그림 속 글 그대로). 대표 결정 ① (2026-11-28): 기법은 디자인 목록(휴대폰 아래 판 · PC 오른쪽 패널)에 그대로 두고 이 그림 자리에만 짜임 그림(LookSketch),
 * 상품 칸 견본은 같은 업종의 깨끗한 그림으로 바꾸고 없으면 비율 칸만 (goods.ts goodThumb).
 * 기법 자체는 추천 디자인에서 계속 쓴다 (엔진 · INDUSTRY_LOOKS 는 그대로). 깨끗한 그림이 생기면 그 줄만 지우면 다시 나온다.
 * 판정 근거 = docs/design/copy-audit-2026-11-27.md 1장 · 141~150줄 + 2026-11-28 디자인·UX팀이 목록에 나오는 견본을 모두 열어 봄 (그림 AI 0장).
 * 2026-11-29 P-021: 음식점 6 · 카페 5 · 헬스 2 칸을 지금 엔진으로 다시 그려 이 표에서 뺌 (fullEngine INDUSTRY_LOOK_REFS).
 */
export const PRAISE_SAMPLES: Readonly<Record<string, string>> = {
  // 음식점 기법 견본
  "/create/looks/food/arch.webp": "봄내음 가득한 산채의 향연 · 매일 신선하게 준비하는 건강한 한 끼",
  "/create/looks/food/duotone.webp": "시원하고 진한 바다의 맛",
  "/create/looks/food/pattern.webp": "정성 담은 손맛",
  // 카페 기법 견본
  "/create/looks/cafe/retro.webp": "따뜻한 마음 한 잔 · 달콤한 겨울의 맛",
  "/create/looks/cafe/diner.webp": "달콤한 봄의 맛",
  "/create/looks/cafe/popcollage.webp": "상큼한 봄날의 맛 · 달콤한 휴식",
  "/create/looks/cafe/scrapbook.webp": "달콤한 행복, 봄날의 설렘",
  // 헬스·필라테스 기법 견본
  "/create/looks/fitness/minimal.webp": "내 몸을 위한 고요한 시간",
  // 첫 화면 미리보기 후보를 고르다 찾은 것 (P-020, 목록에는 안 나오던 그림 — 다시 쓰이지 않게)
  "/create/looks/food/studio.webp": "마음을 녹이는 한 그릇",
  "/create/looks/cafe/duotone.webp": "따뜻한 겨울의 맛 · 향긋한 유자의 품",
  "/create/looks/cafe/pattern.webp": "상큼함으로 겨울을 녹여요.",
  "/create/situations/food-price.webp": "추억 속의 맛, 오늘 만나는 따뜻함",
  "/create/situations/cafe-new.webp": "달콤한 겨울의 맛 · 입안 가득 상큼함",
  "/create/goods/web.webp": "상큼한 딸기, 행복한 순간",
  "/create/goods/sns-grooming.webp": "우리 아이를 위한 특별한 하루",
  // 상품 칸 견본
  "/create/situations/food-sale.webp": "깊고 진한 맛의 위로 · 몸과 마음을 녹이는 한 그릇",
  "/create/goods/web-food.webp": "바다의 깊은 맛을 담다 · 뜨끈한 뚝배기 한 그릇",
  "/create/goods/web-cafe.webp": "설레는 첫 딸기, 달콤한 겨울의 시작",
  "/create/goods/sns-food.webp": "깊고 진한 맛의 감동 · 추운 날, 따뜻한 한 끼",
  "/create/goods/sns-fitness.webp": "체계적인 개인 맞춤 지도 · 최고급 운동 시설 완비",
};

/**
 * 그림 속에 문장(새로 나왔어요 · ~해요)이 든 견본 (P-026, 2026-11-29 대표 "포스터에는 문장을 넣지 마" → 팀장 "미리보기 · 홈에서 빼고 다른 깨끗한 견본으로").
 * 값 = 그림 속 문장 그대로 (posterLine isSentence 로 문장인지 시험). 디자인 목록 칸은 짜임 그림, 미리보기 · 홈 · 내 디자인 빈 화면은 다른 견본. 그림 0장.
 */
export const SENTENCE_SAMPLES: Readonly<Record<string, string>> = {
  "/create/looks/food/sticker.webp": "새로 나왔어요",
  "/create/situations/food-new.webp": "새로 나왔어요",
};

const has = (table: Readonly<Record<string, string>>, src: string) =>
  Object.prototype.hasOwnProperty.call(table, src);
/** 문장이 든 견본이 아닌가 (홈 상황 갤러리처럼 칭찬 줄 표와 따로 거를 때) */
export function noSentence(src: string | null | undefined): boolean {
  return !src || !has(SENTENCE_SAMPLES, src);
}
/** 목록에 보여도 되는 견본인가 — 칭찬 줄 · 문장이 없을 때만 (그림이 없으면 짜임 그림이라 해당 없음) */
export function cleanSample(src: string | null | undefined): boolean {
  return !src || (!has(PRAISE_SAMPLES, src) && !has(SENTENCE_SAMPLES, src));
}

/**
 * 웹 광고배너(16:9) 견본: 실제 16:9 로 그린 우리 결과물만 (2026-11-28 대표 "웹배너 사이즈에 맞게 나온 디자인", 포스터 3:4 견본은 쓰지 않음).
 * 키 = "업종:기법". 없으면 16:9 짜임 그림 (LookSketch wide). 지금 깨끗한 16:9 그림은 헬스 "모델 크게" 하나 (web-food · web-cafe 는 칭찬 줄).
 */
const WIDE_SAMPLES: Readonly<Record<string, string>> = {
  "fitness:promohero": "/create/goods/web-fitness.webp",
};

/** 디자인 목록에 보일 견본 그림: 그 업종의 그 기법 그림이 깨끗하면 그 그림, 칭찬 줄이 있거나 없으면 null (짜임 그림). 웹 광고배너는 16:9 견본만 */
export function sampleImage(
  look: CustomerLook,
  industry: IndustryId | "",
  size?: string,
  personal = false,
): string | null {
  // 개인 탭 = 업종 견본(음식점 · 카페 · 헬스)과 관계없음 → 비움 (P-028 2026-12-01 대표 "개인으로 바꾸고 들어갔을 때 관계없는 레퍼런스들은 일단 다 빼") — 짜임 그림만
  if (personal) return null;
  const img = isWideSize(size)
    ? (WIDE_SAMPLES[`${industry}:${look}`] ?? null)
    : lookImage(look, industry);
  return cleanSample(img) ? img : null;
}
