import type { MED_LOOKS } from "@/components/admin/fullDraft";

/**
 * 의료 업종 디자인 (2026-12-04 대표 "병원업종도 열어주고 포스터 레퍼런스 학습진행해" — 병원 레퍼런스 세트, 근거 docs/design/reference-techniques.md).
 * 첫 견본(색 바탕 + 글 · 흰 판)은 같은 날 대표 "너무 단순한 피피티같은 느낌 · 좀더 디자인틱한 레퍼런스" → 브랜딩 이미지형(H6)의 원리로 다시 씀:
 * 사진 한 장이 주인공 · 사물을 화보처럼 크게 · 글은 그 여백에 굵기 대비로 (글 뒤에 판을 깔지 않음).
 * 글자 구조는 같은 날 대표 "키워드를 크게 박던지 내용을 넣을거면 가독성있게 구성이되던지 지금 구성하는 방식 자체는 너무 식상" → 낱말 하나(medKeyword)를 화면 가득 + 사진과 겹치게, 안내는 크게 읽히는 줄로.
 * 레퍼런스의 그림 · 문구 · 병원 이름 · 배치는 옮기지 않는다. 진료실 · 몸속 그림은 그리지 않는다 (의료법 — 실제 병원 모습으로 오해) → 주인공은 과목 · 안내에 맞는 사물.
 * 사람 얼굴은 모델 화보(medmodel)에만 (2026-12-04 대표 "사람얼굴 가능해 근데 ai로 생성된 이미지여야하고 어디서 다른 사람 얼굴을 가져오면 안돼"): 얼굴 사진을 넘기지 않고 새로 지어낸 사람, 옆에 "가상인물".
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

/** 주인공 사물: 안내 내용(주차 · 야간 · 명절 · 계절)이 먼저, 그다음 진료 과목. 약 · 주사 · 기구 · 이 모형은 쓰지 않는다 */
const TOPIC_OBJECTS: readonly [RegExp, string][] = [
  [/주차|오시는 길|지하철|버스|출구|parking/i, "a small vintage die-cast toy car without any badge or plate"],
  [/접종|백신|독감/, "a white umbrella with a wooden handle, open, seen from the side"],
  [/검진/, "a fresh green apple cut cleanly in half"],
  [/개원|오픈/, "a white moth orchid in full bloom in a plain ceramic pot"],
  [/야간|저녁|밤/, "a small round opal-glass table lamp, softly lit at dusk"],
];
const SEASON_OBJECTS: readonly [RegExp, string][] = [
  [/설 |설날|구정/, "a satin Korean lucky pouch with a long silk tassel"],
  [/추석|한가위/, "ripe persimmons on a bare branch"],
  [/(^|[^0-9])(12|1|2)월|겨울|성탄|크리스마스|신정|새해|연말/, "a pine branch dusted with fresh snow, with a few small red berries"],
  [/(^|[^0-9])(3|4|5)월|봄|어린이날/, "a branch of pale spring blossom"],
  [/(^|[^0-9])(6|7|8)월|여름/, "a tall glass of ice water with a slice of lime, in hard summer sunlight"],
  [/(^|[^0-9])(9|10|11)월|가을/, "a branch of maple leaves turning red"],
];
const KIND_OBJECTS: readonly [RegExp, string][] = [
  [/치과|교정|임플란트|dental|dentist/i, "a wooden toothbrush with thick white bristles"],
  [/한의|한방|추나|korean medicine|oriental/i, "a dark Korean clay teapot beside a small heap of dried herbs and jujubes"],
  [/소아|어린이|아동|pediatric/i, "a small worn knitted teddy bear"],
  [/동물|수의|veterinar|animal/i, "a calm, healthy dog looking up"],
  [/정형|통증|재활|신경외과|orthop|rehab/i, "a pair of clean white running shoes with loose laces"],
  [/피부과|성형|derma|plastic/i, "a single white camellia beside a smooth wet stone"],
  [/산부인과|여성|obgyn|women/i, "a small bouquet of pale ranunculus"],
  [/안과|eye|ophthalm/i, "a pair of thin round eyeglasses throwing a clear light pattern"],
];
export function medObject(hint: string, situation = ""): string {
  const find = (t: readonly [RegExp, string][]) => t.find(([re]) => re.test(hint))?.[1];
  return find(TOPIC_OBJECTS) ?? (situation === "clinic-holiday" ? find(SEASON_OBJECTS) : undefined) ?? find(KIND_OBJECTS) ?? find(SEASON_OBJECTS) ?? "a white ceramic cup of warm citrus tea on folded linen";
}

