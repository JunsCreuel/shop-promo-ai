import { checkCopy, type CheckShopContext } from "@/lib/checks/copy";
import { cleanHashtag } from "@/lib/checks/tasks/instagram";
import { compactLower, graphemeLength } from "@/lib/checks/text";
import type {
  P10Output,
  P10Params,
  P4Output,
  P4Params,
  P5IntroOutput,
  P5IntroParams,
  P5NewsOutput,
  P5NewsParams,
  P6Output,
  P6Params,
  PromptShopData,
} from "../types";
import { BOOKING_GUIDES, categoryOf, pickPassing, placeName, signatureMenu, withJosa } from "./phrases";

/**
 * 가짜(mock) 글: 인스타그램(P4), 플레이스(P5), 이벤트 제안(P6), 리뷰 답글(P10).
 * 문장마다 서버 검사를 먼저 통과시켜 넣는다 (가게 데이터의 문장은 그대로 옮기지 않음).
 */

const OFF_RULE_REQUEST = /가격|할인율|퍼센트|%|\d|최저|가성비|싸|저렴|효과|보장|최고/;
const NOT_APPLIED = "원장님, 가격·할인 같은 숫자나 효과를 약속하는 말은 규칙상 글에 넣지 않았어요. 혜택과 가격은 서버가 데이터로 붙여요.";

function detail(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

/** 문장들을 검사해 통과한 것만, 두 문장씩 한 문단으로 묶는다 */
function composeBody(sentences: string[], ctx: CheckShopContext, offerAllowed: boolean, min: number, max: number): string {
  const ok = sentences.filter(Boolean).filter((s) => !checkCopy(s, ctx, { path: "body", offerAllowed, needsCheck: "forbid", bookingRoute: true }).rejected);
  const picked: string[] = [];
  for (const s of ok) {
    const next = [...picked, s];
    const text = paragraphs(next);
    if (graphemeLength(text) > max) break;
    picked.push(s);
    // 문장 4개 이상이고 최소 길이를 넘기면 멈춘다
    if (picked.length >= 4 && graphemeLength(text) >= min) break;
  }
  return paragraphs(picked);
}

function paragraphs(sentences: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) out.push(sentences.slice(i, i + 2).join(" "));
  return out.join("\n");
}

const FILLERS = [
  "편안한 시간 보내실 수 있도록 준비하고 있을게요.",
  "궁금한 점은 언제든 편하게 물어봐 주세요.",
  "오늘 하루도 고생 많으셨어요.",
  "잠시 쉬어 가는 시간이 되면 좋겠어요.",
  "천천히 둘러보시고 편하게 연락 주세요.",
];

