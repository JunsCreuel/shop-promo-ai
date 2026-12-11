import type { MED_LOOKS } from "@/components/admin/fullDraft";
import { CAUTION } from "@/components/auto-banner/medicalAd";

/**
 * 의료 업종 디자인 (2026-12-04 대표 병원 레퍼런스 세트 276장, 짜임 docs/design/reference-techniques.md).
 * 같은 날 대표 "병원 포스터 디자인이라기보다는 다른 업종 디자인같아 레퍼런스집을 다시확인하도록해" → 상급 레퍼런스의 네 가지로 다시 씀:
 * 의료 주인공(빛나는 반투명 관절 · 치아 · 눈) · 병원 빛깔 · 안내를 담는 물건(고리 달력 · 벽 안내판) · 가는 선.
 * 글자는 "키워드를 크게 박던지 내용을 넣을거면 가독성있게": 낱말 하나(medKeyword)를 크게, 안내는 크게 읽히는 줄로.
 * 레퍼런스의 그림 · 문구 · 병원 이름 · 배치는 옮기지 않는다. 진료실 · 치료 장면 · 전후 비교 · 지어낸 의료진은 그리지 않는다.
 * 시술 홍보 (2026-12-04 대표 "병원 마케팅 담당자라 생각하고 · 울쎄라 뭐 이런 레퍼런스에 있는 것처럼"): 시술 이름이 가장 큰 글자, 얼굴이나 몸의 부분에 부위 · 특징을 짚는다.
 * 그림에 꼭 보여야 하는 것(focus)은 분석이 홍보마다 정한다 (같은 날 대표 "임플란트는 치아가 보여야겠지? 그런 걸 내가 다 미리 정해놔야 하는 거야?"). 아래 표는 focus 가 없을 때만.
 * 사람 얼굴은 인물 디자인(MED_PEOPLE)에만 (대표 "사람얼굴 가능해 근데 ai로 생성된 이미지여야하고 어디서 다른 사람 얼굴을 가져오면 안돼"): 얼굴 사진을 넘기지 않고 새로 지어낸 사람, 옆에 "가상인물"(virtualPerson.ts).
 */
export type MedLook = (typeof MED_LOOKS)[number];

/** 진료 과목마다 어울리는 색 (앞 = 첫 시안). 글 · 업종 설명에서 과목을 알아본다 */
const COLORS: readonly [RegExp, readonly string[]][] = [
  [
    /치과|교정|임플란트|dental|dentist/i,
    ["clear cobalt blue", "deep teal", "soft sky blue with navy letters"],
  ],
  [
    /한의|한방|추나|korean medicine|oriental/i,
    [
      "deep olive green with warm ivory",
      "warm terracotta brown with cream",
      "dark pine green with pale beige",
    ],
  ],
  [
    /소아|어린이|아동|pediatric/i,
    [
      "bright sky blue with a little warm yellow",
      "fresh mint green with a little warm yellow",
      "soft coral with cream",
    ],
  ],
  [
    /동물|수의|veterinar|animal/i,
    ["fresh teal", "warm coral with cream", "deep green with pale mint"],
  ],
  [
    /정형|통증|재활|신경외과|orthop|rehab/i,
    ["deep navy with a little bright cyan", "strong royal blue", "charcoal with pale blue"],
  ],
  [
    /피부과|성형|derma|plastic/i,
    [
      "warm greige with deep brown letters",
      "soft rose beige with deep wine letters",
      "deep green with pale ivory",
    ],
  ],
  [
    /산부인과|여성|obgyn|women/i,
    [
      "muted rose pink with deep wine letters",
      "soft lilac with deep plum letters",
      "warm coral with cream",
    ],
  ],
];
const GENERAL = [
  "deep navy with luminous blue",
  "fresh teal",
  "clear cobalt blue",
  "clear sky blue with navy letters",
] as const;
export function medColor(hint: string, variant = 0): string {
  const set = COLORS.find(([re]) => re.test(hint))?.[1] ?? GENERAL;
  return set[Math.abs(variant) % set.length];
}

