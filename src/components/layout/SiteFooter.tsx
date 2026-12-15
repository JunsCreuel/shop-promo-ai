import Link from "next/link";
import { BUSINESS_LINES, KAKAO_CHANNEL_URL } from "@/config/site";

/**
 * 공용 푸터 (2026-11-17 사용자 지시: 크몽 푸터 형식 — 왼쪽 회사 정보 여러 줄 12px 회색 " | " 구분, 오른쪽 링크 14px, 개인정보처리방침만 굵게).
 * 회사 정보는 config/site.ts BUSINESS_LINES 를 채우면 그대로 나온다 (비어 있으면 회사 줄 없이). 카카오톡 채널은 KAKAO_CHANNEL_URL 이 있을 때만.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-line-soft py-10">
      <div className="mx-auto flex max-w-[1120px] flex-col-reverse gap-6 px-5 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1 text-xs leading-5 text-muted">
          {BUSINESS_LINES.map((l, i) => (
            <p key={i}>{l.join(" | ")}</p>
          ))}
          <p>호스팅 사업자: Google Cloud (Firebase App Hosting)</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 text-sm text-body">
          {KAKAO_CHANNEL_URL && (
            <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:text-ink">
              카카오톡 채널
            </a>
          )}
          <Link href="/help" className="inline-flex min-h-11 items-center hover:text-ink">
            자주 묻는 질문
          </Link>
          <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-ink">
            이용약관
          </Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center font-bold text-ink">
            개인정보처리방침
          </Link>
        </nav>
      </div>
    </footer>
  );
}
