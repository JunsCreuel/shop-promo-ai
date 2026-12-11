import type { IndustryId } from "./brief";
import type { Purpose } from "./options";

/**
 * 입력 칸의 회색 예시글 (2026-11-12 사용자 지시 "어떤 배너를 원하는지에 따라 뜨는 예시글이 다 달라야").
 * 업종(10종) × 알릴 것(6종)마다 그 상황에 맞는 예시를 보여 준다: 가게 이름 · 알릴 내용 · 메뉴와 가격 · 혜택 · 기간 · 등장 인물.
 * 예시일 뿐이라 실제 가게 이름·숫자가 아니다. 효과를 단정하는 말은 쓰지 않고, 병원은 할인·무료 같은 유인 문구를 예시로 들지 않는다.
 * 업종을 아직 안 골랐으면 피부·에스테틱 예시.
 */

export type Example = {
  name: string;
  content: string;
  menuName: string;
  menuPrice: string;
  benefit: string;
  period: string;
  model: string;
};
type Row = { content: string; benefit: string };
type Industry = {
  name: string;
  menuName: string;
  menuPrice: string;
  model: string;
  by: Record<Purpose, Row>;
};

// 계절·날짜가 지나도 어색하지 않게 (2026-11-22 점검: "여름 냉면·추석·어버이날·9.14~9.17"이 겨울에도 보임, "첫 방문 때"는 기간이 아님)
const PERIOD: Record<Purpose, string> = {
  open: "다음 주 월요일 오픈",
  event: "이번 달 말까지",
  welcome: "이번 달 말까지",
  price: "올해 기준",
  holiday: "연휴 기간",
  membership: "이번 달 등록 시",
};