/** 휴진 달력 곁의 작은 계절 소품 */
const SEASONS: readonly [RegExp, string][] = [
  [/설 |설날|구정/, "a satin Korean lucky pouch"],
  [/추석|한가위/, "ripe persimmons on a bare branch"],
  [/(^|[^0-9])(12|1|2)월|겨울|성탄|크리스마스|신정|새해|연말/, "a pine twig dusted with snow"],
  [/(^|[^0-9])(3|4|5)월|봄|어린이날/, "a twig of pale spring blossom"],
  [/(^|[^0-9])(6|7|8)월|여름/, "a fresh green palm leaf"],
  [/(^|[^0-9])(9|10|11)월|가을/, "a twig of red maple leaves"],
];
/** 진료 과목의 주인공: 그 병원이 보는 몸의 부분 (병원 레퍼런스 H1 · H5 상급) */
const SUBJECTS: readonly [RegExp, string][] = [
  [
    /임플란트|implant/i,
    "three neighbouring teeth in the gum in section, the middle one a dental implant: a white crown on a slim titanium screw in the bone",
  ],
  [
    /척추|허리|디스크|목\s*통증|거북목/,
    "a human spine in a gentle natural curve inside a clear outline of the back",
  ],
  [/어깨|오십견|회전근개/, "a human shoulder joint inside a clear outline of the upper arm"],
  [/치과|교정|임플란트|dental|dentist/i, "one healthy human molar tooth with its roots"],
  [
    /한의|한방|추나|korean medicine|oriental/i,
    "the upper back and neck of a human figure as a clear silhouette, with fine golden meridian lines and small points of light along the spine",
  ],
  [
    /소아|어린이|아동|pediatric/i,
    "a pair of small human lungs with a tiny glowing heart between them, in soft friendly tones",
  ],
  [
    /동물|수의|veterinar|animal/i,
    "a standing dog seen from the side as a clear silhouette with its fine skeleton visible inside",
  ],
  [
    /정형|통증|재활|신경외과|orthop|rehab/i,
    "a human knee joint in a slight bend, with the bones visible inside a clear outline of the leg",
  ],
  [
    /피부과|성형|derma|plastic/i,
    "a smooth curve of healthy skin with its fine layers visible in section and one clear drop of water above it",
  ],
  [
    /산부인과|여성|obgyn|women/i,
    "the curve of a pregnant belly as a clear silhouette with a small warm light inside",
  ],
  [
    /이비인후|ent clinic|otolaryng/i,
    "a human ear with the fine spiral of the inner ear visible behind it",
  ],
  [/안과|eye|ophthalm/i, "one giant human eye with a brown iris in extreme detail"],
];
const RENDER =
  "shown as a premium medical visualization: translucent, anatomically correct, finely detailed, lit softly from inside, never toy-like, cartoonish or frightening";
export const medSubject = (hint: string) =>
  `${SUBJECTS.find(([re]) => re.test(hint))?.[1] ?? "the human lungs and heart inside a clear outline of the chest"}, ${RENDER}`;

/** 모델 화보에 나오는 사람: 병원을 찾을 법한 평범한 사람. 의사 · 간호사 · 환자 모습은 쓰지 않는다 (전문가로 보이면 부당광고) */
const KIND_PEOPLE: readonly [RegExp, readonly string[]][] = [
  [
    /치과|교정|임플란트|dental|dentist/i,
    [
      "a woman in her thirties with an easy, natural smile, in a cream knit sweater",
      "a man in his forties laughing softly, in a light blue shirt",
    ],
  ],
  [
    /한의|한방|추나|korean medicine|oriental/i,
    [
      "a woman in her fifties with a few silver strands in tied-back hair, in an ivory linen jacket",
      "a man in his fifties with a calm look, in a dark green linen shirt",
    ],
  ],
  [
    /소아|어린이|아동|pediatric/i,
    [
      "a young father with a warm smile, in a soft yellow sweater",
      "a young mother with short hair and a warm smile, in a sky blue cardigan",
    ],
  ],
  [
    /동물|수의|veterinar|animal/i,
    [
      "a young woman with her cheek resting on the head of a calm, healthy dog",
      "a man in his thirties holding a relaxed cat against his chest",
    ],
  ],
  [
    /정형|통증|재활|신경외과|orthop|rehab/i,
    [
      "a fit man in his sixties with short grey hair, in a light windbreaker, looking ahead",
      "a woman in her fifties with a ponytail, in a plain running top, looking ahead",
    ],
  ],
  [
    /피부과|성형|derma|plastic/i,
    [
      "a woman in her thirties with bare, natural skin and a few freckles, in a plain camel top",
      "a man in his thirties with bare, natural skin, in a plain white T-shirt",
    ],
  ],
  [
    /산부인과|여성|obgyn|women/i,
    [
      "a woman in her thirties with loose hair, in a soft rose cardigan",
      "a woman in her forties with a short bob, in a plum knit",
    ],
  ],
  [
    /안과|eye|ophthalm/i,
    [
      "a woman in her forties with bright open eyes, in thin round glasses",
      "a man in his sixties with bright open eyes, in a navy knit",
    ],
  ],
];
const GENERAL_PEOPLE = [
  "a woman in her sixties with short grey hair, smiling with her eyes, in a soft knit sweater",
  "a man in his forties with a relaxed smile, in a light oxford shirt",
] as const;
const medPerson = (hint: string, variant = 0) => {
  const set = KIND_PEOPLE.find(([re]) => re.test(hint))?.[1] ?? GENERAL_PEOPLE;
  return `one Korean person, ${set[Math.abs(variant) % set.length]}`;
};

