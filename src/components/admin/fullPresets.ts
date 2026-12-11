import type { DraftAspect, DraftInput, DraftLayout, DraftPaletteId } from "./fullDraft";

/**
 * 전체 렌더(콜라주) 업종 예시 8개 (2026-11-17 사용자 지시 "콜라주를 활용해서 다른 업종 8개 정해서 레퍼런스 만들어 봐").
 * 이미 시험한 빵집·에스테틱·국밥을 뺀 업종. 가게 이름·숫자는 모두 지어낸 것 (공개 화면에 올려도 실제 가게와 겹치지 않게).
 * 병원·한의원은 의료 광고 규칙(가격·할인 광고 제한) 때문에 넣지 않았다.
 * 지시문을 고칠 때마다 같은 8개로 다시 뽑아 비교한다 — 바꾸지 말고 더한다.
 */
export type FullPreset = {
  id: string;
  /** 버튼 이름 */
  name: string;
  draft: DraftInput;
  /** 주인공으로 그릴 것 (한국어 설명, 글자로 그리지 않음) */
  subject: string;
  /** 업종 (영어, 지시문에 들어감) */
  industry: string;
  palette: DraftPaletteId;
  aspect: DraftAspect;
  /** 밑그림 배치 (8개가 여섯 가지를 고루 쓰게) */
  layout: DraftLayout;
  /** G 스튜디오 톤온톤의 배경 큰 글자 (영어 대문자 한 단어, 2026-11-19) */
  bigWord: string;
};

export const FULL_PRESETS: FullPreset[] = [
  {
    id: "nail",
    name: "네일",
    draft: {
      shop: "루미 네일",
      label: "12월 시즌 아트",
      headline: "겨울 자석\n젤 네일",
      points: "손톱 케어 포함\n1인 예약제",
      price: "45,000원",
      was: "55,000원",
    },
    subject: "와인색 자석 젤 네일을 한 손끝 클로즈업, 옆에 작은 젤 병과 금빛 장식 구슬",
    industry: "nail salon",
    palette: "rose",
    aspect: "4:5",
    layout: "card",
    bigWord: "NAIL",
  },
  {
    id: "hair",
    name: "헤어",
    draft: {
      shop: "오브 헤어",
      label: "평일 오전 한정",
      headline: "볼륨 매직\n+ 클리닉",
      points: "두피 진단 포함\n디자이너 1:1 상담",
      price: "89,000원",
      was: "120,000원",
    },
    subject: "윤기 나는 갈색 웨이브 머리카락 다발과 둥근 브러시, 헤어드라이어",
    industry: "hair salon",
    palette: "mocha",
    aspect: "1:1",
    layout: "right",
    bigWord: "HAIR",
  },
  {
    id: "chicken",
    name: "치킨",
    draft: {
      shop: "바삭공장 치킨",
      label: "포장 주문 시",
      headline: "반반 치킨\n한 마리",
      points: "국내산 닭 사용\n콜라 1.25L 증정",
      price: "17,900원",
      was: "20,000원",
    },
    subject: "바삭한 후라이드와 양념 치킨이 반반 담긴 바구니, 옆에 치킨무와 콜라 한 병",
    industry: "fried chicken restaurant",
    palette: "chicken",
    aspect: "1:1",
    layout: "left",
    bigWord: "CHICKEN",
  },
  {
    id: "pilates",
    name: "필라테스",
    draft: {
      shop: "숨 필라테스",
      label: "11월 신규 회원",
      headline: "기구 필라테스\n체험 수업",
      points: "4인 소그룹 수업\n자세 분석 포함",
      price: "19,000원",
      was: "",
    },
    subject: "밝은 스튜디오의 나무 리포머 기구와 매트, 창문으로 들어오는 아침 햇살",
    industry: "pilates studio",
    palette: "sage",
    aspect: "4:5",
    layout: "heroTop",
    bigWord: "PILATES",
  },
  {
    id: "academy",
    name: "영어학원",
    draft: {
      shop: "다온 영어학원",
      label: "겨울방학 특강",
      headline: "초등 영어\n말하기 캠프",
      points: "원어민 수업 주 3회\n반 정원 6명",
      price: "180,000원",
      was: "",
    },
    subject: "책상 위에 펼친 영어 그림책, 색연필, 작은 지구본과 알파벳 블록",
    industry: "english academy for kids",
    palette: "navy",
    aspect: "1:1",
    layout: "center",
    bigWord: "ENGLISH",
  },
  {
    id: "flower",
    name: "꽃집",
    draft: {
      shop: "모노 플라워",
      label: "연말 선물 예약",
      headline: "크리스마스\n꽃다발",
      points: "당일 픽업 가능\n메시지 카드 무료",
      price: "39,000원",
      was: "",
    },
    subject: "빨간 장미와 소나무 가지, 목화솜으로 만든 크리스마스 꽃다발, 크라프트지 포장",
    industry: "flower shop",
    palette: "forest",
    aspect: "4:5",
    layout: "split",
    bigWord: "FLOWER",
  },
  {
    id: "pet",
    name: "펫 미용",
    draft: {
      shop: "몽글 펫살롱",
      label: "첫 방문 이벤트",
      headline: "소형견 미용\n목욕 + 컷",
      points: "1:1 전담 미용\n미용 사진 무료",
      price: "35,000원",
      was: "45,000원",
    },
    subject: "미용을 막 마친 뽀송뽀송한 흰 비숑 강아지, 목에 작은 리본",
    industry: "pet grooming salon",
    palette: "mint",
    aspect: "1:1",
    layout: "center",
    bigWord: "GROOMING",
  },
  {
    id: "cafe",
    name: "카페",
    draft: {
      shop: "오후 세시 카페",
      label: "겨울 시즌 메뉴",
      headline: "생딸기\n라떼",
      points: "논산 딸기 사용\n12월 한정 판매",
      price: "6,500원",
      was: "",
    },
    subject: "생딸기가 층층이 보이는 유리잔 딸기 라떼, 위에 휘핑크림과 딸기 조각",
    industry: "dessert cafe",
    palette: "berry",
    aspect: "4:5",
    layout: "right",
    bigWord: "STRAWBERRY",
  },
];