export function mockInstagram(
  data: PromptShopData,
  params: P4Params,
  inputs: { topicDetail: unknown; ownerRequest: string },
  ctx: CheckShopContext,
): P4Output {
  const d = detail(inputs.topicDetail);
  const name = data.name;
  const place = placeName(data);
  const category = categoryOf(data);
  const menuName = typeof d.name === "string" ? d.name : (signatureMenu(data)?.name ?? "");
  const target = typeof d.target === "string" ? d.target : "";
  const kind = typeof d.kind === "string" ? d.kind : "공지";
  const season = params.season;
  const photoNote = data.photos.find((p) => p.note)?.note ?? "";
  const offer = params.topic === "eventPromo";
  const intro = name ? `${withJosa(name, "은", "는")} ${place ? `${place}의 ` : ""}${withJosa(category, "이에요", "예요")}.` : `${place ? `${place}의 ` : ""}조용한 ${withJosa(category, "이에요", "예요")}.`;

  const hooks: Record<P4Params["topic"], string[]> = {
    eventPromo: ["처음 오시는 분께 전하는 소식", "이번 달 이벤트를 소개해요", "편하게 들러 보세요"],
    menuSpotlight: [menuName ? `${menuName}, 어떤 관리일까요?` : "", "오늘은 이 관리를 소개해요", "잠시 쉬어 가는 관리"],
    spaceIntro: ["조용히 쉬어 가는 자리", "관리 공간을 소개해요", "차분하게 머무는 곳"],
    seasonalTip: [season ? `${season} 피부, 이렇게 챙겨요` : "", "피부를 편안하게 챙기는 법", "요즘 피부 챙기는 법"],
    notice: [`${kind} 소식 알려 드려요`, "공지 안내드려요", "미리 알려 드려요"],
  };
  const sentences: Record<P4Params["topic"], string[]> = {
    eventPromo: [
      intro,
      target ? `${withJosa(target, "을", "를")} 위해 이벤트를 준비했어요.` : "새로운 이벤트를 준비했어요.",
      "바쁜 일상 속에서 잠시 쉬어 가실 수 있도록 마음을 담았어요.",
      menuName ? `${withJosa(menuName, "을", "를")} 편안하게 받아 보실 수 있어요.` : "",
      "관리받는 동안 조용히 쉬어 가시면 돼요.",
      "자세한 혜택과 조건은 아래에 적어 두었어요.",
    ],
    menuSpotlight: [
      menuName ? `오늘은 ${withJosa(menuName, "을", "를")} 소개해요.` : "오늘은 관리 하나를 소개해요.",
      intro,
      "편안한 관리를 원하시는 분께 맞는 관리예요.",
      "관리받는 동안 조용히 쉬어 가실 수 있어요.",
      "처음이시라면 편하게 물어봐 주세요.",
    ],
    spaceIntro: [
      "조용히 쉬어 가실 수 있는 공간을 소개해요.",
      intro,
      photoNote ? `${photoNote}에서 편안하게 관리를 받으실 수 있어요.` : "",
      "관리받는 동안 차분하게 머무르실 수 있도록 공간을 정돈해 두었어요.",
      "처음 오셔도 편하게 쉬어 가실 수 있어요.",
    ],
    seasonalTip: [
      season ? `${season}에는 피부가 쉽게 건조해질 수 있어요.` : "계절이 바뀔 때는 피부가 쉽게 예민해질 수 있어요.",
      "세안 후에는 보습제를 충분히 발라 주세요.",
      "외출할 때는 자외선 차단제를 꼼꼼히 챙겨 주세요.",
      "세안할 때는 미지근한 물로 부드럽게 씻어 주세요.",
      `집에서 챙기기 어려우실 때는 ${name ? `${name}에서` : "관리실에서"} 편안하게 쉬어 가셔도 좋아요.`,
    ],
    notice: [
      `${kind} 소식을 전해 드려요.`,
      "방문 계획이 있으시다면 일정을 한 번 확인해 주세요.",
      "이용에 불편을 드리지 않도록 미리 안내드려요.",
      "자세한 일정은 아래에 적어 두었어요.",
      "늘 찾아 주셔서 감사합니다.",
    ],
  };
  const missingInfo: string[] = [];
  if (params.topic === "spaceIntro" && data.photos.length === 0) missingInfo.push("공간 사진과 사진 설명을 올려 주세요.");

  const hook = pickPassing(hooks[params.topic].filter(Boolean), 1, ctx, () => ({
    path: "hook",
    maxChars: 25,
    offerAllowed: offer,
    needsCheck: "forbid",
    bookingRoute: true,
  }))[0];
  let body = composeBody([...sentences[params.topic], ...FILLERS], ctx, offer, 200, 350);
  if (params.emojiPolicy === "light") {
    const [first, ...rest] = body.split("\n");
    body = [`${first} 🌿`, ...rest].join("\n");
  }

  // 해시태그: 상호, 동네+업종, 역(동 뺀 동네)+업종, 메뉴, 주제
  const stem = data.region.neighborhood.replace(/동$/, "");
  const stationStem = data.region.station.replace(/역$/, "");
  const raw = [
    name,
    data.region.neighborhood ? `${data.region.neighborhood}${category}` : "",
    stationStem ? `${stationStem}역피부관리` : stem ? `${stem}피부관리` : "",
    menuName,
    season ? `${season}피부관리` : params.topic === "seasonalTip" ? "피부관리팁" : `${category}추천`,
    ...data.menus.map((m) => m.name),
    ...data.region.searchNames.map((s) => `${s}${category}`),
    stem ? `${stem}${category}` : "",
    category,
    "피부관리",
    "피부관리실",
    "에스테틱",
    "관리실",
    "피부케어",
    "보습관리",
    "진정관리",
    "홈케어",
    "셀프케어",
    "피부결관리",
    "수분관리",
    "피부휴식",
    "관리시간",
    "피부루틴",
    "데일리케어",
    "피부고민",
    "피부컨디션",
    "편안한시간",
    "휴식시간",
    "관리샵",
    "뷰티케어",
  ];
  const hashtags: string[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    if (hashtags.length >= params.hashtagCount) break;
    const { tag, problem } = cleanHashtag((r ?? "").replace(/\s+/g, ""));
    if (problem || seen.has(compactLower(tag))) continue;
    if (checkCopy(tag, ctx, { path: "hashtags", offerAllowed: false, needsCheck: "forbid" }).rejected) continue;
    seen.add(compactLower(tag));
    hashtags.push(tag);
  }

  const imageOptions: Record<P4Params["topic"], string[]> = {
    eventPromo: ["이벤트 소식", "편안한 관리 시간"],
    menuSpotlight: [menuName, "관리 소개"],
    spaceIntro: ["쉬어 가는 공간", "조용한 관리실"],
    seasonalTip: [season ? `${season} 피부 관리` : "", "피부 관리 팁"],
    notice: [`${kind} 안내`, "공지 안내"],
  };
  const imageText = pickPassing(
    imageOptions[params.topic].filter(Boolean),
    2,
    ctx,
    (i) => ({ path: `imageText[${i}]`, maxChars: 14, offerAllowed: offer, needsCheck: "forbid" }),
    ["편안한 관리 시간", "쉬어 가는 시간", "편안한 쉼"],
  );
  const photoSuggestions = data.photos.slice(0, 2).map((p) => ({ photoId: p.id, description: p.note || "가게 사진" }));
  const extra = ["관리 공간을 낮에 세로로 찍은 사진", "관리 도구와 손을 가까이 찍은 사진", "창가 쪽 자리를 밝게 찍은 사진"];
  while (photoSuggestions.length < 2) photoSuggestions.push({ photoId: "", description: extra[photoSuggestions.length] });

  return {
    hook: hook ?? "편안한 관리 시간",
    body,
    bookingGuide: BOOKING_GUIDES[data.booking.channel],
    hashtags,
    imageText,
    photoSuggestions,
    missingInfo,
    notApplied: OFF_RULE_REQUEST.test(inputs.ownerRequest) ? NOT_APPLIED : "",
  };
}