/** 시술 홍보의 화보: 그 시술을 받는 부위를 가까이 (지어낸 사람, 시술 장면 · 전후 비교 아님) */
const FOCUS: readonly [RegExp, readonly string[]][] = [
  [
    /치과|교정|임플란트|라미네이트|미백|dental|dentist/i,
    [
      "the lower half of one Korean woman's face in three-quarter view with an easy open smile and natural, healthy teeth",
      "one Korean man in his forties in three-quarter view, laughing softly with natural, healthy teeth",
    ],
  ],
  [
    /안과|라식|라섹|eye|ophthalm/i,
    [
      "one Korean woman's eye and brow from very close, the iris in extreme natural detail",
      "the eyes of one Korean man in his thirties from close up, looking into the light",
    ],
  ],
  [
    /정형|통증|재활|도수|관절|orthop|rehab/i,
    [
      "one fit Korean person in their fifties in plain running clothes, seen from the side in an easy stride, cropped from the waist to the feet, the front knee in the middle",
      "one Korean person in their forties in a plain fitted top seen from behind, the shoulders and back relaxed",
    ],
  ],
  [
    /한의|한방|추나|korean medicine|oriental/i,
    [
      "the neck and shoulders of one Korean woman with tied-up hair, seen from behind at three-quarter view, in a plain linen top",
      "one Korean man in his fifties in a linen shirt with closed eyes and relaxed shoulders",
    ],
  ],
  [
    /피부과|성형|리프팅|토닝|레이저|derma|plastic/i,
    [
      "the face and neck of one Korean woman in her thirties in three-quarter view, hair tied back, looking calmly past the camera",
      "the face of one Korean woman in her forties turned almost to profile, hair loosely back, eyes calmly open, one hand resting lightly at her neck",
    ],
  ],
];
const medFocus = (hint: string, variant = 0) => {
  const set = FOCUS.find(([re]) => re.test(hint))?.[1];
  return set
    ? set[Math.abs(variant) % set.length]
    : `${medPerson(hint, variant)}, from the chest up`;
};
/** 지어낸 사람이 나오는 디자인 */
export const MED_PEOPLE: ReadonlySet<string> = new Set(["medmodel", "medface", "medframe"]);

/** 시술 홍보의 가장 큰 글자 = 시술 이름 (뒤에 붙은 진료 · 시술 같은 말은 작게) */
export function treatmentKeyword(texts: readonly string[]): { word: string; from: string } {
  const from = texts[0] ?? "";
  return {
    word: from.replace(/\s+(?:시술|치료|진료|관리|클리닉|안내|상담|센터)$/, "") || from,
    from,
  };
}
const PHONE = /^0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}$/;

/** 화면 가득 박는 낱말: 무슨 안내인지 알려 주는 말. from = 그 낱말이 든 넣을 글 (머리글 · 큰 제목 가운데 짧은 쪽) */
const KEYWORDS =
  /휴진|개원|건강\s?검진|검진|예방\s?접종|접종|주차|오시는\s?길|야간|토요일|일요일|의료진|진료/;
