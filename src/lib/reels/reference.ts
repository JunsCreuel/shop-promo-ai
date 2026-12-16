import type { Goal } from "./brief";
import type { ReelIndustry } from "./refs";
import type { Role, Source } from "./source";

/** 참고 영상에서 읽은 편집 결정. 파일이 바뀌어도 코드는 고치지 않는다 (작업 폴더의 자료) */
export const BEATS = { first: "첫 화면", change: "첫 변화", reveal: "핵심 장면", quiet: "자막 없는 구간", hit: "소리에 맞춘 컷", ending: "끝 장면" } as const;
export type BeatKind = keyof typeof BEATS;
export const LIKES = { answerFirst: "첫 화면에 핵심 장면", tease: "핵심 앞에 짧은 예고", quiet: "자막 없는 장면", sound: "소리에 맞춘 컷", priceHold: "가격 길게 표시" } as const;
export const AVOIDS = { longStill: "긴 정지 화면", slowZoom: "느린 확대", doubleText: "제목과 자막 겹침", hardSell: "과장된 말" } as const;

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
/** 영상이 아닌 디자인 사진. 보고 참고만 하고 릴스 편집에는 쓰지 않는다 */
export const isPicture = (r: Pick<Reference, "file">) => /\.(jpe?g|png|webp|gif)$/i.test(r.file);
export const seen = (r: Reference) => Boolean(r.file) && r.length > 0;

export type Rhythm = { used: Reference[]; skipped: { ref: Reference; why: string }[]; tease: Reference | null; answerFirst: Reference | null; quiet: Reference | null; priceHold: Reference | null; sound: Reference | null; firstChange: number | null; noStill: Reference | null; noDouble: Reference | null };

/** 이번 홍보와 원본에 맞는 참고 영상만 골라 편집 결정을 모은다 */
export function rhythmOf(refs: readonly Reference[], brief: { industry: ReelIndustry; goal: Goal }, sources: readonly Source[]): Rhythm {
  const skipped: Rhythm["skipped"] = [];
  const used = refs.filter((r) => {
    const lack = r.needs.filter((n) => !sources.some((s) => s.role === n));
    const why = !seen(r) ? "영상 파일 없음" : r.industry !== "all" && r.industry !== brief.industry ? "다른 업종" : r.goal !== "all" && r.goal !== brief.goal ? "다른 목적" : lack.length ? "맞는 자료 없음" : "";
    if (why) skipped.push({ ref: r, why });
    return !why;
  });
  const liked = (k: keyof typeof LIKES) => used.find((r) => r.likes.includes(k)) ?? null;
  const avoided = (k: keyof typeof AVOIDS) => used.find((r) => r.avoids.includes(k)) ?? null;
  const firsts = used.map((r) => beatAt(r, "change") ?? r.cuts[0]).filter((n) => n !== undefined).sort((a, b) => a - b);
  return { used, skipped, tease: liked("tease"), answerFirst: liked("answerFirst"), quiet: liked("quiet"), priceHold: liked("priceHold"), sound: liked("sound"), noStill: avoided("longStill"), noDouble: avoided("doubleText"), firstChange: firsts.length ? firsts[Math.floor((firsts.length - 1) / 2)] : null };
}
export const beatAt = (r: Reference, kind: BeatKind) => r.beats.find((b) => b.kind === kind)?.at;

/** 참고 영상의 항목마다 이번 편집안에 실제로 들어갔는지. done 이 아니면 담당자가 눈으로 확인할 것 */
export type Effect = { label: string; done: boolean; how: string };
export function effectsOf(r: Reference, rhythm: Rhythm, plans: readonly { cuts: readonly { id: string; texts: readonly unknown[]; motion: string }[] }[]): Effect[] {
  const cut = (id: string) => plans.some((p) => p.cuts.some((c) => c.id === id));
  const like: Record<keyof typeof LIKES, [boolean, string]> = {
    answerFirst: [plans[0]?.cuts[0]?.id === "a-answer", "첫 장면에 핵심"],
    tease: [rhythm.tease === r && cut("a-tease"), "핵심 앞에 짧은 동작"],
    quiet: [plans.some((p) => p.cuts.some((c) => !c.texts.length)), "자막 없는 장면"],
    sound: [false, "음악을 넣은 뒤 박자 맞추기"],
    priceHold: [rhythm.priceHold !== null, "가격 장면 0.6초 길게"],
  };
  const avoid: Record<keyof typeof AVOIDS, [boolean, string]> = {
    longStill: [true, "자막 없는 사진은 0.8초까지"],
    slowZoom: [plans.every((p) => p.cuts.every((c) => c.motion === "none")), "확대 움직임 없음"],
    doubleText: [true, "가격 장면에서 상품 이름 제외"],
    hardSell: [false, "자막 문구 확인"],
  };
  const row = (label: string, [done, how]: [boolean, string]): Effect => ({ label, done, how });
  return [
    ...r.likes.map((k) => row(LIKES[k], like[k])),
    ...r.avoids.map((k) => row(AVOIDS[k], avoid[k])),
    ...[r.likeNote, r.avoidNote].filter((t) => t.trim()).map((t) => row(t.trim(), [false, "적은 메모"])),
  ];
}