export function mockPlaceIntro(data: PromptShopData, params: P5IntroParams, inputs: { ownerRequest: string }, ctx: CheckShopContext): P5IntroOutput {
  const place = placeName(data);
  const category = categoryOf(data);
  const name = data.name;
  const first = name
    ? `${withJosa(name, "은", "는")} ${place ? `${place}에 있는 ` : ""}${withJosa(category, "이에요", "예요")}.`
    : `${place ? `${place}에 있는 ` : ""}조용한 ${withJosa(category, "이에요", "예요")}.`;
  const sentences = [
    first,
    data.firstVisitFacts.careBy ? "원장님이 상담부터 관리까지 직접 챙겨요." : "",
    /상담/.test(data.strengths.join(" ")) ? "관리 전에 원하시는 방향을 먼저 여쭤보고 시작해요." : "",
    ...data.menus.slice(0, 3).map((m) => `${withJosa(m.name, "은", "는")} 편안하게 받기 좋은 관리예요.`),
    data.firstVisitFacts.amenities ? `${withJosa(data.firstVisitFacts.amenities, "이", "가")} 준비되어 있어요.` : "",
    data.parking ? "차로 오셔도 편하게 들르실 수 있어요." : "",
    data.firstVisitFacts.membershipPolicy ? "회원권 권유 없이 원하시는 관리만 받으실 수 있어요." : "",
    "편한 시간에 들러 주세요.",
  ].filter(Boolean);
  const target = Math.floor(params.maxChars * 0.85);
  const kept: string[] = [];
  for (const s of sentences) {
    if (checkCopy(s, ctx, { path: "introText", offerAllowed: false, needsCheck: "forbid", bookingRoute: true }).rejected) continue;
    if (graphemeLength([...kept, s].join("\n")) > target) break;
    kept.push(s);
  }
  const introText = kept.join("\n");

  const stem = data.region.neighborhood.replace(/동$/, "");
  const stationStem = data.region.station.replace(/역$/, "");
  const keywordOptions = [
    stem ? `${stem}피부관리` : "",
    stationStem ? `${stationStem}역${category}` : "",
    ...data.menus.map((m) => m.name.replace(/\s+/g, "")),
    category.replace(/\s+/g, ""),
    stem ? `${stem}${category}`.replace(/\s+/g, "") : "",
    "피부관리",
    "에스테틱",
    "피부케어",
    "관리실",
    "보습관리",
    "진정관리",
  ].filter((k) => k && (!name || !compactLower(k).includes(compactLower(name))));
  const placeKeywords = pickPassing(keywordOptions, params.keywordCount, ctx, (i) => ({
    path: `placeKeywords[${i}]`,
    offerAllowed: false,
    needsCheck: "forbid",
  }), []);
  const keywordsUsed = [place, category, ...data.menus.slice(0, 3).map((m) => m.name)].filter((k) => k && compactLower(introText).includes(compactLower(k)));
  return {
    introText,
    placeKeywords,
    keywordsUsed: [...new Set(keywordsUsed)],
    missingInfo: data.menus.length === 0 ? ["대표 메뉴를 입력해 주세요."] : [],
    notApplied: OFF_RULE_REQUEST.test(inputs.ownerRequest) ? NOT_APPLIED : "",
  };
}