export function medKeyword(texts: readonly string[]): { word: string; from: string } {
  const from =
    texts
      .slice(0, 2)
      .filter((t) => KEYWORDS.test(t))
      .sort((a, b) => a.length - b.length)[0] ??
    texts[0] ??
    "";
  return {
    word:
      from.match(KEYWORDS)?.[0] ?? from.split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? "",
    from,
  };
}

/** 낱말 앞뒤 말의 자리. "위 · 아래"만 적으면 그림 AI 가 뒤의 말을 위에 올려서(2026-12-04 "예약 접수" 위 → "건강검진") 실제 말을 짚어 준다 */
export function keywordRows(word: string, from: string, model: boolean): string {
  const at = from.indexOf(word);
  const before = at < 0 ? "" : from.slice(0, at).trim();
  const after = at < 0 ? "" : from.slice(at + word.length).trim();
  if (!before && !after) return `The text "${word}"`;
  const where = [
    before && `"${before}" stands in one light row directly above "${word}"`,
    after &&
      `"${after}" stands directly below "${word}", never above it${model ? ", split to the left and right of the person's head if the head is in the way" : ", in one light row"}`,
  ].filter(Boolean);
  return `The word "${word}" of the text "${from}" (read from top to bottom the poster says "${from}": ${where.join("; ")}; about a third of its size, each word printed only once)`;
}

/** 병원 이름 (큰 제목 뒤의 글 가운데 "○○ 치과" 꼴) — 그림 AI 가 머리글과 안내 줄에 두 번 적지 않게 집어 준다 */
const CLINIC_NAME = /(?:병원|의원|치과|[가-힣]과|클리닉|센터|약국)$/;
export const clinicName = (texts: readonly string[]) =>
  texts
    .slice(1)
    .filter((t) => CLINIC_NAME.test(t.trim()) && !/[·,]/.test(t))
    .at(-1) ?? "";

