import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { StudioShell } from "@/components/layout/StudioShell";
import { RecentWorks } from "@/components/layout/RecentWorks";
import { DeleteAccountButton } from "@/components/auth/DeleteAccountButton";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { INDUSTRIES } from "@/components/auto-banner/brief";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getOnboarding } from "@/lib/onboarding/store";
import { getProfile } from "@/lib/profile/store";
import { EMPTY_PROFILE } from "@/lib/profile/types";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { TasteSection } from "@/components/profile/TasteList";
import { getTaste } from "@/lib/taste/store";
import { EMPTY_TASTE } from "@/lib/taste/tastes";
import { accountOf, remainLabel } from "@/components/auto-banner/usage";

export const metadata: Metadata = { title: "마이페이지" };

/**
 * 내 정보 (/me, 2026-11-19 사용자 지시 "로그인했을 때 마이페이지에서 로그아웃할 수 있는 기능").
 * 계정(구글) · 요금제와 남은 크레딧 · 가게(가입 후 질문 답) · 바로가기 · 로그아웃 · 회원 탈퇴(관리자는 없음).
 */
export default async function MePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/me");
  const [credits, ob, profile, taste] = await Promise.all([
    getCreditStatus(user).catch(() => null),
    getOnboarding(user.uid).catch(() => null),
    getProfile(user.uid).catch(() => EMPTY_PROFILE),
    getTaste(user).catch(() => EMPTY_TASTE),
  ]);
  const industry = INDUSTRIES.find((i) => i.id === ob?.industry)?.label ?? "";

  return (
    <StudioShell admin={user.role === "manager"} owner={user.uid}>
      <div className="lg:h-full lg:overflow-y-auto">
        <div className="mx-auto max-w-[640px] space-y-6 px-5 py-12">
          <h1 className="text-2xl font-bold">마이페이지</h1>

          {/* 내 디자인 (2026-11-20 사용자 "마이페이지에 내 디자인, 바로바로 작업물 확인") — 최근 작업 + 전체 보기.
              작업이 없으면 RecentWorks 가 아무것도 그리지 않으니 빈 테두리 카드도 숨김 (P-012 C) */}
          <section className="rounded-card border border-line-soft px-5 py-4 empty:hidden">
            <RecentWorks />
          </section>

          <Section title="계정">
            <Row label="이름" value={user.name || "—"} />
            <Row label="이메일" value={user.email || "—"} />
            <Row label="로그인" value="Google 계정" />
          </Section>

          <Section
            title="요금제"
            action={
              <Link
                href="/pricing"
                className="press inline-flex h-10 items-center rounded-btn border border-line px-4 text-sm font-semibold text-ink hover:bg-subtle"
              >
                요금제 보기
              </Link>
            }
          >
            {/* 결제를 열 때까지 관리자가 준 등급 이름(스타터·프로)은 관리자 화면에만 (2026-11-25 팀장 결정 L3, 요금제팀 P-003 12-7) */}
            <Row
              label="이용 중인 요금제"
              value={
                !credits
                  ? "—"
                  : credits.unlimited
                    ? "관리자"
                    : credits.plan === "free"
                      ? "무료 체험"
                      : "유료 이용 중"
              }
            />
            {/* 남은 양 = 이용 횟수 (2026-11-25 팀장 결정, usage.ts) */}
            <Row
              label="잔여 이용 횟수"
              value={
                credits
                  ? credits.unlimited
                    ? "제한 없음"
                    : (remainLabel(accountOf(credits), credits.balance, credits.trial) ?? "—")
                  : "—"
              }
            />
          </Section>

          {/* 가게 정보 (2026-11-22 결정 15): 저장하면 만들기·쿠폰·사진 포스터에 미리 채워짐. 가입 질문 답은 미리 채우지 않음 */}
          <Section title={ob?.who === "personal" ? "이름·연락처" : "가게 정보"}>
            {industry && <Row label="업종" value={industry} />}
            <ProfileForm initial={profile} personal={ob?.who === "personal"} />
          </Section>

          <TasteSection initial={taste} />

          <Section title="바로가기">
            <Shortcut href="/designs" label="내 디자인" />
            <Shortcut href="/help" label="자주 묻는 질문" />
            <Shortcut href="/terms" label="이용약관" />
            <Shortcut href="/privacy" label="개인정보처리방침" />
          </Section>

          <LogoutButton className="h-12 w-full justify-center gap-2 rounded-btn border border-line text-base font-semibold text-ink hover:bg-subtle" />
          {user.role === "owner" && <DeleteAccountButton />}
        </div>
      </div>
    </StudioShell>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-card border border-line-soft px-5 py-4">
      <div className="flex items-center justify-between gap-3 pb-2">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {action}
      </div>
      <div className="divide-y divide-line-soft">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 text-sm">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-semibold text-ink">{value}</span>
    </div>
  );
}

function Shortcut({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between py-3 text-sm text-ink hover:text-brand-700"
    >
      {label}
      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-faint"
        aria-hidden
      >
        <path d="M8 5l5 5-5 5" />
      </svg>
    </Link>
  );
}
