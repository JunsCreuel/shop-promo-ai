import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import { CONSENT_VERSIONS } from "@/lib/security/consents";
import { LegalTitle, List, Section, Todo } from "../_components/Legal";

export const metadata: Metadata = { title: "이용약관" };

/**
 * 이용약관 (초안). 요금·환불 정책과 사업자 정보는 아직 정하지 않아 <Todo> 로 표시한다. (가격을 지어내지 않는다)
 * 내용을 바꾸면 src/lib/security/consents.ts 의 CONSENT_VERSIONS.terms 를 올린다.
 */
export default function TermsPage() {
  return (
    <article>
      <LegalTitle title="이용약관" version={CONSENT_VERSIONS.terms} />

      <Section title="제1조 (목적)">
        <p>
          이 약관은 <Todo />(이하 &quot;회사&quot;)가 제공하는 {SITE.name}(이하 &quot;서비스&quot;)를 이용할 때 회사와 회원(원장님) 사이의
          권리·의무와 책임을 정합니다.
        </p>
      </Section>

      <Section title="제2조 (서비스 내용)">
        <List
          items={[
            "원장님이 넣은 가게 정보로 가게 소개 페이지, 배너 이미지, 인스타그램·네이버 플레이스 글을 만들어 드립니다.",
            "글은 AI(인공지능)가 만들고, 원장님이 고르고 고쳐서 씁니다.",
            "요금제(라이트·스탠다드·프리미엄)에 따라 쓸 수 있는 기능과 월 생성 횟수가 다릅니다. 프리미엄에는 매니저 방문 관리가 포함됩니다.",
          ]}
        />
      </Section>

      <Section title="제3조 (회원가입과 계정)">
        <List
          items={[
            "회원가입은 이 약관과 개인정보 수집·이용에 동의하고, 이메일 인증을 마치면 완료됩니다. 결제와 가게 페이지 공개는 이메일 인증 뒤에 할 수 있습니다.",
            "계정(이메일·비밀번호)은 원장님 본인이 관리하며, 다른 사람에게 빌려주거나 넘길 수 없습니다.",
            "계정이 도용된 것 같으면 바로 비밀번호를 바꾸고(내 계정 화면) 회사에 알려 주세요.",
          ]}
        />
      </Section>

      <Section title="제4조 (요금과 결제)">
        <List
          items={[
            <>
              요금제별 월 이용료와 초기 세팅비: <Todo>(요금 정책 확인 필요)</Todo> — 요금제·결제 화면에 안내합니다.
            </>,
            "정기결제는 등록한 카드로 매달 같은 날 결제됩니다. 결제는 토스페이먼츠를 통해 이뤄집니다.",
            <>
              해지는 요금제·결제 화면에서 언제든 할 수 있으며, 이미 결제한 기간이 끝날 때까지 쓸 수 있습니다. 환불 기준:{" "}
              <Todo>(환불 정책 확인 필요)</Todo>
            </>,
            "결제에 실패하면 정해진 유예 기간 동안 다시 결제를 시도하고, 그래도 실패하면 이용이 멈출 수 있습니다.",
          ]}
        />
      </Section>

      <Section title="제5조 (AI 가 만든 글)">
        <List
          items={[
            "AI 가 만든 글은 틀리거나 과장될 수 있습니다. 공개하기 전에 원장님이 내용을 꼭 확인해 주세요.",
            "가격·시간·할인율·날짜 같은 숫자는 원장님이 넣은 가게 정보에서 그대로 보여 드립니다.",
            "의료 효과를 약속하는 표현 등 법령(의료법, 표시·광고법 등)에 어긋나는 표현은 쓰지 않도록 안내하지만, 최종 게시 책임은 게시한 원장님께 있습니다.",
          ]}
        />
      </Section>

      <Section title="제6조 (원장님의 의무)">
        <List
          items={[
            "다른 사람의 사진·글·상표를 허락 없이 올리지 않습니다.",
            "손님의 개인정보(이름·연락처 등)를 리뷰 글 등에 넣지 않습니다.",
            "서비스를 자동화 도구로 과도하게 부르거나, 다른 회원의 정보에 접근하려 하지 않습니다.",
          ]}
        />
      </Section>

      <Section title="제7조 (콘텐츠의 권리)">
        <p>
          원장님이 올린 가게 정보·사진의 권리는 원장님께 있습니다. 회사는 서비스를 제공하는 데 필요한 범위(페이지 표시, 배너 만들기, AI
          문구 생성)에서만 씁니다. 만든 페이지·배너·글은 원장님이 자유롭게 쓸 수 있습니다.
        </p>
      </Section>

      <Section title="제8조 (서비스 변경·중단)">
        <p>점검, 장애, 외부 서비스(Google Firebase, Anthropic, 토스페이먼츠 등) 문제로 서비스가 잠시 멈출 수 있습니다. 미리 알 수 있는 점검은 화면으로 알려 드립니다.</p>
      </Section>

      <Section title="제9조 (탈퇴와 이용 제한)">
        <List
          items={[
            "원장님은 언제든 내 계정 → 회원 탈퇴로 탈퇴할 수 있습니다. 탈퇴하면 개인정보처리방침에 따라 데이터를 지웁니다.",
            "약관을 어기거나 다른 회원에게 피해를 주면 이용을 제한할 수 있으며, 이때 이유를 알려 드립니다.",
          ]}
        />
      </Section>

      <Section title="제10조 (책임의 한계)">
        <p>
          회사는 고의나 중대한 과실이 없는 한, 원장님이 서비스로 만든 글을 게시해서 생긴 결과(매출 변화, 제3자와의 분쟁 등)에 책임을 지지
          않습니다. 세부 기준: <Todo>(법률 검토 필요)</Todo>
        </p>
      </Section>

      <Section title="제11조 (분쟁 해결)">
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