/** 그림에 나온 사람이 지어낸 사람이라는 표시 (공정위 추천 · 보증 심사지침 2026-06-01). 넣을 글에 더해 글자 검사가 확인한다 */
export const VIRTUAL_PERSON = "가상인물";
/** 모델 화보에 나오는 사람: 병원을 찾을 법한 평범한 사람. 의사 · 간호사 · 환자 모습은 쓰지 않는다 (전문가로 보이면 부당광고) */
const KIND_PEOPLE: readonly [RegExp, readonly string[]][] = [
  [/치과|교정|임플란트|dental|dentist/i, ["a woman in her thirties with an easy, natural smile, in a cream knit sweater", "a man in his forties laughing softly, in a light blue shirt"]],
  [/한의|한방|추나|korean medicine|oriental/i, ["a woman in her fifties with a few silver strands in tied-back hair, in an ivory linen jacket", "a man in his fifties with a calm look, in a dark green linen shirt"]],
  [/소아|어린이|아동|pediatric/i, ["a young father with a warm smile, in a soft yellow sweater", "a young mother with short hair and a warm smile, in a sky blue cardigan"]],
  [/동물|수의|veterinar|animal/i, ["a young woman with her cheek resting on the head of a calm, healthy dog", "a man in his thirties holding a relaxed cat against his chest"]],
  [/정형|통증|재활|신경외과|orthop|rehab/i, ["a fit man in his sixties with short grey hair, in a light windbreaker, looking ahead", "a woman in her fifties with a ponytail, in a plain running top, looking ahead"]],
  [/피부과|성형|derma|plastic/i, ["a woman in her thirties with bare, natural skin and a few freckles, in a plain camel top", "a man in his thirties with bare, natural skin, in a plain white T-shirt"]],
  [/산부인과|여성|obgyn|women/i, ["a woman in her thirties with loose hair, in a soft rose cardigan", "a woman in her forties with a short bob, in a plum knit"]],
  [/안과|eye|ophthalm/i, ["a woman in her forties with bright open eyes, in thin round glasses", "a man in his sixties with bright open eyes, in a navy knit"]],
];
const GENERAL_PEOPLE = ["a woman in her sixties with short grey hair, smiling with her eyes, in a soft knit sweater", "a man in his forties with a relaxed smile, in a light oxford shirt"] as const;
const medPerson = (hint: string, variant = 0) => {
  const set = KIND_PEOPLE.find(([re]) => re.test(hint))?.[1] ?? GENERAL_PEOPLE;
  return `one Korean person, ${set[Math.abs(variant) % set.length]}`;
};

/** 화면 가득 박는 낱말: 무슨 안내인지 알려 주는 말. from = 그 낱말이 든 넣을 글 (머리글 · 큰 제목 가운데 짧은 쪽) */
const KEYWORDS = /휴진|개원|건강\s?검진|검진|예방\s?접종|접종|주차|오시는\s?길|야간|토요일|일요일|의료진|진료/;
export function medKeyword(texts: readonly string[]): { word: string; from: string } {
  const from = texts.slice(0, 2).filter((t) => KEYWORDS.test(t)).sort((a, b) => a.length - b.length)[0] ?? texts[0] ?? "";
  return { word: from.match(KEYWORDS)?.[0] ?? from.split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? "", from };
}

