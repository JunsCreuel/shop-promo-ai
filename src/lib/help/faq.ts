/**
 * 자주 묻는 질문 (2026-11-17 사용자 지시: 크몽 고객센터 형식 참고 — 내용이 아니라 형식).
 * 형식: 분류별 묶음 → "[분류] 질문" 목록 → 답변 화면(경로 · 제목 · 날짜 · 요약 한 문단 · 소제목 구역 · 번호 단계 · 같은 분류 질문 목록).
 * 답변은 지금 실제로 되는 것만 쓴다 (요금·크레딧 숫자는 lib/credits/plans.ts 와 같게, 고칠 때 같이).
 * 손님 화면이라 "AI" 라는 말은 쓰지 않는다 (CLAUDE.md).
 * 관리 서비스의 계약 · 비용 질문은 lib/care/service.ts CARE_FAQ 를 그대로 읽는다 (첫 화면 질문과 같은 글).
 */
import { MAKER_OPEN, SELF_OPEN } from "@/lib/site/areas";
import { CARE_ASK, CARE_PACKAGES, SUB_EXTRAS, SUB_PLANS, SUBS_SHOWN, fmtMan, fmtWon, planCard } from "@/lib/credits/plans";
import { CARE_FAQ } from "@/lib/care/service";

export type HelpSection = { title: string; body?: string[]; steps?: string[] };
export type HelpArticle = { /** 손님이 스스로 만들 때의 안내 — MAKER_OPEN 이 꺼져 있으면 목록에서 숨김 */ maker?: boolean; /** 로그인 · 결제 · 다운로드 · 내 디자인 안내 — SELF_OPEN 이 꺼져 있으면 목록에서 숨김 */ self?: boolean; slug: string; cat: HelpCategoryId; q: string; updated: string; lead: string; sections: HelpSection[] };

export const HELP_CATEGORIES = [
  { id: "about", label: "서비스 소개" },
  { id: "care", label: "계약 · 비용" },
  { id: "make", label: "만들기" },
  { id: "credit", label: "요금제·이용 횟수" },
  { id: "print", label: "다운로드·인쇄" },
  { id: "account", label: "계정" },
] as const;
export type HelpCategoryId = (typeof HELP_CATEGORIES)[number]["id"];

