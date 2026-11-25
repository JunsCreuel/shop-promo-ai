/**
 * 자주 묻는 질문 (2026-11-17 사용자 지시: 크몽 고객센터 형식 참고 — 내용이 아니라 형식).
 * 형식: 분류별 묶음 → "[분류] 질문" 목록 → 답변 화면(경로 · 제목 · 날짜 · 요약 한 문단 · 소제목 구역 · 번호 단계 · 같은 분류 질문 목록).
 * 답변은 지금 실제로 되는 것만 쓴다 (요금·크레딧 숫자는 lib/credits/plans.ts 와 같게, 고칠 때 같이).
 * 손님 화면이라 "AI" 라는 말은 쓰지 않는다 (CLAUDE.md).
 */
import { BLOG_PHOTOS_FREE, CREDIT_COST, SUB_EXTRAS, SUB_PLANS, SUBS_SHOWN, FIRST_PRICE, SHOWN_PRICE_ITEMS, cardsCost, fmtCredits, fmtWon, perkLabel, planCard } from "@/lib/credits/plans";

export type HelpSection = { title: string; body?: string[]; steps?: string[] };
export type HelpArticle = { slug: string; cat: HelpCategoryId; q: string; updated: string; lead: string; sections: HelpSection[] };

export const HELP_CATEGORIES = [
  { id: "about", label: "서비스 소개" },
  { id: "make", label: "만들기" },
  { id: "credit", label: "크레딧·요금제" },
  { id: "print", label: "다운로드·인쇄" },
  { id: "account", label: "계정" },
] as const;
export type HelpCategoryId = (typeof HELP_CATEGORIES)[number]["id"];