type Parts = {
  /** 색 */ c: string;
  /** 주인공 */ o: string;
  /** 화면 가득 박는 낱말 */ k: string;
  /** 큰 제목 전체 */ h: string;
  /** 계절 소품 */ season: string;
  /** 안내판 · 달력 뒤 배경 (사장님 사진이 있으면 그 사진) */ back: string;
  /** 시술 홍보 (작은 글은 treatmentText 가 맡는다) */ treat: boolean;
};
const DESIGNS: Record<MedLook, (p: Parts) => string[]> = {
  mednotice: ({ c, k, season, back }) => [
    `Technique: calendar notice. The background is ${back}. The hero is one large leaf of a wall calendar: real white paper with two metal binding rings at the top and a solid band in a deep tone of ${c} along its upper edge, seen straight on with a soft real shadow. It is almost as wide as the poster and fills its lower two thirds.${season ? ` ${season} lies small at one lower corner of the leaf.` : ""}`,
    `${k} stands above the calendar, centered, in extra-bold letters in a deep tone of the main color, so large that the word alone is as wide as the calendar.`,
    "The dates are printed on the leaf as its only content: one date per row, each date line whole on one single row, its day figures gigantic, with a thin hairline between two rows. There is no grid of days and no other number on the leaf.",
  ],
  medgrid: ({ c, h, back }) => [
    `Technique: clinic sign. One real photograph: a white enamel sign board with rounded corners hangs from a small steel pin by a thin cord, in front of ${back}, seen straight on in clean daylight with a soft real shadow. The board is almost as wide as the poster and fills most of its height.`,
    `${h} is printed at the top of the board, very large, extra-bold, in a deep tone of ${c}, in one or two rows.`,
    "Under it the information fills the rest of the board as a timetable made to be read from a distance: one row per info text, the day or subject words bold at the left, the hours in the same row as large extra-bold figures aligned in one right column, a thin hairline between the rows and equal row heights. Near-black; only the one row that differs most from the others is in the main color. No word is printed twice.",
  ],
  medchart: ({ c, o, k, treat }) => [
    `Technique: medical visual. The background is a smooth clinical gradient of ${c}, deep at the left and luminous behind the subject. The hero is ${o}: very large, entering from the right edge and reaching from the top to the bottom of the right half, with two fine concentric hairline rings around its brightest point.`,
    `${k} stands at the left in extra-bold white letters, gigantic: about three fifths of the poster's width, broken into rows of two letters when it has four or more, with the subject partly behind it. One thin white line runs from the headline to the brightest point of the subject.`,
    treat
      ? ""
      : "The information stands under the headline in white, flush left: the most useful line large and bold, the others in regular weight, one per row.",
  ],
  medmodel: ({ c, o, k, treat }) => [
    `Technique: health portrait. One real photograph fills the whole poster edge to edge: ${o}, very large in the middle, in front of a smooth clinical gradient in a clear, fresh tone of ${c} that becomes luminous around the person, in clean bright daylight. Real skin with pores and fine lines, single strands of hair, real fabric: never waxy, plastic or beauty-filtered. Toward the bottom the picture sinks softly into the deep tone of the same color.`,
    "Fine white technical lines make it medical: a thin frame line with rounded corners a little inside the poster's edge, open where the person stands, and two fine concentric rings behind the person's head. No line, ring or sign lies on the person.",
    `${k} stands in the upper part in extra-bold white letters that reach from the left margin to the right margin, behind the person: only the top of the hair passes in front of the lower edge of the letters, and every letter stays instantly readable. The face is completely free of letters and lines.`,
    treat
      ? ""
      : "The information stands in the lower part in white, flush left: the most useful line large and bold, the others in regular weight, one per row, with a thin hairline between the first row and the rest.",
  ],
  medface: ({ c, o, k }) => [
    `Technique: treatment portrait. One real photograph fills the poster edge to edge like the campaign of a premium Korean clinic: ${o}, very large, placed a little to the right, in front of a seamless backdrop in a light, fresh tone of ${c}, in soft clean studio daylight. Real skin with visible pores, fine hairs and natural highlights: never waxy, plastic or retouched. Toward the bottom the picture sinks softly into a deeper tone of the same color.`,
    `${k} stands in the lower part, flush left, in extra-bold white letters, gigantic: it spans from the left margin to the right margin, in one row or in two rows broken between words.`,
    "The eyes, nose and mouth stay free of letters and lines.",
  ],
  medframe: ({ c, o, k }) => [
    `Technique: treatment editorial. One real photograph fills the poster edge to edge like the opening page of a fashion magazine: ${o}, very large at the right and cropped by the right edge, in front of a seamless backdrop in a deep, rich tone of ${c}. One narrow, soft beam of window light falls diagonally across the backdrop and the skin; the left half stays calm and deep. Real skin with visible pores and fine hairs: never waxy, plastic or retouched.`,
    `${k} stands at the left in the upper half in white letters, gigantic, flush left, one word per row and all rows equally tall: the first row extra-bold, the last row in a thin weight. The longest row reaches over the backdrop to the person's hair or shoulder, never onto the face.`,
  ],
  medclean: ({ c, o }) => [
    `Technique: object portrait. One real photograph like a still life in a premium magazine fills the poster: ${o}, alone, large, in the lower middle, on a seamless backdrop in a light, fresh tone of ${c}, soft daylight from a window at the left and a long natural shadow.`,
    "All texts are centered on one axis. The headline stands in the upper third in a refined Korean serif (myeongjo), in a deep tone of the main color, broken into two rows of very large letters whose longer row spans about three quarters of the width. Directly under it, after a short thin hairline, the line with a date, hours or place in a bold gothic at about a third of the headline's size; remaining lines follow right below it, small. Nothing touches the object.",
  ],
  medprofile: ({ c }) => [
    `Technique: doctor profile. The person from the second image stands large at the right, cut out cleanly, from the waist or chest up, about 70% of the poster's height, in front of one flat field of ${c}; the bottom edge of the figure is cropped by the poster or by the foot band, never floating.`,
    "At the left, flush left in white: the role line small, the person's name enormous in extra-bold letters, then the career lines in light weight with generous spacing. The figure never covers a letter.",
  ],
};

