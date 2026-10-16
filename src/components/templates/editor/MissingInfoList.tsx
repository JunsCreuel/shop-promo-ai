import Link from "next/link";
import { SHOP_EDIT_HREF } from "@/lib/templates/readiness";
import { Icon } from "@/components/ui/Icon";

/** AI 가 "원장님이 입력해 주시면 좋은 정보"라고 알려 준 것 + 가게 정보 화면 바로가기 */
export function MissingInfoList({ items, title = "이 정보를 넣으면 더 좋은 문구가 나와요" }: { items: string[]; title?: string }) {
  const unique = [...new Set(items.map((i) => i.trim()).filter(Boolean))];
  if (unique.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm leading-relaxed">
        {unique.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <Link href={SHOP_EDIT_HREF} className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-amber-900 underline underline-offset-4">
        가게 정보 입력하기
        <Icon name="chevronRight" className="h-4 w-4" />
      </Link>
    </div>
  );
}