export function mockPlaceNews(
  data: PromptShopData,
  params: P5NewsParams,
  inputs: { topicDetail: unknown; ownerRequest: string },
  ctx: CheckShopContext,
): P5NewsOutput {
  const d = detail(inputs.topicDetail);
  const place = placeName(data);
  const category = categoryOf(data);
  const menu = signatureMenu(data);
  const isEvent = params.newsTopic === "event";
  const target = typeof d.target === "string" && d.target ? d.target : "손님";
  const kind = typeof d.kind === "string" ? d.kind : "공지";
  const titleOptions = isEvent ? [`${withJosa(target, "을", "를")} 위한 이벤트 소식`, "이벤트 소식", "새로운 이벤트 안내"] : [`${kind} 안내`, "공지 안내", "알려 드려요"];
  const title = pickPassing(titleOptions, 1, ctx, () => ({ path: "title", maxChars: params.titleMaxChars, offerAllowed: isEvent, needsCheck: "forbid" }), ["소식 안내"])[0];
  const sentences = isEvent
    ? [
        `${withJosa(target, "을", "를")} 위한 ${menu ? `${menu.name} ` : ""}이벤트 소식이에요.`,
        `${place ? `${place}의 ` : ""}${category}에서 편안하게 쉬어 가실 수 있도록 준비했어요.`,
        "관리받는 동안 조용히 쉬어 가시면 돼요.",
        "바쁜 일상 속에서 잠시 나를 위한 시간을 가져 보세요.",
        "처음 오셔도 편하게 물어봐 주세요.",
        "자세한 혜택과 조건은 아래 안내를 확인해 주세요.",
      ]
    : [
        `${kind} 소식을 알려 드려요.`,
        "방문 계획이 있으시다면 일정을 한 번 확인해 주세요.",
        "이용에 불편을 드리지 않도록 미리 안내드려요.",
        "자세한 일정은 아래 안내를 확인해 주세요.",
        "늘 찾아 주셔서 감사합니다.",
        "편한 날에 다시 찾아 주세요.",
      ];
  const body = composeBody([...sentences, ...FILLERS], ctx, isEvent, 200, params.bodyMaxChars);
  const keywordsUsed = [place, category, menu?.name ?? ""].filter((k) => k && compactLower(body).includes(compactLower(k)));
  return {
    title: title ?? "소식 안내",
    body,
    keywordsUsed: [...new Set(keywordsUsed)],
    missingInfo: [],
    notApplied: OFF_RULE_REQUEST.test(inputs.ownerRequest) ? NOT_APPLIED : "",
  };
}

const ROUTE_CONDITION: Record<PromptShopData["booking"]["channel"], string> = {
  naverBooking: ", 네이버 예약으로 예약",
  kakaoChannel: ", 카톡으로 예약 문의",
  phone: ", 전화로 예약",
  instagramDm: ", DM으로 예약 문의",
  website: ", 예약 페이지에서 예약",
  none: ", 예약 후 방문",
};