const COMMON = [
  "Style: a poster by a top Korean hospital branding studio, recognizable as a hospital at the first glance: clean clinical light, precise fine lines, calm and trustworthy. It must never look like a shop poster, a presentation slide, an office document or a stock template.",
  "Color: one main color with its lighter and deeper tones, plus white. White letters stand on deep areas, deep letters on white or pale areas, always with strong contrast.",
  "Typography: a modern Korean gothic in strong contrast of weight. In the headline the topic words are extra-bold and the remaining words of the same headline are light. Letters have no outline, shadow, bevel or glow. Every text is written exactly as given, whole and only once.",
  "The clinic name is written only once on the whole poster, small but clearly readable, like a hospital logo along the top edge, with a tiny plain plus emblem in the main color or white directly before it (never a red cross). A phone number or address, when given, stands equally small at the other end of the same line.",
  "No stickers, doodles, ribbons, speech bubbles or filled clip-art icons.",
  "Never draw blood, wounds, needles, surgery, treatment scenes, patients in pain, before/after comparisons, pills or syringes, and never invent doctors or nurses.",
];

const TWO_STEPS =
  "The poster is read in two steps: one giant word seen from across the street, then information that is easy to read at arm's length (never tiny, one shared left edge, generous row spacing).";

/** 항목이 놓이는 자리 (디자인마다). 설명은 늘 이름 아래 작은 한 줄 */
const DETAIL_PLACE: Partial<Record<MedLook, string>> = {
  medface:
    "The items are annotations in the photograph: each stands in the free backdrop at the left, all on one left edge with wide gaps between them, and one hairline with a tiny ring at its end leads from the item to the place on the person it names. No icons, boxes, pills or cards.",
  medframe:
    "The items form one column in the lower left, flush left, with wide gaps between them. No icons, boxes or cards: only type and space.",
};
const DETAIL_LIST =
  "The items form one column in the lower left, flush left, with wide gaps between them. Left of each item stands one fine line icon of the real thing it names (a dental crown is a tooth, never a king's crown): a single thin white stroke, no fill, no circle or tile behind it, all icons the same size and stroke, about as tall as the item's two rows.";

/**
 * 시술 홍보의 작은 글 (2026-12-04 대표 "부가적인 설명부분이 너무 부제목처럼 · 레퍼런스집 다시 확인해서"):
 * 병원 레퍼런스의 세 단계 = 큰 시술 이름 → 뚝 떨어진 얇고 작은 본문 → 항목마다 작은 굵은 이름 + 더 작은 설명 한 줄.
 * 이름 · 설명을 실제 글로 짚어 준다. 안내 줄을 크게 늘어놓지 않는다.
 */
function treatmentText(
  look: MedLook,
  info: readonly string[],
  details: readonly (readonly [string, string])[],
): string[] {
  const q = (t: string) => `"${t}"`;
  const inPair = new Set(details.flat());
  const first = details.length ? info.indexOf(details[0][0]) : 0;
  const lead = info.slice(0, Math.max(first, 0)).join(" ");
  const others = info.slice(Math.max(first, 0)).filter((t) => !inPair.has(t));
  return [
    "Only the treatment name is large. Everything else is small, quiet text like the body copy of a magazine page, never a second headline: no line of it is wider than half of the poster or taller than a seventh of the headline's letters. There is clear empty space between the headline and the small text.",
    lead
      ? `${q(lead)} is the body copy: thin weight, small, in two short rows with open line spacing, ${look === "medmodel" ? "in the lower left, far below the headline" : "under the headline and well apart from it"}, with one short thin line above it.`
      : "",
    details.length
      ? `Then come ${details.length} items. Each item is two rows: its name small and bold, and directly under the name its description in one single row, thin and a little smaller: ${details.map(([a, b]) => `name ${q(a)}, description ${q(b)}`).join("; ")}. ${DETAIL_PLACE[look] ?? DETAIL_LIST} The name is about 2.4% and the description about 1.8% of the poster's height, crisp and readable.`
      : "",
    others.length
      ? `${others.map(q).join(", ")}: the same small thin text in exactly the size of ${details.length ? "the descriptions" : "the body copy"}, one per row, after ${details.length ? "the items" : "the body copy"}.`
      : "",
  ];
}