const DATA: Record<IndustryId, Industry> = {
  skin: {
    name: "라온 에스테틱",
    menuName: "수분 관리",
    menuPrice: "70000",
    model: "30대 여성이 편안하게 관리받는 모습",
    by: {
      open: {
        content: "1. 해운대에 새로 문 연 1인 피부관리실\n2. 1:1 프라이빗 룸, 100% 예약제",
        benefit: "오픈 기념 전 관리 30% 할인",
      },
      event: {
        content: "1. 건조한 피부를 위한 수분 관리 이벤트\n2. 1:1 프라이빗 룸, 100% 예약제",
        benefit: "수분 관리 2회 예약 시 1회 추가",
      },
      welcome: {
        content: "1. 처음 오신 분께 피부 상태 체크와 첫 관리 할인\n2. 상담 후 맞춤 관리, 주차 가능",
        benefit: "첫 방문 20% 할인",
      },
      price: {
        content: "1. 관리 프로그램 가격 안내\n2. 모든 관리에 피부 상태 체크 포함",
        benefit: "5회권 10% 할인",
      },
      holiday: {
        content: "1. 연휴 동안 쉽니다\n2. 연휴 다음 날부터 정상 영업, 예약은 카카오톡으로",
        benefit: "연휴 뒤 첫 주 예약 10% 할인",
      },
      membership: {
        content: "1. 수분 관리 10회 회원권\n2. 가족과 같이 쓸 수 있고 6개월 동안 사용",
        benefit: "10회권 결제 시 2회 추가",
      },
    },
  },
  nail: {
    name: "모모 네일",
    menuName: "젤 네일",
    menuPrice: "50000",
    model: "네일을 받은 손을 보여 주는 20대 여성",
    by: {
      open: {
        content: "1. 망원동에 새로 문 연 네일숍\n2. 1인 숍, 예약제, 손 케어 포함",
        benefit: "오픈 기념 젤 네일 30% 할인",
      },
      event: {
        content: "1. 연말 파티 네일 이벤트\n2. 아트 추가 무료, 당일 예약 가능",
        benefit: "네일과 페디 같이 하면 1만원 할인",
      },
      welcome: {
        content: "1. 첫 방문 손님 젤 네일 할인\n2. 손 케어 포함, 속눈썹·왁싱도 함께",
        benefit: "첫 방문 20% 할인",
      },
      price: {
        content: "1. 네일·속눈썹·왁싱 가격 안내\n2. 제거 비용 포함",
        benefit: "2인 동반 10% 할인",
      },
      holiday: {
        content: "1. 설 연휴 1.28~1.30 쉽니다\n2. 1.31부터 정상 영업, 예약은 네이버로",
        benefit: "연휴 뒤 첫 주 아트 1개 무료",
      },
      membership: {
        content: "1. 젤 네일 5회 회원권\n2. 3개월 동안 사용, 손 케어 무료",
        benefit: "5회권 결제 시 1회 추가",
      },
    },
  },
  hair: {
    name: "살롱 드 봄",
    menuName: "커트",
    menuPrice: "25000",
    model: "밝은 미용실에서 머리 손질을 받는 여성",
    by: {
      open: {
        content: "1. 성수동에 새로 문 연 1인 미용실\n2. 예약제, 두피 체크 무료",
        benefit: "오픈 기념 펌·염색 30% 할인",
      },
      event: {
        content: "1. 봄맞이 염색 이벤트\n2. 손상 적은 약제, 클리닉 포함",
        benefit: "염색 시 클리닉 무료",
      },
      welcome: {
        content: "1. 첫 방문 손님 커트·펌 할인\n2. 상담 후 얼굴형에 맞게",
        benefit: "첫 방문 20% 할인",
      },
      price: {
        content: "1. 커트·펌·염색 가격 안내\n2. 기장 추가 요금 없음",
        benefit: "학생 커트 20% 할인",
      },
      holiday: {
        content: "1. 매주 화요일 쉽니다\n2. 평일 10시~20시, 예약 우선",
        benefit: "평일 오전 예약 10% 할인",
      },
      membership: {
        content: "1. 정액 회원권 30만원\n2. 가족과 같이 쓸 수 있고 기한 없음",
        benefit: "30만원 결제 시 3만원 추가 적립",
      },
    },
  },
  food: {
    name: "든든 국밥",
    menuName: "돼지국밥",
    menuPrice: "9000",
    model: "따뜻한 국밥을 먹는 직장인",
    by: {
      open: {
        content: "1. 서면역 3번 출구 앞 새로 문 연 국밥집\n2. 24시간 끓인 육수, 포장 가능",
        benefit: "오픈 3일간 국밥 1,000원 할인",
      },
      event: {
        content: "1. 얼큰 순두부 정식 출시\n2. 직접 끓인 육수, 점심 특선",
        benefit: "정식 주문 시 계란말이 서비스",
      },
      welcome: {
        content: "1. 처음 오신 손님 음료 서비스\n2. 단체석 20명, 주차 가능",
        benefit: "첫 방문 음료 1병 서비스",
      },
      price: {
        content: "1. 대표 메뉴 가격 안내\n2. 점심 11시~15시, 공깃밥 무료",
        benefit: "점심 특선 8,000원",
      },
      holiday: {
        content: "1. 명절 당일 하루 쉽니다\n2. 다음 날부터 정상 영업, 포장 주문 가능",
        benefit: "연휴 뒤 포장 주문 10% 할인",
      },
      membership: {
        content: "1. 식사 10회 쿠폰\n2. 10번 드시면 한 그릇 무료",
        benefit: "쿠폰 10장에 국밥 1그릇",
      },
    },
  },
  cafe: {
    name: "카페 온도",
    menuName: "아메리카노",
    menuPrice: "4500",
    model: "창가에서 커피를 마시는 여성",
    by: {
      open: {
        content: "1. 연남동 골목에 새로 문 연 카페\n2. 직접 볶은 원두, 매일 굽는 디저트",
        benefit: "오픈 주간 아메리카노 1+1",
      },
      event: {
        content: "1. 겨울 한정 딸기 케이크 출시\n2. 생딸기 사용, 하루 20개 한정",
        benefit: "케이크와 음료 세트 2,000원 할인",
      },
      welcome: {
        content: "1. 처음 오신 분 쿠폰 2개 적립\n2. 콘센트 자리, 반려동물 동반 가능",
        benefit: "첫 주문 사이즈 업 무료",
      },
      price: {
        content: "1. 음료·디저트 가격 안내\n2. 디카페인·귀리 우유로 변경 가능",
        benefit: "텀블러 가져오면 500원 할인",
      },
      holiday: {
        content: "1. 매주 월요일 쉽니다\n2. 화~일 11시~21시",
        benefit: "화요일 오전 아메리카노 1,000원 할인",
      },
      membership: {
        content: "1. 커피 정기권 한 달 4만원\n2. 매일 아메리카노 한 잔",
        benefit: "정기권 첫 달 5,000원 할인",
      },
    },
  },
  fitness: {
    name: "핏업 짐",
    menuName: "3개월 회원권",
    menuPrice: "180000",
    model: "덤벨 운동을 하는 20대 남성",
    by: {
      open: {
        content: "1. 광안리에 새로 문 연 24시간 헬스장\n2. 새 기구, 샤워실·운동복 무료",
        benefit: "오픈 회원 30% 할인",
      },
      event: {
        content: "1. 운동을 새로 시작하는 분 이벤트\n2. 1:1 PT 2회 무료, 인바디 측정",
        benefit: "3개월 등록 시 1개월 추가",
      },
      welcome: {
        content: "1. 처음 오신 분 무료 체험 1회\n2. 운동 상담과 인바디 측정 포함",
        benefit: "첫 등록 20% 할인",
      },
      price: {
        content: "1. 회원권·PT 가격 안내\n2. 락커·운동복 포함",
        benefit: "6개월 등록 10% 할인",
      },
      holiday: {
        content: "1. 설 연휴 1.28~1.29 쉽니다\n2. 1.30부터 정상 운영",
        benefit: "쉬는 날만큼 회원 기간 연장",
      },
      membership: {
        content: "1. 12개월 회원권 특가\n2. 락커·운동복 무료, 일시 정지 가능",
        benefit: "12개월 등록 시 2개월 추가",
      },
    },
  },
  clinic: {
    name: "바른 치과",
    menuName: "치아 미백",
    menuPrice: "150000",
    model: "환자에게 설명하는 의사",
    by: {
      open: {
        content: "1. 역삼역 앞에 새로 문 연 치과\n2. 평일 야간 진료, 주차 가능",
        benefit: "",
      },
      event: {
        content: "1. 겨울 방학 교정 상담 주간\n2. 교정 전문의 상담, 정밀 검사",
        benefit: "",
      },
      welcome: {
        content: "1. 처음 오신 분 구강 검진 안내\n2. 충분한 상담 뒤 치료 계획 설명",
        benefit: "",
      },
      price: { content: "1. 비급여 진료비 안내\n2. 상담 후 정확한 비용 안내", benefit: "" },
      holiday: {
        content: "1. 명절 연휴 동안 휴진합니다\n2. 연휴 다음 날부터 정상 진료",
        benefit: "",
      },
      membership: {
        content: "1. 정기 검진 예약 안내\n2. 6개월마다 문자로 알려 드려요",
        benefit: "",
      },
    },
  },
  academy: {
    name: "새봄 영어학원",
    menuName: "초등 영어 주 3회",
    menuPrice: "220000",
    model: "밝은 교실에서 공부하는 초등학생",
    by: {
      open: {
        content: "1. 정자동에 새로 문 연 영어학원\n2. 한 반 6명, 원어민 수업",
        benefit: "개원 기념 첫 달 수강료 20% 할인",
      },
      event: {
        content: "1. 겨울 방학 특강 모집\n2. 4주 과정, 매일 단어 시험",
        benefit: "특강 등록 시 교재 무료",
      },
      welcome: {
        content: "1. 처음 오신 분 무료 레벨 테스트\n2. 테스트 뒤 1:1 상담",
        benefit: "첫 달 수강료 10% 할인",
      },
      price: { content: "1. 반별 수강료 안내\n2. 교재비 별도", benefit: "형제 등록 10% 할인" },
      holiday: {
        content: "1. 방학 중 3일 쉽니다\n2. 휴원 다음 날부터 정상 수업, 보강 안내",
        benefit: "",
      },
      membership: {
        content: "1. 3개월 등록 안내\n2. 한 번에 등록하면 수강료 할인",
        benefit: "3개월 등록 시 10% 할인",
      },
    },
  },
  store: {
    name: "꽃집 봄날",
    menuName: "꽃다발",
    menuPrice: "35000",
    model: "꽃다발을 든 여성",
    by: {
      open: {
        content: "1. 서촌에 새로 문 연 꽃집\n2. 매일 새벽 들여오는 생화, 당일 배달",
        benefit: "오픈 주간 꽃다발 20% 할인",
      },
      event: {
        content: "1. 기념일 꽃다발 예약\n2. 미리 예약하면 당일 배달 가능",
        benefit: "예약 주문 10% 할인",
      },
      welcome: {
        content: "1. 처음 오신 분께 꽃 한 송이 선물\n2. 예산에 맞춰 맞춤 제작",
        benefit: "첫 주문 10% 할인",
      },
      price: {
        content: "1. 꽃다발·꽃바구니 가격 안내\n2. 크기별 맞춤 제작, 포장 포함",
        benefit: "3만원 이상 배달 무료",
      },
      holiday: { content: "1. 매주 일요일 쉽니다\n2. 예약 주문은 하루 전까지", benefit: "" },
      membership: {
        content: "1. 꽃 정기 구독 월 2회\n2. 격주로 제철 꽃을 집으로",
        benefit: "정기 구독 첫 달 20% 할인",
      },
    },
  },
  etc: {
    name: "손끝 공방",
    menuName: "원데이 클래스",
    menuPrice: "45000",
    model: "공방에서 작업하는 사람",
    by: {
      open: {
        content: "1. 합정동에 새로 문 연 가죽 공방\n2. 원데이 클래스, 2인 예약 가능",
        benefit: "오픈 기념 클래스 20% 할인",
      },
      event: {
        content: "1. 선물 만들기 원데이 클래스\n2. 2시간 완성, 이름 각인 무료",
        benefit: "2인 예약 시 1만원 할인",
      },
      welcome: {
        content: "1. 처음 오신 분 체험 클래스 할인\n2. 재료 포함, 처음이어도 가능",
        benefit: "첫 수업 20% 할인",
      },
      price: { content: "1. 클래스 가격 안내\n2. 재료비 포함", benefit: "정규반 등록 10% 할인" },
      holiday: { content: "1. 매주 월요일 쉽니다\n2. 화~일 11시~20시", benefit: "" },
      membership: {
        content: "1. 정규반 4회 수강권\n2. 한 달 동안 원하는 요일에",
        benefit: "4회권 결제 시 재료 추가",
      },
    },
  },
};

export function exampleFor(industry: IndustryId | "", purpose: Purpose): Example {
  const d = DATA[industry || "skin"] ?? DATA.skin;
  const row = d.by[purpose] ?? d.by.event;
  return {
    name: d.name,
    content: row.content,
    menuName: d.menuName,
    menuPrice: d.menuPrice,
    benefit: row.benefit,
    period: PERIOD[purpose] ?? PERIOD.event,
    model: d.model,
  };
}