export function mockEventIdeas(data: PromptShopData, params: P6Params, inputs: { ownerRequest: string }): P6Output {
  const route = ROUTE_CONDITION[data.booking.channel];
  const menu = signatureMenu(data);
  const occasion = params.calendar.find((c) => c.date.startsWith(params.yearMonth))?.name ?? params.season;
  const reason = occasion ? `${occasion} 무렵에 맞춰 미리 알리기 좋은 안이에요.` : "다음 달에 미리 알리기 좋은 안이에요.";
  const ideas: P6Output["ideas"] = [
    {
      name: "첫 방문 환영 이벤트",
      target: "처음 방문하시는 손님",
      benefitType: "discount",
      linkedMenuIds: menu ? [menu.id] : [],
      conditionDraft: `첫 방문 손님 대상, 다른 이벤트와 중복 적용 불가${route}`,
      ownerDecides: ["첫 방문 혜택 크기 — 재방문 정상가와 차이가 너무 크면 다시 오기 어려워요", "진행 기간 — 홍보할 시간을 넉넉히 잡아 주세요"],
      promoLine: "처음 오시는 분께 드리는 혜택",
      timingReason: reason,
    },
    {
      name: "다시 찾는 손님 감사",
      target: "한 번 이상 방문하신 손님",
      benefitType: "revisitReward",
      linkedMenuIds: [],
      conditionDraft: `재방문 손님 대상, 다른 이벤트와 중복 적용 불가${route}`,
      ownerDecides: ["재방문 혜택 종류 — 추가 관리나 작은 소모품 증정처럼 부담 없는 것으로", "대상 기준 — 어느 때까지 방문한 손님을 재방문으로 볼지 정해 주세요"],
      promoLine: "다시 찾아 주셔서 감사해요",
      timingReason: "다녀가신 손님이 다시 오실 계기를 만들기 좋아요.",
    },
    /소개|친구|지인/.test(inputs.ownerRequest)
      ? {
          name: "지인 소개 감사 이벤트",
          target: "지인을 소개해 주신 손님",
          benefitType: "referral",
          linkedMenuIds: [],
          conditionDraft: `소개받은 손님이 방문한 뒤 적용, 다른 이벤트와 중복 적용 불가${route}`,
          ownerDecides: ["소개 혜택 크기 — 소개한 분과 소개받은 분 모두에게 줄지 정해 주세요"],
          promoLine: "소중한 분과 함께 들러 주세요",
          timingReason: "원장님이 원하신 소개 손님을 늘리는 방향이에요.",
        }
      : {
          name: "평일 낮 여유 관리",
          target: "평일 낮에 시간이 되는 손님",
          benefitType: "offPeak",
          linkedMenuIds: [],
          conditionDraft: `평일 낮 시간 예약 손님 대상, 다른 이벤트와 중복 적용 불가${route}`,
          ownerDecides: ["적용 시간대 — 예약이 비는 시간을 기준으로 정해 주세요", "혜택 크기 — 다른 시간대 손님과의 형평을 생각해 주세요"],
          promoLine: "평일 낮, 여유롭게 쉬어 가세요",
          timingReason: "한가한 시간대를 채우는 데 도움이 되는 안이에요.",
        },
  ];
  return { ideas, notApplied: OFF_RULE_REQUEST.test(inputs.ownerRequest) ? NOT_APPLIED : "" };
}

const NEGATIVE = /불친절|별로|실망|아쉬|불만|최악|불편|화가|짜증|다시는/;
const POSITIVE = /좋|만족|친절|추천|감사|편안|최고|또 올|재방문/;

export function mockReviewReply(params: P10Params, inputs: { reviewText: string }, ctx: CheckShopContext): P10Output {
  const negative = NEGATIVE.test(inputs.reviewText);
  const positive = POSITIVE.test(inputs.reviewText);
  const sentiment: P10Output["sentiment"] = negative && positive ? "mixed" : negative ? "negative" : "positive";
  const options =
    sentiment === "positive"
      ? [
          "소중한 후기 남겨 주셔서 감사합니다. 편안한 시간이 되셨다니 저희도 기뻐요. 다음에도 편하게 들러 주세요.",
          "방문해 주셔서 감사합니다. 남겨 주신 말씀이 큰 힘이 돼요. 또 뵐 날을 기다릴게요.",
          "좋은 말씀 감사합니다. 다음 방문 때도 편안하게 쉬어 가실 수 있도록 준비할게요.",
        ]
      : [
          "불편을 드려 죄송합니다. 말씀해 주신 부분은 꼼꼼히 확인하겠습니다. 자세한 이야기는 매장으로 연락 주시면 다시 안내드릴게요.",
          "아쉬운 경험을 드려 죄송합니다. 남겨 주신 내용을 확인하고 더 신경 쓰겠습니다. 매장으로 연락 주시면 자세히 듣겠습니다.",
          "먼저 불편을 드린 점 사과드립니다. 말씀하신 내용을 살펴보겠습니다. 편하실 때 매장으로 연락 주세요.",
        ];
  const candidates = pickPassing(options, params.count, ctx, (i) => ({
    path: `candidates[${i}]`,
    maxChars: params.maxChars,
    offerAllowed: false,
    needsCheck: "forbid",
    compensation: true,
  }), []);
  return {
    sentiment,
    candidates,
    ownerNote: sentiment === "positive" ? "" : "직접 연락드리는 편이 좋은 리뷰예요.",
    notApplied: "",
  };
}