/** hint = 넣을 글 + 업종 설명. details = "이름 | 설명" 항목 (texts 에도 따로따로 들어 있음). photo = 사장님이 올린 병원 사진 (사람 소개가 아닐 때) */
export function medDesign(
  look: MedLook,
  o: {
    texts: readonly string[];
    hint: string;
    situation?: string;
    variant?: number;
    photo?: boolean;
    person?: boolean;
    focus?: string;
    details?: readonly (readonly [string, string])[];
  },
): string[] {
  const model = MED_PEOPLE.has(look);
  const treat = o.situation === "clinic-treatment" || look === "medface" || look === "medframe";
  const own = Boolean(o.photo) && (model || !o.person);
  const { word, from } = treat ? treatmentKeyword(o.texts) : medKeyword(o.texts);
  const name = clinicName(o.texts);
  const caution = o.texts.find((t) => CAUTION.test(t));
  // 안내 줄을 실제 글로 짚어 준다 (2026-12-04 견본: 병원 이름이 안내 줄 · 맨 아래에 또 나와 세 번). 시술 홍보만 — 안내문 디자인은 날짜 · 시간 줄의 자리가 따로 있음
  const info = treat
    ? o.texts
        .slice(1, name ? o.texts.lastIndexOf(name) : undefined)
        .filter((t) => t !== caution && !PHONE.test(t))
    : [];
  const c = medColor(o.hint, o.variant);
  const focus = own ? "" : (o.focus ?? "");
  // 사람은 그 부위가 가장 크게 보이게, 몸속에 있거나 물건이면 옆에 의료 그림으로
  const person = focus
    ? `${medPerson(o.hint, o.variant)}, posed and cropped so that what the poster advertises, ${focus}, is clearly visible, sharp and the largest thing in the picture (any part of it that lies inside the body or is an object stands large beside the person instead, ${RENDER})`
    : "";
  const parts: Parts = {
    c,
    treat,
    o: own
      ? "exactly what the second image shows"
      : model
        ? person ||
          (look === "medmodel"
            ? `${medPerson(o.hint, o.variant)}, from the chest up`
            : medFocus(o.hint, o.variant))
        : focus
          ? `${focus}, ${RENDER}`
          : medSubject(o.hint),
    // 낱말은 넣을 글의 한 부분이라 나머지 말을 앞뒤로 이어 읽히게 (글자 검사가 이어 읽은 순서로 대조)
    k: keywordRows(word, from, look === "medmodel"),
    h: `The headline "${from}" (each of its words printed only once)`,
    season:
      o.situation === "clinic-holiday" ? (SEASONS.find(([re]) => re.test(o.hint))?.[1] ?? "") : "",
    back: own
      ? "exactly what the second image shows, softly out of focus"
      : `a smooth, softly lit wall in a pale, fresh tone of ${c}, like daylight through frosted glass`,
  };
  return [
    ...DESIGNS[look](parts),
    ...COMMON,
    ...(treat ? treatmentText(look, info, o.details ?? []) : [TWO_STEPS]),
    name
      ? `"${name}" is the clinic name: print it in that logo line at the top and nowhere else, never near the headline and never as an information line.`
      : "",
    treat ? "None of these texts is repeated in a footer." : "",
    caution
      ? `"${caution}" is the safety footnote: small but clearly readable letters in one row along the bottom edge, apart from the other information.`
      : "",
    treat
      ? "Show only a calm, natural state: never a treatment in progress, a device, a glove, a needle, a marked-up face, a glowing or lifted effect, arrows, or any before-and-after hint."
      : "",
    own
      ? "The second image is a real photograph from this clinic. Show exactly what it shows: never add people, rooms, equipment or signs that are not in it."
      : "",
  ].filter(Boolean);
}

/** 모델 화보의 사람 (지시문 맨 끝 — 디자인 요청보다 뒤라 이것이 이긴다) */
export const MED_MODEL_RULE =
  "The one person is entirely fictional, invented from nothing: an ordinary face that does not resemble any real person, celebrity, model or influencer. An ordinary visitor in everyday clothes, never a doctor, nurse or patient: no white coat, scrubs, gown, mask, name tag, medical tool, bandage or sign of pain. No other people, not even blurred in the background.";

/** 의료 업종에서 사장님 사진이 없을 때: 지어낸 사람 · 진료실을 그리지 않는다 (환자가 실제 모습으로 오해할 수 있음) */
export const MED_NO_PEOPLE =
  "This is a medical business and no real photo was given: never draw people of any kind (doctors, nurses, staff, patients, hands) and never draw photographic clinic interiors, treatment rooms, beds or medical equipment. The only picture is the one described above; an anatomical subject there is a medical graphic, not a person.";