const D = "2026.11.17";
/** 요금제가 바뀐 날 (2026-11-18 스타터·프로·울트라) — 요금·크레딧 숫자를 쓰는 답변 */
const P = "2026.11.18";
/** 새 엔진(포스터·SNS 피드 디자인 4개)이 손님 화면에 들어간 날 — 만드는 순서·고치기·무료 체험 답변 */
const N = "2026.11.19";
const FREE = planCard("free");
/** 건당 가격표·월 구독으로 바꾼 날 (2026-11-24, lib/credits/plans.ts PRICE_ITEMS · SUB_PLANS) */
const R = "2026.11.24";
const PRICE_LINE = SHOWN_PRICE_ITEMS.map((p) => `${p.name} ${fmtWon(p.price)}원`).join(" · ");

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "what-is-promo",
    cat: "about",
    q: "PROMO는 어떤 서비스인가요?",
    updated: N,
    lead: "가게 이름과 알릴 내용을 적으면 서로 다른 디자인이 나오는 홍보물 제작 서비스예요. 가격·전화번호는 적은 그대로 들어가요.",
    sections: [
      { title: "만들 수 있는 것", body: ["포스터, 전단지, 웹 광고배너(가로 16:9), 인스타 피드(1:1), 메뉴판, 쿠폰(스탬프 적립 카드·할인권), 블로그 사진을 만들 수 있어요.", `인스타 카드뉴스 세트는 ${perkLabel("cards") === "유료 전용" ? "유료 요금제" : perkLabel("cards").replace(" 전용", "")}에서 만들 수 있어요.`] },
      { title: "이렇게 진행돼요", steps: ["만들 것을 고르고 가게 이름·업종·알릴 내용을 적어요.", "만들기를 누르면 디자인 2개가 나오고, 원하면 2개를 더 받아요.", "마음에 드는 디자인을 눌러 크게 보고 다운로드해요."] },
    ],
  },
  {
    slug: "no-design-skill",
    cat: "about",
    q: "디자인을 몰라도 쓸 수 있나요?",
    updated: N,
    lead: "네. 배치·글꼴·색은 PROMO가 정해요. 사장님은 나온 디자인 중에서 고르기만 하면 돼요.",
    sections: [
      { title: "고르는 것", body: ["디자인은 서로 다른 방향으로 나와요. 만들기 화면의 디자인 칸에서 원하는 느낌을 2개까지 미리 고를 수도 있어요."] },
      { title: "고치는 것", body: ["마음에 안 드는 디자인은 그 칸만 다른 디자인으로 바꿀 수 있어요. 전단지·X배너·현수막은 말로 고치거나 편집기에서 글자를 눌러 바로 고칠 수 있어요."] },
    ],
  },
  {
    slug: "how-to-make",
    cat: "make",
    q: "홍보물은 어떻게 만드나요?",
    updated: N,
    lead: "만들기 화면에서 칸을 채우고 만들기를 누르면 디자인 2개가 나와요.",
    sections: [
      {
        title: "만드는 순서",
        steps: [
          "만들기 화면에서 만들 것(포스터·SNS 피드·전단지·X배너·현수막)을 골라요.",
          "가게 이름, 업종, 알릴 내용을 적어요. 메뉴·가격, 혜택·기간, 전화·주소는 있으면 적어요.",
          "만들기를 누르면 디자인 2개가 하나씩 나오고, 다른 시안 2개 더 보기로 2개를 더 받아요. 전단지·X배너·현수막은 시안 4장 중 하나를 고르면 마무리돼요.",
          "마음에 드는 디자인을 눌러 크게 보고 다운로드해요.",
        ],
      },
      { title: "사진으로 내용 채우기", body: ["메뉴판·가격표·전단 사진을 올리고 “사진으로 내용 채우기”를 누르면 보이는 메뉴와 가격이 빈 칸에 채워져요. 크레딧은 쓰지 않아요."] },
    ],
  },
  {
    slug: "how-to-edit",
    cat: "make",
    q: "마음에 안 드는 부분은 어떻게 고치나요?",
    updated: N,
    lead: "포스터·SNS 피드는 마음에 안 드는 디자인을 다른 디자인으로 바꾸고, 전단지·X배너·현수막은 말로 고치거나 직접 고쳐요.",
    sections: [
      { title: "이 시안 다시 만들기 (포스터·인스타 피드)", body: ["시안마다 있는 “이 시안 다시 만들기”를 누르면 그 시안만 새로 나와요. 나머지 디자인은 그대로예요.", `한 번에 ${fmtCredits(CREDIT_COST.redraw)}크레딧을 써요.`] },
      { title: "말로 고치기 (전단지·X배너·현수막)", body: ["“제목 더 크게, 색은 따뜻하게”처럼 적으면 고친 새 버전이 나와요. 원본은 그대로 남아요.", `한 번에 ${fmtCredits(CREDIT_COST.edit)}크레딧을 써요.`] },
      { title: "직접 고치기 (전단지·X배너·현수막)", body: ["편집기에서 글자를 눌러 내용·크기·색·위치를 바로 바꿀 수 있어요. 크레딧을 쓰지 않아요."] },
    ],
  },
  {
    slug: "numbers-as-written",
    cat: "make",
    q: "가격이나 전화번호가 틀리게 나오지 않나요?",
    updated: N,
    lead: "가격·할인율·전화번호는 사장님이 적은 값을 그대로 써요.",
    sections: [
      { title: "글자 확인", body: ["포스터·SNS 피드는 디자인이 나올 때마다 그림 속 글자와 숫자를 적은 내용과 하나씩 맞춰 봐요. 다르면 다시 만들고, 맞는 것만 보여 드려요."] },
      { title: "꼭 확인해 주세요", body: ["걸기 전에 가격·기간·전화번호를 한 번 더 확인해 주세요."] },
      { title: "쓰지 않는 문구", body: ["효과를 과장하는 문구는 쓰지 않아요."] },
    ],
  },
  {
    slug: "credits",
    cat: "credit",
    q: "크레딧은 어떻게 쓰이나요?",
    updated: P,
    lead: `포스터·SNS 피드는 새 홍보물 한 번(디자인 2개 + 2개 더)에 ${fmtCredits(CREDIT_COST.full)}크레딧을 써요. 편집기에서 직접 고치고 다운로드하는 건 크레딧을 쓰지 않아요.`,
    sections: [
      {
        title: "크레딧을 쓰는 곳",
        steps: [`포스터·SNS 피드 새 홍보물 (디자인 2개 + 2개 더): ${fmtCredits(CREDIT_COST.full)}크레딧 · 휴무·시간표·가격표 같은 안내문은 디자인 2개 ${fmtCredits(CREDIT_COST.fullNotice)}크레딧 · 무료 체험은 디자인 2개 ${fmtCredits(CREDIT_COST.fullTrial)}크레딧`, `이 시안 다시 만들기 (한 장): ${fmtCredits(CREDIT_COST.redraw)}크레딧`, `글자·위치 수정하기 (한 장, 한 번 연 장은 다시 무료): ${fmtCredits(CREDIT_COST.split)}크레딧`, `사진 속 물건 따로 옮기기 (한 번): ${fmtCredits(CREDIT_COST.detach)}크레딧`, `사진 편집 (한 번): 배경 지우기 ${fmtCredits(CREDIT_COST.photoCut)} · 선명하게 ${fmtCredits(CREDIT_COST.photoSharp)} · 스튜디오 사진으로 ${fmtCredits(CREDIT_COST.photoStudio)}크레딧`, `전단지·X배너·현수막 새 디자인 (시안 4장 + 고른 시안 마무리): ${fmtCredits(CREDIT_COST.analyze)}크레딧`, `말로 고치기: ${fmtCredits(CREDIT_COST.edit)}크레딧`, `인스타 카드뉴스 한 세트 (6장): ${fmtCredits(cardsCost(6))}크레딧`, `블로그 사진 (정보성 글을 읽고 어울리는 사진 ${BLOG_PHOTOS_FREE}장까지, 유료 요금제): ${fmtCredits(CREDIT_COST.blogPhotos)}크레딧 · 그 뒤 한 장 다시 그리기 ${fmtCredits(CREDIT_COST.blogPhoto)}크레딧`, `메뉴판 (음식점·카페, 디자인 2장): ${fmtCredits(CREDIT_COST.menu)}크레딧`, `쿠폰 (스탬프 적립 카드·할인권, 같은 쿠폰은 처음 다운로드 때 한 번만): ${fmtCredits(CREDIT_COST.coupon)}크레딧`, `인쇄용 고화질 (유료 요금제): 사진 1장 처음 한 번 ${fmtCredits(CREDIT_COST.upscale)}크레딧`, "편집기에서 직접 고치기·다운로드: 0크레딧"],
      },
      { title: "실패했을 때", body: ["만들다가 실패하거나 글자 확인을 통과하지 못하면 그 몫의 크레딧을 돌려 드려요."] },
    ],
  },
  {
    slug: "free-trial",
    cat: "credit",
    q: "무료 체험에서는 무엇을 할 수 있나요?",
    updated: R,
    lead: `가입하면 ${fmtCredits(FREE.credits)}크레딧을 한 번 드려요. 홍보물 하나를 만들어 볼 수 있어요. 포스터·SNS 피드는 디자인 2개, 전단지·X배너·현수막은 시안 4장이 나와요.`,
    sections: [
      { title: "무료 체험 범위", steps: ["크기: 카드뉴스 빼고 모든 크기 (포스터·X배너·현수막·A4·SNS)", "저장: 워터마크가 들어간 미리보기", `보관: ${FREE.keep}`] },
      { title: "더 쓰려면", body: [`홍보물은 필요할 때 한 개씩 사요: ${PRICE_LINE} (처음 1개는 ${fmtWon(FIRST_PRICE)}원). 요금제 화면에서 단계마다 주는 것을 비교할 수 있어요.`] },
    ],
  },
  {
    slug: "payment",
    cat: "credit",
    q: "결제는 어떻게 하나요?",
    updated: R,
    lead: "결제는 지금 준비 중이에요.",
    sections: [
      { title: "홍보물", body: [`필요할 때 한 개씩 결제해요: ${PRICE_LINE}. 처음 1개는 ${fmtWon(FIRST_PRICE)}원이에요. 홍보물은 매달 빠져나가는 요금이 없어요.`] },
      // 구독은 열 때까지 숨김 (2026-11-25 사용자 "이벤트 세트랑 구독 숨기고")
      ...(SUBS_SHOWN ? [{ title: "매주 올리는 홍보물", body: [`인스타 피드·블로그를 꾸준히 올리면 월 구독이 좋아요: ${SUB_PLANS.map((p) => `${p.name} 월 ${fmtWon(p.price)}원 (${p.lines.slice(0, 2).join(" · ")})`).join(" / ")}. 넘게 쓰면 ${SUB_EXTRAS.map((x) => `${x.label} ${fmtWon(x.price)}원`).join(" · ")}.`] }] : []),
      { title: "준비되면", body: ["열리면 요금제 화면에서 바로 결제할 수 있어요."] },
    ],
  },
  {
    slug: "print-shop",
    cat: "print",
    q: "인쇄소에 바로 맡길 수 있나요?",
    updated: P,
    lead: "실제 인쇄 크기 그대로 다운로드해요.",
    sections: [
      { title: "인쇄 크기", steps: ["X배너: 600×1800mm", "현수막: 3000×900mm · 5000×900mm", "안내문: A4"] },
      { title: "포스터·SNS 피드", body: ["지금은 화면용 크기로 받아요. 인쇄 크기는 준비 중이에요."] },
      { title: "인쇄용 고화질", body: ["유료 요금제에서는 사진을 키운 인쇄용 고화질 파일을 받을 수 있어요. 무료 체험은 워터마크가 들어간 미리보기만 받을 수 있어요."] },
    ],
  },
  {
    slug: "save-on-phone",
    cat: "print",
    q: "휴대폰에서도 저장할 수 있나요?",
    updated: D,
    lead: "네. 휴대폰에서는 공유 창이 열려서 사진으로 저장하거나 인스타·카카오톡으로 바로 보낼 수 있어요.",
    sections: [
      { title: "공유 창이 안 열릴 때", body: ["“사진 저장” 버튼이 한 번 더 보여요. 누르면 다시 저장할 수 있어요."] },
      { title: "PC에서는", body: ["파일로 다운로드돼요."] },
    ],
  },
  {
    slug: "my-designs",
    cat: "print",
    q: "만든 디자인은 저장되나요?",
    updated: R,
    lead: "내 디자인에 자동으로 저장되고, 언제든 다시 열어 고칠 수 있어요.",
    sections: [{ title: "보관 기간", steps: [`${FREE.name}: ${FREE.keep}`, "결제한 홍보물: 내 디자인에 계속 보관"] }],
  },
  {
    slug: "sign-up",
    cat: "account",
    q: "어떤 계정으로 가입하나요?",
    updated: D,
    lead: "구글 계정으로 가입하고 로그인해요.",
    sections: [{ title: "처음 가입할 때", steps: ["구글 계정으로 계속하기를 눌러요.", "이용약관과 개인정보 수집·이용에 동의해요.", "가게 업종과 이름 같은 짧은 질문에 답하면 만들기 화면으로 가요."] }],
  },
  {
    slug: "stay-signed-in",
    cat: "account",
    q: "로그인 상태가 유지되나요?",
    updated: D,
    lead: "브라우저를 닫으면 로그아웃돼요. 다시 열면 구글 계정으로 한 번 더 로그인해 주세요.",
    sections: [{ title: "다시 로그인하기", steps: ["로그인을 눌러요.", "구글 계정으로 계속하기를 눌러요.", "보던 만들기 화면으로 돌아가요. 만든 디자인은 내 디자인에 그대로 있어요."] }],
  },
];

export const articlesOf = (cat: HelpCategoryId) => HELP_ARTICLES.filter((a) => a.cat === cat);
export const findArticle = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);
export const categoryLabel = (cat: HelpCategoryId) => HELP_CATEGORIES.find((c) => c.id === cat)?.label ?? "";
/** 목록에 보이는 질문 줄: "[분류] 질문" */
export const questionLine = (a: HelpArticle) => `[${categoryLabel(a.cat)}] ${a.q}`;
