import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import { CONSENT_VERSIONS } from "@/lib/security/consents";
import { FIRST_PRICE, PLAN_CARDS, PRICE_ITEMS, SUB_EXTRAS, SUB_ITEM_DISCOUNT, SUB_PLANS, SUB_TERMS, subMonthly } from "@/lib/credits/plans";
import { LegalTitle, List, Section, Table, Todo } from "../_components/Legal";

export const metadata: Metadata = { title: "이용약관" };

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/**
 * 이용약관 (초안, 2026-10-21 AI 홍보물 셀프 사이트 기준으로 다시 씀).
 * 요금 표는 lib/credits/plans.ts 를 그대로 보여 준다 (숫자를 따로 적지 않음, 2026-11-24 건당 가격표).
 * 환불 세부·사업자 정보·관할 법원은 아직 정하지 않아 <Todo> 로 둔다. 출시 전 법률 검토 필요.
 * 내용을 바꾸면 src/lib/security/consents.ts 의 CONSENT_VERSIONS.terms 를 올린다.
 */
export default function TermsPage() {
  // 2026-11-24 건당 가격표 + 월 구독 (lib/credits/plans.ts PRICE_ITEMS · SUB_PLANS, 요금제·확장 전략): 홍보물은 한 개씩, 매주 올리는 것은 구독
  const free = PLAN_CARDS.find((p) => p.id === "free");
  return (
    <article>
      <LegalTitle title="이용약관" version={CONSENT_VERSIONS.terms} />

      <Section title="제1조 (목적)">
        <p>
          이 약관은 <Todo />(이하 &quot;회사&quot;)가 제공하는 {SITE.name}(이하 &quot;서비스&quot;)를 이용할 때 회사와 회원(이하
          &quot;사장님&quot;) 사이의 권리·의무와 책임을 정합니다.
        </p>
      </Section>

      <Section title="제2조 (용어)">
        <List
          items={[
            "회원: 이 약관에 동의하고 구글 계정으로 가입한 사람(사장님)",
            "결과물: 서비스로 만든 배너·포스터·현수막·SNS 이미지와 그 안의 문구·사진",
          ]}
        />
      </Section>

      <Section title="제3조 (서비스 내용)">
        <List
          items={[
            "사장님이 적은 문장·가게 정보·사진으로 AI(인공지능)가 홍보물의 디자인·문구·사진을 만들어 드립니다.",
            "만든 결과는 말로 고치기, 화면에서 바로 고치기, 편집기로 다듬고 실제 인쇄 크기로 다운로드할 수 있습니다.",
            "만든 디자인은 내 디자인에 저장되며, 보관 기간은 요금제에 따라 다릅니다(제8조).",
            "요금제에 따라 고를 수 있는 스타일·크기, 저장 화질, 시장 조사·인쇄용 고화질 같은 기능이 다릅니다. 자세한 내용은 요금제 화면에 안내합니다.",
          ]}
        />
      </Section>

      <Section title="제4조 (회원가입과 계정)">
        <List
          items={[
            "회원가입은 구글 계정으로 로그인하고 이 약관과 개인정보 수집·이용에 동의하면 완료됩니다.",
            "계정은 사장님 본인이 관리하며, 다른 사람에게 빌려주거나 넘길 수 없습니다.",
            "계정이 도용된 것 같으면 구글 계정 보안을 먼저 확인하고 회사에 알려 주세요.",
          ]}
        />
      </Section>

      <Section title="제5조 (요금·결제)">
        <List
          items={[
            "가입하면 무료 체험을 한 번 드립니다. 무료 체험 결과물에는 워터마크가 들어가고, 미리보기 화질로 다운로드합니다.",
            `홍보물은 필요할 때 한 개씩 결제합니다(${PRICE_ITEMS.map((p) => p.name).join("·")}). 처음 사는 1개는 기본 단계를 ${won(FIRST_PRICE)}에 드립니다. 단계마다 주는 것은 아래 표와 요금제 화면에 적힌 대로입니다.`,
            `월 구독(${SUB_PLANS.map((p) => p.name).join("·")})은 매달 자동결제되며, 결제한 날 그달 쓸 수 있는 양이 채워집니다. 쓰지 않은 양은 다음 달로 넘어가지 않습니다.`,
            `월 구독은 ${SUB_TERMS.map((t) => `${t.months === 12 ? "연간" : `${t.months}개월`} 선결제 ${Math.round(t.discount * 100)}%`).join(", ")} 할인으로 한 번에 결제할 수도 있습니다. 스탠다드 구독 중에는 건당 홍보물을 ${Math.round(SUB_ITEM_DISCOUNT * 100)}% 할인합니다.`,
            "요금제 화면에 적힌 금액은 부가세가 포함된 실제 결제 금액입니다.",
            "처리에 실패한 작업은 차감하지 않거나 바로 돌려 드립니다.",
            "결제는 결제대행사(토스페이먼츠 예정)를 통해 이뤄집니다.",
          ]}
        />
        <Table head={["상품", "금액 (부가세 포함)", "주는 것"]} rows={[...PRICE_ITEMS.map((p) => [p.name, `한 개 ${won(p.price)}`, p.lines.join(", ")]), ...SUB_PLANS.map((p) => [`구독 ${p.name}`, `월 ${won(p.price)}`, p.lines.join(", ")]), ["구독 중 더 쓰기", "한 번씩", SUB_EXTRAS.map((x) => `${x.label} ${won(x.price)}`).join(", ")]]} />
      </Section>

      <Section title="제6조 (해지와 환불)">
        <List
          items={[
            "월 구독 자동결제는 요금제 화면에서 언제든 해지할 수 있고, 이미 결제한 기간이 끝날 때까지 쓸 수 있습니다.",
            // 2026-11-24 사용자 결정 "환불은 쓴 달 정가로 빼줘" (연간 20% 할인은 그대로)
            `6개월·연간 선결제를 중간에 해지하면, 이미 쓴 달(시작한 달 포함)은 할인 없는 월 정가로 계산해 결제한 금액에서 빼고 나머지를 돌려 드립니다. 뺀 금액이 결제한 금액보다 크면 돌려 드릴 금액은 없습니다. 예: ${SUB_PLANS[0].name} 연간 ${won(subMonthly(SUB_PLANS[0].price, 0.2) * 12)}을 결제하고 3개월 쓴 뒤 해지하면 ${won(subMonthly(SUB_PLANS[0].price, 0.2) * 12)} − ${won(SUB_PLANS[0].price)} × 3 = ${won(subMonthly(SUB_PLANS[0].price, 0.2) * 12 - SUB_PLANS[0].price * 3)}을 돌려 드립니다.`,
            <>
              환불 기준: <Todo>(환불 정책 확인 필요 — 예: 결제한 홍보물을 아직 만들지 않았으면 7일 이내 전액 환불)</Todo>
            </>,
            "결제한 홍보물·월 요금의 남은 양은 현금으로 바꾸거나 다른 사람에게 넘길 수 없습니다.",
            "결제에 실패하면 다시 결제를 시도하고, 그래도 실패하면 유료 기능 이용이 멈출 수 있습니다.",
          ]}
        />
      </Section>

      <Section title="제7조 (AI 결과물과 사장님의 확인)">
        <List
          items={[
            "AI 가 만든 문구·사진·배치는 틀리거나 어색할 수 있습니다. 인쇄하거나 게시하기 전에 꼭 확인해 주세요.",
            "가격·할인율·기간·전화번호는 사장님이 적은 내용만 쓰도록 만들어져 있으며, 자료에 없는 숫자는 서버가 지웁니다.",
            "시장 조사(주변 시세·다른 가게 참고)는 웹에서 찾은 참고 정보이며 정확성을 보장하지 않습니다. 조사한 가격을 배너에 쓸지는 사장님이 판단합니다.",
            "의료 효과를 약속하는 표현처럼 법령(의료법, 표시·광고의 공정화에 관한 법률 등)에 어긋나는 표현은 쓰지 않도록 만들어져 있지만, 결과물을 게시한 책임은 게시한 사장님께 있습니다.",
          ]}
        />
      </Section>

      <Section title="제8조 (결과물의 권리와 보관)">
        <List
          items={[
            "사장님이 올린 가게 정보·사진의 권리는 사장님께 있습니다. 회사는 결과물을 만들고 보관하는 데 필요한 범위에서만 씁니다.",
            "사장님은 만든 결과물을 가게 홍보에 자유롭게(인쇄·SNS·광고 포함) 쓸 수 있습니다.",
            "AI 가 만든 사진·문구는 법적으로 저작권 보호가 제한될 수 있고, 다른 회원도 비슷한 결과를 얻을 수 있습니다.",
            // 2026-11-24 사용자 "네이버 글꼴 조항도 약관에 넣어줘" (네이버 글꼴 라이선스 — public/fonts/licenses/NAVER-font-license.txt)
            "결과물에 네이버 글꼴(마루 부리·나눔스퀘어 네오)을 쓴 경우, 그 이미지는 네이버의 글꼴 홍보에 쓰일 수 있습니다. 원하지 않으시면 네이버에 요청할 수 있습니다.",
            `보관 기간: ${free?.name ?? "무료 체험"} ${free?.keep ?? "7일"}, 결제한 홍보물은 계정을 유지하는 동안. 기간이 지난 디자인은 지워질 수 있습니다.`,
          ]}
        />
      </Section>

      <Section title="제9조 (하지 말아야 할 일)">
        <List
          items={[
            "다른 사람의 사진·글·상표·로고를 허락 없이 올리거나 결과물에 넣는 일",
            "사실과 다른 가격·혜택, 허위·과장 광고, 법으로 금지된 상품·업종의 홍보물을 만드는 일",
            "손님의 개인정보(이름·연락처 등)를 결과물에 넣는 일",
            "자동화 도구로 서비스를 과도하게 부르거나, 요금제 제한·워터마크를 우회하거나, 다른 회원의 정보에 접근하려는 일",
          ]}
        />
      </Section>

      <Section title="제10조 (서비스 변경·중단)">
        <p>
          점검, 장애, 외부 클라우드·AI 서비스나 결제대행사 문제로 서비스가 잠시 멈출 수 있습니다. 미리 알 수 있는
          점검은 화면으로 알려 드립니다. 기능·요금제를 바꿀 때는 시행 전에 알려 드립니다.
        </p>
      </Section>

      <Section title="제11조 (탈퇴와 이용 제한)">
        <List
          items={[
            "사장님은 언제든 탈퇴할 수 있습니다. 탈퇴하면 개인정보처리방침에 따라 계정과 저장한 디자인을 지웁니다.",
            "약관을 어기거나 다른 사람에게 피해를 주면 이용을 제한할 수 있으며, 이때 이유를 알려 드립니다.",
          ]}
        />
      </Section>

      <Section title="제12조 (책임의 한계)">
        <p>
          회사는 고의나 중대한 과실이 없는 한, 사장님이 결과물을 게시·인쇄해서 생긴 결과(매출 변화, 인쇄 비용, 제3자와의 분쟁 등)에 책임을
          지지 않습니다. 세부 기준: <Todo>(법률 검토 필요)</Todo>
        </p>
      </Section>

      <Section title="제13조 (분쟁 해결)">
        <p>
          분쟁은 먼저 서로 협의해서 풀고, 소송이 필요하면 <Todo>(관할 법원 확인 필요)</Todo> 을 관할 법원으로 합니다.
        </p>
      </Section>

      <Section title="사업자 정보">
        <List
          items={[
            <>
              상호·대표자: <Todo />
            </>,
            <>
              사업자등록번호·통신판매업 신고번호: <Todo />
            </>,
            <>
              주소·연락처: <Todo />
            </>,
          ]}
        />
        <p className="text-sm text-muted">
          개인정보 처리에 관한 내용은{" "}
          <Link href="/privacy" className="underline underline-offset-2">
            개인정보처리방침
          </Link>
          을 확인해 주세요.
        </p>
      </Section>
    </article>
  );
}
