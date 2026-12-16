import type { Goal } from "./brief";
import type { ReelIndustry } from "./refs";
import type { Role, Source } from "./source";

/** 참고 영상에서 읽은 편집 결정. 파일이 바뀌어도 코드는 고치지 않는다 (작업 폴더의 자료) */
export const BEATS = { first: "첫 화면", change: "첫 변화", reveal: "핵심이 드러남", quiet: "자막이 사라짐", hit: "소리와 동작이 만남", ending: "끝 장면" } as const;
export type BeatKind = keyof typeof BEATS;
export const LIKES = { answerFirst: "핵심을 첫 화면에", tease: "짧게 기대하게 한 뒤 공개", quiet: "자막을 비운 장면", sound: "소리에 맞춘 컷", priceHold: "가격을 오래 보임" } as const;
export const AVOIDS = { longStill: "멈춘 화면을 오래 보임", slowZoom: "느린 확대", doubleText: "제목과 자막이 겹침", hardSell: "과장된 말" } as const;

export type Reference = {
  id: string;
  title: string;
  /** 작업 폴더에 복사한 영상 (없으면 빈 글) */
  file: string;
  link: string;
  thumb: string;
  industry: ReelIndustry | "all";
  goal: Goal | "all";
  addedAt: string;
  length: number;
  /** 화면이 바뀌는 시각들 (잰 값) */
  cuts: number[];
  beats: { at: number; kind: BeatKind; note: string }[];
  likes: (keyof typeof LIKES)[];
  avoids: (keyof typeof AVOIDS)[];
  likeNote: string;
  avoidNote: string;
  /** 이 편집을 쓰려면 있어야 하는 원본 */
  needs: Role[];
};
export const seen = (r: Reference) => Boolean(r.file) && r.length > 0;

export type Rhythm = { used: Reference[]; skipped: { ref: Reference; why: string }[]; tease: Reference | null; answerFirst: Reference | null; quiet: Reference | null; priceHold: Reference | null; sound: Reference | null; firstChange: number | null };

/** 이번 홍보와 원본에 맞는 참고 영상만 골라 편집 결정을 모은다 */
export function rhythmOf(refs: readonly Reference[], brief: { industry: ReelIndustry; goal: Goal }, sources: readonly Source[]): Rhythm {
  const skipped: Rhythm["skipped"] = [];
  const used = refs.filter((r) => {
    const lack = r.needs.filter((n) => !sources.some((s) => s.role === n));
    const why = !seen(r) ? "영상을 보지 못함 (링크만 있음)" : r.industry !== "all" && r.industry !== brief.industry ? "다른 업종" : r.goal !== "all" && r.goal !== brief.goal ? "다른 목적" : lack.length ? "같은 역할을 할 원본이 없음" : "";
    if (why) skipped.push({ ref: r, why });
    return !why;
  });
  const liked = (k: keyof typeof LIKES) => used.find((r) => r.likes.includes(k)) ?? null;
  const firsts = used.map((r) => beatAt(r, "change") ?? r.cuts[0]).filter((n) => n !== undefined).sort((a, b) => a - b);
  return { used, skipped, tease: liked("tease"), answerFirst: liked("answerFirst"), quiet: liked("quiet"), priceHold: liked("priceHold"), sound: liked("sound"), firstChange: firsts.length ? firsts[Math.floor((firsts.length - 1) / 2)] : null };
}
export const beatAt = (r: Reference, kind: BeatKind) => r.beats.find((b) => b.kind === kind)?.at;
