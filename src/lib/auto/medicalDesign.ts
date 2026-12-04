import type { MED_LOOKS } from "@/components/admin/fullDraft";

/**
 * 의료 업종 디자인 (2026-12-04 대표 "병원업종도 열어주고 포스터 레퍼런스 학습진행해" — 병원 레퍼런스 세트 276장의 짜임 H1~H7, 근거 docs/design/reference-techniques.md).
 * 예전(2026-11-20, 레퍼런스 5장)은 흰 바탕 + 아이콘 칸이라 안내 문서처럼 보였다. 레퍼런스의 원리: 한 가지 색을 넓게 · 굵은 말과 가는 말의 대비 · 날짜와 시간이 두 번째 주인공.
 * 레퍼런스의 그림 · 문구 · 병원 이름 · 배치는 옮기지 않는다. 사람 · 진료실 · 몸속 그림은 그리지 않는다 (의료법 — 실제 병원 모습으로 오해).
 */
export type MedLook = (typeof MED_LOOKS)[number];

/** 진료 과목마다 어울리는 색 (앞 = 첫 시안). 글 · 업종 설명에서 과목을 알아본다 */
const COLORS: readonly [RegExp, readonly string[]][] = [
  [/치과|교정|임플란트|dental|dentist/i, ["clear cobalt blue", "deep teal", "soft sky blue with navy letters"]],
  [/한의|한방|추나|korean medicine|oriental/i, ["deep olive green with warm ivory", "warm terracotta brown with cream", "dark pine green with pale beige"]],
  [/소아|어린이|아동|pediatric/i, ["bright sky blue with a little warm yellow", "fresh mint green with a little warm yellow", "soft coral with cream"]],
  [/동물|수의|veterinar|animal/i, ["fresh teal", "warm coral with cream", "deep green with pale mint"]],
  [/정형|통증|재활|신경외과|orthop|rehab/i, ["deep navy with a little bright cyan", "strong royal blue", "charcoal with pale blue"]],
  [/피부과|성형|derma|plastic/i, ["warm greige with deep brown letters", "soft rose beige with deep wine letters", "deep green with pale ivory"]],
  [/산부인과|여성|obgyn|women/i, ["muted rose pink with deep wine letters", "soft lilac with deep plum letters", "warm coral with cream"]],
];
const GENERAL = ["deep navy", "fresh teal", "deep forest green", "clear sky blue with navy letters"] as const;
export function medColor(hint: string, variant = 0): string {
  const set = COLORS.find(([re]) => re.test(hint))?.[1] ?? GENERAL;
  return set[Math.abs(variant) % set.length];
}