const DESIGNS: Record<MedLook, (color: string, object: string, keyword: string, headline: string) => string[]> = {
  // 날짜 · 시간은 한 줄로 (첫 견본: 카드를 나란히 놓고 달 · 날 · 요일을 세로로 쪼개면 글자 검사가 "12월 12월 1월"로 읽어 맞게 그린 것도 떨어짐)
  mednotice: (c, o, k) => [
    `Technique: season photograph with a giant word. One real photograph fills the whole poster edge to edge: ${o}, very close and large, entering from the right side and cropped by the edge, with shallow depth of field, in front of a calm out-of-focus background in ${c}.`,
    `${k} stands across the middle in extra-bold white letters so large that the word alone reaches from the left margin to the right margin. Word and photograph share one space: part of the photographed subject reaches in front of the last letter and covers a small corner of it, with a soft shadow, and every letter stays instantly readable.`,
    "Under the giant word the dates stand in white, flush left, one date per row, each date line whole on one single row, bold and large, with a thin white hairline between two rows.",
  ],
  medgrid: (c, o, _k, h) => [
    `Technique: giant timetable. The upper third is one real still-life photograph, edge to edge and up to the top edge of the poster: ${o} on a seamless backdrop in ${c}, lit from one side with a long soft shadow. The lower two thirds are plain warm-white paper. The object is large, stands at the right and reaches well over the line between photograph and paper.`,
    `${h} stands on the photograph at the left, one word per row, in extra-bold white letters of one size, stacked tightly and filling the height of the photograph.`,
    "The information is the hero of the paper and fills it from right under the photograph down to the bottom margin, without any empty area. Each info text is one row of exactly two lines: the first line holds only its day or subject words, once, bold, at the left, with the rest of that line left empty; the second line holds only its hours, in gigantic extra-bold figures that span the paper from the left margin to the right margin. A thin hairline divides the rows. When there are more than three rows, the words and the hours stand side by side instead, as large as they fit. Near-black on the paper; only the one row that differs most from the others is in a deep tone of the main color.",
  ],
  medclean: (c, o) => [
    `Technique: object portrait. One real photograph like a still life in a premium magazine fills the poster: ${o}, alone, large, in the lower middle, on a seamless backdrop in a light, fresh tone of ${c}, soft daylight from a window at the left and a long natural shadow.`,
    "All texts are centered on one axis. The headline stands in the upper third in a refined Korean serif (myeongjo), in a deep tone of the main color, broken into two rows of very large letters whose longer row spans about three quarters of the width. Directly under it, after a short thin hairline, the line with a date, hours or place in a bold gothic at about a third of the headline's size; remaining lines follow right below it, small. Nothing touches the object.",
  ],
  medchart: (c, o, _k, h) => [
    `Technique: wall of letters. The background is one flat, deep, saturated field of ${c}. ${h} is the architecture of the poster: extra-bold white letters, one word per row, each row as large as it can be between the left and right margins, the rows stacked tightly from the top over more than half of the poster.`,
    `One real photographed object, ${o}, cut out cleanly, stands upright in front of this wall at the lower right, seen in a natural three-quarter view with correct proportions, about half as wide as the poster, with a real soft shadow on the letters and the background. Only its top overlaps the lowest row a little, and every letter stays instantly readable.`,
    "The information stands at the lower left beside the object in white, flush left: the most useful line large and bold, the others in regular weight, one per row.",
  ],
  medmodel: (c, o, k) => [
    `Technique: magazine cover. One real photograph fills the whole poster edge to edge: ${o}, from the chest up, very large in the middle, on a seamless backdrop in ${c}, lit by soft daylight from one side like a magazine portrait. Real skin with pores and fine lines, single strands of hair, real fabric: never waxy, plastic or beauty-filtered. Below the shoulders the light falls off softly into the dark tone of the backdrop.`,
    `${k} stands in the upper part like the title of a magazine, in extra-bold white letters that reach from the left margin to the right margin, behind the person: only the top of the hair passes in front of the lower edge of the letters, and every letter stays instantly readable. The face is completely free of letters.`,
    "The information stands across the darkened chest in white, flush left: the most useful line large and bold, the others in regular weight, one per row, with a thin hairline between the first row and the rest.",
  ],
  medprofile: (c) => [
    `Technique: doctor profile. The person from the second image stands large at the right, cut out cleanly, from the waist or chest up, about 70% of the poster's height, in front of one flat field of ${c}; the bottom edge of the figure is cropped by the poster or by the foot band, never floating.`,
    "At the left, flush left in white: the role line small, the person's name enormous in extra-bold letters, then the career lines in light weight with generous spacing. The figure never covers a letter.",
  ],
};

