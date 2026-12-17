/** 작업마다 마지막으로 보던 자리. 작업 내용이 아니라 이 컴퓨터의 화면 상태라 작업 파일에는 적지 않는다 */
export type Stage = "originals" | "reel" | "poster" | "site";
export type Spot = { stage?: Stage; source?: string; t?: number; cut?: string; /** 길이를 바꿀 때 */ fit?: "push" | "keep"; /** 포스터에서 보던 쪽 */ out?: "door" | "sns"; /** 마지막으로 연 사이트 결과물. 만들던 대화면 비운다 */ design?: string; page?: "poster" | "cards" | "blog" };
const KEY = (id: string) => `promo-spot-${id}`;

export function spotOf(id: string): Spot {
  try {
    return (JSON.parse(localStorage.getItem(KEY(id)) ?? "{}") as Spot | null) ?? {};
  } catch {
    return {};
  }
}
export const keepSpot = (id: string, part: Spot) => localStorage.setItem(KEY(id), JSON.stringify({ ...spotOf(id), ...part }));