const DESIGNS: Record<MedLook, (color: string) => string[]> = {
  // 날짜는 한 줄로 (2026-12-04 견본: 카드를 나란히 놓고 달 · 날 · 요일을 세로로 쪼개면 글자 검사가 "12월 12월 1월"로 읽어 맞게 그린 것도 떨어짐)
  mednotice: (c) => [
    `Technique: date cards. The background is a real photograph of a smooth matte wall painted in ${c}, evenly lit from one side, nothing else in it. The headline stands at the top, centered, in white, filling the poster's width.`,
    "Below it thick white paper cards are mounted on the wall, one under another, each spanning almost the full width, with a real soft shadow under its edge: one card for each line that holds a date. Inside its card that line is written once, whole and on one single row from left to right: the day figures are enormous and extra-bold, the rest of the row is smaller. Words that say the clinic is closed are in a warm red. Nothing written on a card appears again anywhere else.",
    "The cards fill the middle of the poster evenly. The other lines stand below them in white.",
  ],
  medgrid: (c) => [
    `Technique: opening-hours board. A real photograph, seen straight on: a smooth matte wall painted in ${c}, and one wide white sign board with softly rounded corners mounted on it, soft daylight from one side and a real soft shadow under the board. The headline is painted on the wall above the board in white, flush left and large enough to reach across most of the width.`,
    "On the board each info line is one generous row between hairline rules: the day or subject words at the left in medium weight, the hours at the right in extra-bold figures in a deep tone of the main color, all figures aligned in one column. A line without hours takes a whole row by itself; words that say the clinic is closed are in a warm red. The rows fill the board evenly; no icons on the board.",
  ],
  medclean: (c) => [
    `Technique: quiet daylight notice. The background is one real, bright high-key photograph of a plain smooth wall, almost white with only a light breath of ${c}, with soft morning window light and the blurred shadow of leaves falling across one side, edge to edge, nothing else in the picture. The wall stays clean and fresh, never muddy, brown or yellowish. The headline stands high on the wall, large, filling most of the width, in a deep tone of the same color.`,
    "Below the headline one translucent frosted-glass card, wide and softly lit, holds the info lines (never the clinic name), centered, each on its own row with generous line spacing; the line with a date, hours or place is clearly the largest of them. Plenty of empty wall above and below the card.",
  ],
  medchart: (c) => [
    `Technique: big type with one sign. The background is two large flat areas, ${c} and a lighter tint of it, meeting in one clean curve or diagonal. The headline fills the upper half, flush left, stacked in two or three rows of extra-bold letters.`,
    "One oversized flat pictogram that says the topic (a map pin for directions or parking, a clock for hours, a calendar page without any numbers for closed days) is cropped by the right or lower edge, in a tint only slightly different from its background, so it reads as a shape and not as an icon. The info lines stand in one flush-left column under the headline, all in white, the most useful one in bold and clearly larger, separated only by space.",
  ],
  medframe: (c) => [
    `Technique: framed notice. A thick border of ${c} runs around the whole poster and holds one clean white sheet with softly rounded corners. On the sheet, centered: the headline in the main color, two or three rows of extra-bold letters filling the sheet's width.`,
    "Under it one solid block of the main color holds the most important line (the date, the hours or the place) in large white bold letters, and the remaining lines follow below it in dark gray. The clinic name stands at the foot of the sheet.",
  ],
  medprofile: (c) => [
    `Technique: doctor profile. The person from the second image stands large at the right, cut out cleanly, from the waist or chest up, about 70% of the poster's height, in front of one flat field of ${c}; the bottom edge of the figure is cropped by the poster or by the foot band, never floating.`,
    "At the left, flush left in white: the role line small, the person's name enormous in extra-bold letters, then the career lines in light weight with generous spacing. The figure never covers a letter.",
  ],
};

const COMMON = [
  "Style: a notice made by a top Korean clinic branding studio for its entrance and its Instagram: confident, spacious and exact. It must not look like a presentation slide, an office document or a stock template.",
  "Color: one main color over a large area, and white. Every letter that stands on the main color is white; dark gray or deep letters are used only on white or very pale areas. No second bright color except the warm red named above, no gradient text, no glow.",
  "Typography: a modern Korean gothic in strong contrast of weight. In the headline the topic words are extra-bold and the remaining words of the same headline are light. Dates, hours and places are the second hero and clearly larger than the other info lines. Letters have no outline, shadow or bevel. Every text is written exactly as given, whole and only once.",
  "The clinic name is written only once on the whole poster, at the foot, with the phone number or address beside or under it when one is given.",
  "No icon rows, medical crosses, heartbeat lines, stethoscopes, teeth, capsules, 3D objects, stickers, doodles or ribbons.",
  "Never draw body parts or organs, treatment scenes, patients, before/after comparisons, medicine, pills or syringes, and never invent doctors, nurses or any other people.",
];

/** hint = 넣을 글 + 업종 설명. photo = 사장님이 올린 병원 사진 (사람 소개가 아닐 때) */
export function medDesign(look: MedLook, o: { hint: string; variant?: number; photo?: boolean; person?: boolean }): string[] {
  return [
    ...DESIGNS[look](medColor(o.hint, o.variant)),
    ...COMMON,
    o.photo && !o.person ? "The second image is a real photograph from this clinic. Place it as one large, clean photograph (the upper part of the poster or behind the board or card), showing exactly what it shows: never add people, rooms, equipment or signs that are not in it." : "",
  ].filter(Boolean);
}

/** 의료 업종에서 사장님 사진이 없을 때: 지어낸 사람 · 진료실을 그리지 않는다 (환자가 실제 모습으로 오해할 수 있음) */
export const MED_NO_PEOPLE =
  "This is a medical business and no real photo was given: never draw people of any kind (doctors, nurses, staff, patients, hands) and never draw photographic clinic interiors, treatment rooms, beds or medical equipment. Use only flat color, simple shapes, a plain wall, a blank sign board, plain paper, glass, light and leaf shadows, and the texts.";
