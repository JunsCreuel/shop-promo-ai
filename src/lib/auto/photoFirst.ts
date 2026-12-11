import "server-only";
import { meterFal } from "./costMeter";
import { FULL_TEXT_MODEL, sceneRender, type SceneAspect } from "./fullRender";
import { wishScene } from "./wishDraw";
import { foodRealLines, plainFoodSubject } from "./industryDesign";

/**
 * 사진 먼저 (2026-11-25 사용자 "음식 먼저 렌더해서 배경에 넣고 문구를 묻는 단계" → 시험 6칸 중 5칸 첫 시도 통과 → "650크레딧 안에 넣고 만들어 줘").
 * 글자 없는 음식·음료 사진 2장 (각도·배경을 다르게) → 사장님이 하나를 고르면 그 사진이 "사장님 사진"처럼 완성 포스터의 주인공이 된다.
 * 시험에서 본 것: 밥·반찬 같은 주문하지 않은 음식이 붙으면 판매 조건으로 오해 → 설명한 것만.
 */
export const PHOTO_INDUSTRIES = ["food", "cafe"] as const;
export type PhotoIndustry = (typeof PHOTO_INDUSTRIES)[number];

const NO_TEXT =
  " Absolutely no text, letters, numbers, logos, labels, menus, price tags or signs anywhere in the image. No rice bowls, side dishes, extra drinks or any food that is not described, and no toppings or garnish that the description does not name. No people unless described.";

const SCENES: Record<PhotoIndustry, readonly [string, string]> = {
  food: [
    // 2026-11-25 실제 자영업자 "튀김·라멘 국물이 너무 AI 같다": 김·얕은 초점은 AI 티 → 빼고 실사 줄(foodRealLines)을 붙임
    "three-quarter angle on a rustic dark wooden table, warm side light, the whole dish in natural focus, calm empty background in the upper third",
    "overhead top-down view on a deep charcoal stone surface, dramatic warm light, the dish fills the lower two thirds, plain dark space above",
  ],
  cafe: [
    "on a pale stone counter beside a bright window, soft morning light, clean light background with generous empty space in the upper third",
    "against a warm beige plaster wall, low angle, warm late-afternoon sunlight with soft shadows, minimal composition with generous empty space above",
  ],
};

/** 가게 취향이 업종 기본과 반대일 때의 배경 (2026-12-04: 음식점 기본은 어두운 나무 · 돌, 카페 기본은 밝은 창가) */
const TASTE_SCENES: Record<
  PhotoIndustry,
  { ground: "light" | "dark"; scenes: readonly [string, string] }
> = {
  food: {
    ground: "light",
    scenes: [
      "three-quarter angle on a pale wooden table, bright soft daylight from the side, the whole dish in natural focus, plain bright empty background in the upper third",
      "overhead top-down view on a smooth ivory stone surface, bright even daylight, the dish fills the lower two thirds, plain light space above",
    ],
  },
  cafe: {
    ground: "dark",
    scenes: [
      "on a dark walnut counter, one soft warm light from the side, calm deep-toned background with generous empty space in the upper third",
      "against a deep charcoal wall, low angle, warm late-afternoon light with soft shadows, minimal composition with generous empty space above",
    ],
  },
};

/** 사진 한 장 지시문 (variant 0·1 = 각도·배경이 다른 두 장) */
export function photoPrompt(
  industry: PhotoIndustry,
  subject: string,
  variant: 0 | 1,
  ground: "light" | "dark" | null = null,
  wish = "",
): string {
  const plain = industry === "food" ? plainFoodSubject(subject) : subject.trim();
  const what =
    plain ||
    (industry === "cafe"
      ? "the signature drink of a Korean cafe"
      : "the signature dish of a Korean restaurant");
  const kind = industry === "cafe" ? "cafe drink and dessert" : "Korean restaurant food";
  const scenes =
    ground === TASTE_SCENES[industry].ground ? TASTE_SCENES[industry].scenes : SCENES[industry];
  const real = industry === "food" ? ` ${foodRealLines(what).join(" ")}` : "";
  return `Professional commercial ${kind} photograph for a shop poster. The subject: ${what}. (This describes what to photograph, not text to draw.) Make it look delicious and real, ${scenes[variant]}.${real}${wishScene(wish)}${NO_TEXT}`;
}

/** 두 장을 함께 그린다. 실패한 장은 null (둘 다 실패면 부르는 쪽이 쿠폰을 돌려준다) */
export async function renderPhotos(
  industry: PhotoIndustry,
  subject: string,
  aspect: SceneAspect,
  ground: "light" | "dark" | null = null,
  wish = "",
): Promise<(string | null)[]> {
  return Promise.all(
    ([0, 1] as const).map(async (v) => {
      try {
        const image = await sceneRender({
          prompt: photoPrompt(industry, subject, v, ground, wish),
          aspect,
        });
        meterFal(FULL_TEXT_MODEL);
        return image;
      } catch (e) {
        console.warn(
          "[auto/photos] 사진 실패",
          v,
          e instanceof Error ? e.message.slice(0, 80) : "",
        );
        return null;
      }
    }),
  );
}
