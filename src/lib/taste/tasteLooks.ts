import {
  LOOK_INFO,
  WEB_LOOKS,
  WEB_REAL_LOOKS,
  type CustomerLook,
} from "@/components/auto-banner/fullEngine";
import type { Situation } from "@/components/auto-banner/situations";
import { tasteLabel, type ShopTaste, type TasteId } from "./tastes";

/** 바탕이 늘 어두운 디자인 (밝은 배경을 좋아하는 가게에는 추천으로 그리지 않음) */
const DARK_ONLY: ReadonlySet<CustomerLook> = new Set<CustomerLook>(["darktable"]);
const likesLight = (t: ShopTaste) => t.picks.includes("bg-light") || t.picks.includes("like-white");

const WEB = new Set<string>([...WEB_LOOKS, ...WEB_REAL_LOOKS]);
/** 기억할 디자인인가 (웹배너 짜임은 올릴 곳 · 이벤트가 정해서 뺌) */
export const isTasteLook = (v: string): v is CustomerLook =>
  Object.hasOwn(LOOK_INFO, v) && !WEB.has(v);

type Order = {
  /** 이번에 직접 고른 디자인 */ chosen: readonly CustomerLook[];
  /** 이 업종 · 홍보에서 고를 수 있는 디자인 */ choices: readonly CustomerLook[];
  situation?: Pick<Situation, "hero" | "looks">;
};

/** 지난번 받은 디자인을 이번에도 쓰나. 직접 고른 것이 있으면 쓰지 않고, 안내 글 · 사람 소개는 그 홍보에 어울리는 디자인일 때만 */
export function likedLook(t: ShopTaste, o: Order): CustomerLook | null {
  if (!t.look || !o.choices.includes(t.look) || o.chosen.some((l) => o.choices.includes(l)))
    return null;
  const own = o.situation?.hero === "info" || o.situation?.hero === "person";
  if ((own && !o.situation?.looks.includes(t.look)) || (DARK_ONLY.has(t.look) && likesLight(t)))
    return null;
  return t.look;
}

/** 그릴 디자인에 취향을 반영: 첫 칸 = 지난번 받은 디자인, 나머지 칸은 추천 그대로 (늘 다른 디자인도 하나 보이게) */
export function tasteLooks(looks: readonly CustomerLook[], t: ShopTaste, o: Order): CustomerLook[] {
  const liked = likedLook(t, o);
  const out = liked
    ? [liked, ...looks.filter((l) => l !== liked)].slice(0, looks.length)
    : [...looks];
  if (!likesLight(t)) return out;
  return out.map((l) =>
    DARK_ONLY.has(l) && !o.chosen.includes(l)
      ? (o.choices.find((x) => !out.includes(x) && !DARK_ONLY.has(x)) ?? l)
      : l,
  );
}

export type TasteRow = { id: TasteId | "look"; label: string };
/** 화면에 보일 줄 (마이페이지 · 만들 내용 카드) */
export function tasteRows(t: ShopTaste, lookName: (l: CustomerLook) => string): TasteRow[] {
  return [
    ...t.picks.map((id): TasteRow => ({ id, label: tasteLabel(id) })),
    ...(t.look ? [{ id: "look" as const, label: `${lookName(t.look)} 디자인` }] : []),
  ];
}