const COMMON = [
  "Style: a campaign poster by a top Korean branding studio, where lettering and photograph are built as one picture. It must never look like a presentation slide, an office document, a form or a stock template.",
  "The photograph looks taken with a camera: natural texture, real light, real shadow. Never a 3D render, CG object, illustration, icon or clip art.",
  "Color: one main color plus white and the natural colors of the photographed object. Letters on the main color or on a dark part of the photograph are white; deep or dark letters stand only on white or very pale areas. No gradient text, no glow.",
  "Typography: a modern Korean gothic in strong contrast of weight. In the headline the topic words are extra-bold and the remaining words of the same headline are light. Letters have no outline, shadow or bevel. Every text is written exactly as given, whole and only once.",
  "The poster is read in two steps: one giant word seen from across the street, then information that is easy to read at arm's length (never tiny, one shared left edge, generous row spacing). Never a middle-sized headline in the top left corner with small lines at the bottom.",
  "Behind the texts there is only the photograph, color or paper described above: no additional boxes, cards, panels, bands or pills.",
  "The clinic name is written only once on the whole poster, small but clearly readable, as a masthead along the top edge like the name line of a magazine, and never again in the information. A phone number or address, when given, stands equally small at the other end of the same line.",
  "No medical crosses, heartbeat lines, stethoscopes, teeth, capsules, stickers, doodles or ribbons.",
  "Never draw body parts or organs, treatment scenes, patients, before/after comparisons, medicine, pills or syringes, and never invent doctors or nurses.",
];

/** hint = 넣을 글 + 업종 설명. photo = 사장님이 올린 병원 사진 (사람 소개가 아닐 때) */
export function medDesign(look: MedLook, o: { texts: readonly string[]; hint: string; situation?: string; variant?: number; photo?: boolean; person?: boolean }): string[] {
  const model = look === "medmodel";
  const { word, from } = medKeyword(o.texts);
  // 낱말은 넣을 글의 한 부분이라 나머지 말을 앞뒤로 이어 읽히게 (글자 검사가 이어 읽은 순서로 대조)
  const keyword = word === from ? `The text "${word}"` : `The word "${word}" of the text "${from}" (the words before it stand in one light row directly above it, the words after it in one light row directly below it, about a third of its size, never beside it; each word of this text is printed only once)`;
  return [
    ...DESIGNS[look](medColor(o.hint, o.variant), o.photo && (model || !o.person) ? "exactly what the second image shows" : model ? medPerson(o.hint, o.variant) : medObject(o.hint, o.situation), keyword, `The headline "${from}" (each of its words printed only once)`),
    ...COMMON,
    model && !o.photo ? `"${VIRTUAL_PERSON}" is a small caption beside the person near the edge of the poster, like a photo credit: small, but clearly readable. It belongs to the photograph, not to the headline or the clinic's information.` : "",
    o.photo && !o.person ? "The second image is a real photograph from this clinic and is the picture of this poster. Show exactly what it shows: never add people, rooms, equipment or signs that are not in it." : "",
  ].filter(Boolean);
}

/** 모델 화보의 사람 (지시문 맨 끝 — 디자인 요청보다 뒤라 이것이 이긴다) */
export const MED_MODEL_RULE =
  "The one person is entirely fictional, invented from nothing: an ordinary face that does not resemble any real person, celebrity, model or influencer. An ordinary visitor in everyday clothes, never a doctor, nurse or patient: no white coat, scrubs, gown, mask, name tag, medical tool, bandage or sign of pain. No other people, not even blurred in the background.";

/** 의료 업종에서 사장님 사진이 없을 때: 지어낸 사람 · 진료실을 그리지 않는다 (환자가 실제 모습으로 오해할 수 있음) */
export const MED_NO_PEOPLE =
  "This is a medical business and no real photo was given: never draw people of any kind (doctors, nurses, staff, patients, hands) and never draw photographic clinic interiors, treatment rooms, beds or medical equipment. The only picture is the photographed object described above.";
