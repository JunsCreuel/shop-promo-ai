/**
 * 서비스 기본 정보. 브랜드 이름: PROMO (프로모, 2026-10-26 사용자 결정 "그냥 프로모로". 예전 PROMO.AI).
 * 바뀌면 여기 한 곳만 바꾸면 된다.
 */
export const SITE = {
  name: "PROMO",
  /** 첫 화면 큰 제목과 같은 한 줄 (공유 카드 제목, 2026-11-17) */
  tagline: "매달 우리 회사 홍보, 누가 챙기고 있나요?",
  /** 첫 화면 설명과 같은 문장 (검색 · 공유 카드 설명) */
  description: "프로모가 홍보 일정을 제안하고, 디자인과 인쇄·배송, SNS 게시까지 맡습니다.",
} as const;

/** 로고를 누르면 가는 첫 화면. 로그인한 사람은 "/" 가 작업 화면으로 넘어가므로 home=1 로 첫 화면을 그대로 보여 준다 (2026-10-27 사용자 지시) */
/** 무료 체험 신청서 (첫 화면 맨 아래) */
export const CONSULT_HREF = "/?home=1#consult";
/** 신청서로 가는 버튼과 보내는 버튼의 이름 (공개 화면 어디서나 같게) */
export const CONSULT_LABEL = "2주 무료 체험 신청";
export const HOME_HREF = "/?home=1";
/** 첫 화면 구역으로 가는 머리줄 메뉴 (id = 구역 이름) */
export const HOME_NAV = [
  { id: "service", label: "서비스 소개" },
  { id: "work", label: "제작 예시" },
  { id: "process", label: "수정 과정" },
  { id: "trial", label: "무료 체험" },
] as const;

/** 주문서 상품 칸 아래 닫힌 상품 한 줄 (기준집 3장, 업종 줄과 같은 꼴) */
export const GOODS_SOON_LABEL = "준비 중인 상품";
/**
 * 주문서 업종 칸 아래 닫힌 업종 한 줄 (2026-11-27 카피·디자인 기준집 3장: 예전 "업데이트 예정" · "추후 업데이트" 두 줄은 시점이 없어
 * 손님이 차이를 알 수 없음 → 하나로. 일정이 정해진 업종에만 시점을 적는다)
 */
export const INDUSTRY_SOON_LABEL = "준비 중인 업종";

/**
 * 회사 정보 한 곳 (이용약관 · 개인정보처리방침 · 푸터가 같이 읽음, 2026-12-03 약관 전면 개정).
 * 대표가 사업자 등록 · 통신판매업 신고를 마치고 개인정보 보호책임자를 정하면 채운다. 비어 있는 칸은 약관 화면에 "사업자 등록 후 게시"로 나온다.
 * 지어내지 않는다 — 대표가 준 값만 넣는다. (공개 화면에 나가는 값이라 개인 메일 주소를 넣을지는 대표가 정함)
 */
export const COMPANY = {
  /** 상호 */ name: "",
  /** 대표자 */ ceo: "",
  /** 사업자등록번호 */ regNo: "",
  /** 통신판매업 신고번호 */ mailOrderNo: "",
  /** 사업장 주소 */ address: "",
  /** 고객 문의 · 개인정보 문의 이메일 */ email: "",
  /** 고객센터 전화 (없으면 빈 글) */ phone: "",
  /** 개인정보 보호책임자 (이름 · 직책, 예: "홍길동 · 대표") */ privacyOfficer: "",
} as const;

/**
 * 푸터 회사 정보 (통신판매업 표시, AGENT_SYNC P-002). 한 줄 = 칸 몇 개, " | " 로 이어 12px 로 보여 준다 (components/layout/SiteFooter).
 * COMPANY 를 채우면 여기서 줄을 만든다. 비어 있으면 회사 줄은 나오지 않는다.
 */
export const BUSINESS_LINES: string[][] = COMPANY.name
  ? [
      [`상호: ${COMPANY.name}`, ...(COMPANY.ceo ? [`대표: ${COMPANY.ceo}`] : [])],
      [...(COMPANY.regNo ? [`사업자등록번호: ${COMPANY.regNo}`] : []), ...(COMPANY.mailOrderNo ? [`통신판매업신고: ${COMPANY.mailOrderNo}`] : [])],
      ...(COMPANY.address ? [[`주소: ${COMPANY.address}`]] : []),
      [...(COMPANY.phone ? [`고객센터: ${COMPANY.phone}`] : []), ...(COMPANY.email ? [`이메일: ${COMPANY.email}`] : [])],
    ].filter((l) => l.length > 0)
  : [];

/**
 * 담당자 소개 (첫 화면 "담당자" 구역). 이름이 비어 있으면 구역이 나오지 않는다.
 * 공개 화면에 나가는 이름 · 얼굴이라 대표가 준 값만 넣는다. photo = public 아래 그림 주소, area = 맡는 지역.
 */
export const MANAGER = { name: "", role: "", photo: "", area: "" } as const;

/** 카카오톡 채널 주소 (푸터). 비어 있으면 나오지 않는다 */
export const KAKAO_CHANNEL_URL = "";