/** 답변 문구를 모두 다시 쓴 날 (대표 "전부 적용" — 문구 45개, 세는 말은 건 · 회 · 종) */
const U = "2026.12.04";
/** 관리 서비스 안내를 더하거나 고친 날 */
const U2 = "2026.12.17";
const FREE = planCard("free");

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "what-is-promo",
    cat: "about",
    q: "PROMO는 어떤 서비스인가요?",
    updated: U2,
    lead: "가게 홍보를 매달 대신 맡는 관리 서비스입니다. 홍보 계획 제안부터 게시물 · 포스터 제작, 업로드까지 진행합니다.",
    sections: [{ title: "진행 과정", steps: ["상담 신청", "첫 주 인터뷰 30분 · 방문 촬영", "매월 25일 다음 달 홍보 계획 캘린더 제안", "매주 1회 승인분 업로드"] }],
  },
  {
    slug: "vs-outsourcing",
    cat: "about",
    q: "홍보물 외주와 무엇이 다른가요?",
    updated: U2,
    lead: "외주는 건마다 맡기고, PROMO는 월 단위로 홍보 계획부터 업로드까지 맡습니다.",
    sections: [
      { title: "PROMO가 하는 일", steps: ["다음 달 홍보 계획 제안", "게시물 · 포스터 제작, 글자 대조", "승인분 업로드, 포스터 인쇄 · 배송"] },
      { title: "담당자가 하는 일", steps: ["방문 촬영", "올리기 전 확인 · 손질", "사장님과 연락"] },
      { title: "사장님이 하는 일", steps: ["첫 주 인터뷰 30분", "캘린더 · 시안 승인"] },
    ],
  },
  {
    slug: "monthly-scope",
    cat: "about",
    q: "한 달에 몇 건까지 맡길 수 있나요?",
    updated: U2,
    lead: "패키지마다 한 달 건수가 정해져 있습니다.",
    sections: CARE_PACKAGES.map((p) => ({ title: p.price ? `${p.name} · 월 ${fmtMan(p.price)}` : `${p.name} · ${CARE_ASK}`, steps: [...(p.base ? [p.base] : []), ...p.items, ...(p.note ? [p.note] : [])] })),
  },
  {
    slug: "no-design-skill",
    maker: true,
    cat: "about",
    q: "디자인 경험이 없어도 이용할 수 있나요?",
    updated: U,
    lead: "네, 배치와 글꼴, 색상은 PROMO가 구성해요. 완성된 시안 중에서 선택하시면 돼요.",
    sections: [
      { title: "디자인 선택", body: ["원하는 디자인을 2종까지 미리 지정할 수 있어요."] },
      { title: "디자인 수정", body: ["문구 수정, 디테일 수정, 시안 재생성을 이용할 수 있어요."] },
    ],
  },
  {
    slug: "how-to-make",
    maker: true,
    cat: "make",
    q: "홍보물은 어떻게 제작하나요?",
    updated: U,
    lead: "PROMO와 대화하며 홍보 내용을 입력하면 시안 2종이 제작돼요.",
    sections: [
      { title: "제작 순서", steps: ["업종과 홍보 내용 입력", "매장명·가격·기간 확인", "시안 2종 제작 (전단지는 4종)", "다운로드"] },
      { title: "사진으로 내용 채우기", body: ["메뉴판이나 가격표 사진을 올리고 “사진으로 내용 채우기”를 누르면 메뉴와 가격이 자동으로 입력돼요. 이용 횟수는 차감되지 않아요."] },
    ],
  },
  {
    slug: "how-to-edit",
    maker: true,
    cat: "make",
    q: "시안은 어떻게 수정하나요?",
    updated: U,
    lead: "결과 화면에서 문구 수정, 디테일 수정, 시안 재생성을 이용할 수 있어요. 전단지는 수정 요청과 직접 편집을 이용해요.",
    sections: [
      { title: "문구 수정 · 디테일 수정 · 시안 재생성 (포스터·인스타 피드)", body: ["문구 수정은 글자, 디테일 수정은 색상·배경·배치를 변경해요. 시안 재생성은 해당 시안만 새로 제작해요. 각 1회 사용돼요."] },
      { title: "수정 요청 (전단지)", body: ["수정할 내용을 입력하면 새 버전이 제작되고 원본은 유지돼요.", "누를 때마다 1회 사용돼요."] },
      { title: "직접 편집 (전단지)", body: ["글자의 내용, 크기, 색상, 위치를 변경할 수 있어요. 이용 횟수는 차감되지 않아요."] },
    ],
  },
  {
    slug: "numbers-as-written",
    self: true,
    cat: "make",
    q: "가격이나 전화번호가 잘못 표기되지는 않나요?",
    updated: U,
    lead: "가격, 할인율, 전화번호는 입력한 내용 그대로 표기돼요.",
    sections: [
      { title: "표기 검수 (포스터·인스타 피드)", body: ["시안의 글자와 숫자를 입력한 내용과 대조하고, 일치하는 시안만 제공해요."] },
      { title: "게시 전 확인", body: ["가격, 기간, 전화번호를 한 번 더 확인해 주세요."] },
    ],
  },
  {
    slug: "credits",
    maker: true,
    cat: "credit",
    // 2026-11-25 팀장 결정: 손님 화면 단위 = 이용 횟수 (크레딧 숫자는 안쪽 계산 단위로만, P-003 7장)
    q: "이용 횟수는 어떻게 차감되나요?",
    updated: U,
    lead: "홍보물 1건에 시안 2종이 제작되고, 2종을 추가로 받을 수 있어요. 직접 편집과 다운로드는 차감되지 않아요.",
    sections: [
      {
        title: "차감 기준",
        steps: [
          "새 홍보물 1건: 포스터·인스타 피드·웹 광고배너 (시안 2종 + 추가 2종) · 휴무·시간표·가격표 같은 안내문 (시안 2종) · 전단지 (시안 4종)",
          "문구 수정 · 디테일 수정 · 시안 재생성: 각 1회",
          "수정 요청 (전단지): 1회",
          "사진 편집(배경 지우기 · 선명하게 · 스튜디오 사진으로): 각 1회",
          "인쇄용 고화질: 1회 사용 시 같은 디자인으로 3번까지 다운로드",
          "직접 편집·다운로드: 차감되지 않음",
        ],
      },
      { title: "제작 실패 시", body: ["제작에 실패하거나 표기 검수를 통과하지 못하면 이용 횟수를 돌려 드려요."] },
    ],
  },
  {
    slug: "free-trial",
    maker: true,
    cat: "credit",
    q: "무료 체험에는 무엇이 포함되나요?",
    updated: U,
    lead: "가입 시 홍보물 1건(시안 2종, 전단지는 4종)을 무료로 제작할 수 있어요.",
    sections: [
      { title: "무료 체험 범위", steps: ["제작 품목: 포스터 · 전단지 · 인스타 피드 · 웹 광고배너 중 1건", "다운로드: 워터마크 포함 파일", `보관: ${FREE.keep}`] },
    ],
  },
  {
    slug: "payment",
    self: true,
    cat: "credit",
    q: "결제는 어떻게 하나요?",
    updated: U,
    lead: "결제 기능은 준비 중이에요.",
    sections: [
      // 구독은 열 때까지 숨김 (2026-11-25 사용자 "이벤트 세트랑 구독 숨기고")
      ...(SUBS_SHOWN ? [{ title: "매주 올리는 홍보물", body: [`인스타 피드·블로그를 꾸준히 올리면 월 구독이 좋아요: ${SUB_PLANS.map((p) => `${p.name} 월 ${fmtWon(p.price)}원 (${p.lines.slice(0, 2).join(" · ")})`).join(" / ")}. 넘게 쓰면 ${SUB_EXTRAS.map((x) => `${x.label} ${fmtWon(x.price)}원`).join(" · ")}.`] }] : []),
    ],
  },
  {
    slug: "print-shop",
    maker: true,
    cat: "print",
    q: "인쇄소에 바로 맡길 수 있나요?",
    updated: U,
    lead: "인쇄용 고화질 파일을 다운로드해 맡길 수 있어요.",
    sections: [
      { title: "전단지 크기", steps: ["A4 (210×297mm)"] },
      { title: "포스터", body: ["다운로드 후 인쇄용 고화질을 선택할 수 있어요."] },
      { title: "인쇄용 고화질", body: ["인쇄용 고화질은 유료 이용 시 제공돼요. 무료 체험은 워터마크 포함 파일만 제공돼요."] },
    ],
  },
  {
    slug: "save-on-phone",
    self: true,
    cat: "print",
    q: "휴대폰에서도 저장할 수 있나요?",
    updated: U,
    lead: "네, 다운로드를 누르면 사진으로 저장하거나 인스타그램·카카오톡으로 바로 공유할 수 있어요.",
    sections: [
      { title: "공유 창이 열리지 않을 때", body: ["화면에 표시되는 “사진 저장”을 눌러 주세요."] },
      { title: "PC에서는", body: ["파일로 다운로드돼요."] },
    ],
  },
  {
    slug: "my-designs",
    self: true,
    cat: "print",
    q: "제작한 디자인은 저장되나요?",
    updated: U,
    lead: "내 디자인에 자동 저장되며, 보관 기간 동안 다시 열어 수정할 수 있어요.",
    sections: [{ title: "보관 기간", steps: [`${FREE.name}: ${FREE.keep}`, "결제한 홍보물: 내 디자인에 계속 보관"] }],
  },
  {
    slug: "sign-up",
    maker: true,
    cat: "account",
    q: "어떤 계정으로 가입하나요?",
    updated: U,
    lead: "구글 계정으로 가입할 수 있어요.",
    sections: [{ title: "처음 가입할 때", steps: ["구글 계정으로 계속하기를 눌러요.", "이용약관과 개인정보 수집·이용에 동의해요.", "매장 정보를 입력하면 만들기 화면으로 이동해요."] }],
  },
  {
    slug: "stay-signed-in",
    self: true,
    cat: "account",
    q: "로그인 상태가 유지되나요?",
    updated: U,
    lead: "로그인할 때 “로그인 상태 유지”를 선택하면 최대 14일간 유지돼요. 선택하지 않으면 브라우저를 닫을 때 로그아웃돼요.",
    sections: [{ title: "다시 로그인하기", steps: ["로그인을 눌러요.", "구글 계정으로 계속하기를 눌러요.", "이전 화면으로 돌아가며, 제작한 디자인은 내 디자인에 유지돼요."] }],
  },
  // 계약 · 비용: 첫 화면 질문과 같은 글 (질문 하나에 답 한 문단)
  ...CARE_FAQ.map((f): HelpArticle => ({ slug: f.slug, cat: "care", q: f.q, updated: U2, lead: f.a, sections: [] })),
];

/** 목록에 보이는 글만 (주소로 연 예전 글은 findArticle 로 그대로 열림) */
export const articlesOf = (cat: HelpCategoryId) => HELP_ARTICLES.filter((a) => a.cat === cat && (MAKER_OPEN || !a.maker) && (SELF_OPEN || !a.self));
export const findArticle = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);
export const categoryLabel = (cat: HelpCategoryId) => HELP_CATEGORIES.find((c) => c.id === cat)?.label ?? "";
/** 목록에 보이는 질문 줄: "[분류] 질문" */
export const questionLine = (a: HelpArticle) => `[${categoryLabel(a.cat)}] ${a.q}`;
