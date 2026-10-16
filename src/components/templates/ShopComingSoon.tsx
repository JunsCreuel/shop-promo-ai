import { Icon } from "@/components/ui/Icon";

/**
 * 손님용 "준비 중" 안내 (비공개 가게, 구독이 끝난 가게).
 * 가게 정보(이름 포함)는 하나도 보여 주지 않는다. 검색에도 나오지 않게 페이지에서 noindex 를 건다.
 */
export function ShopComingSoon() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface px-6 py-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Icon name="store" className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-[19px] font-bold text-ink">가게 페이지를 준비하고 있어요</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">조금 뒤에 다시 찾아 주세요.</p>
      </div>
    </main>
  );
}
