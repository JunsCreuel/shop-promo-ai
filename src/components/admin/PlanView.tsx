import type { P7Output } from "@/lib/ai/types";
import { shortDate } from "@/lib/admin/dates";
import { BANNER_TYPE_LABELS, DOER_LABELS, INSTAGRAM_TOPIC_LABELS, NEWS_TOPIC_LABELS, POST_FORMAT_LABELS } from "@/lib/admin/labels";
import type { ShopRefNames } from "@/lib/admin/types";
import { Badge } from "@/components/ui/Badge";

/**
 * 월간 계획(P7) 읽기 화면. AI 글은 모두 글자로만 그린다.
 * 메뉴·이벤트·사진은 id 대신 가게의 이름으로 보여 준다 (없으면 "지금은 없는 …").
 */
export function PlanView({ plan, refs, today }: { plan: P7Output; refs: ShopRefNames; today: string }) {
  const date = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? shortDate(d, today) : d);
  const ref = (table: Record<string, string>, id: string, missing: string) => (id ? (table[id] ?? missing) : "");

  return (
    <div className="space-y-5 text-[15px]">
      <section className="rounded-xl bg-brand-50 px-4 py-3">
        <h3 className="text-sm font-semibold text-brand-800">이번 달 목표</h3>
        <p className="mt-1 font-semibold text-ink">{plan.monthGoal.goal}</p>
        {plan.monthGoal.reason && <p className="mt-1 text-sm text-muted">{plan.monthGoal.reason}</p>}
      </section>

      <ListSection title="첫 주에 고칠 것" items={plan.setupTasks} />

      <div className="space-y-4">
        {plan.weeks.map((week) => (
          <section key={week.weekIndex} className="rounded-xl border border-line p-4" aria-label={`${week.weekIndex}주차`}>
            <h3 className="font-bold">
              {week.weekIndex}주차 <span className="font-normal text-muted">· {week.theme}</span>
            </h3>
            {week.instagramPosts.length + week.banners.length + week.placeNews.length === 0 && (
              <p className="mt-2 text-sm text-muted">이 주는 올릴 것이 없어요.</p>
            )}
            <ul className="mt-2 space-y-3">
              {week.instagramPosts.map((post, i) => (
                <li key={`p${i}`} className="text-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="brand">인스타그램</Badge>
                    <span className="font-semibold">{date(post.suggestedDate)}</span>
                    <span className="text-muted">
                      {INSTAGRAM_TOPIC_LABELS[post.topic]} · {POST_FORMAT_LABELS[post.format]} · {DOER_LABELS[post.doer]}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed">{post.detail}</p>
                  <RefLine
                    items={[
                      ["메뉴", ref(refs.menus, post.menuId, "지금은 없는 메뉴")],
                      ["이벤트", ref(refs.events, post.eventId, "지금은 없는 이벤트")],
                      ["공지", post.noticeText],
                      ["사진", ref(refs.photos, post.photoId, "지금은 없는 사진")],
                      ["새로 찍을 사진", post.photoNeeded],
                    ]}
                  />
                </li>
              ))}
              {week.banners.map((banner, i) => (
                <li key={`b${i}`} className="text-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="info">{BANNER_TYPE_LABELS[banner.bannerType]}</Badge>
                    {banner.neededBy && <span className="font-semibold">{date(banner.neededBy)}까지</span>}
                  </div>
                  <p className="mt-1 leading-relaxed">{banner.detail}</p>
                  <RefLine
                    items={[
                      ["이유", banner.reason],
                      ["이벤트", ref(refs.events, banner.eventId, "지금은 없는 이벤트")],
                      ["공지", banner.noticeText],
                    ]}
                  />
                </li>
              ))}
              {week.placeNews.map((news, i) => (
                <li key={`n${i}`} className="text-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="success">플레이스</Badge>
                    <span className="font-semibold">{date(news.suggestedDate)}</span>
                    <span className="text-muted">{NEWS_TOPIC_LABELS[news.topic]}</span>
                  </div>
                  <p className="mt-1 leading-relaxed">{news.detail}</p>
                  <RefLine
                    items={[
                      ["이벤트", ref(refs.events, news.eventId, "지금은 없는 이벤트")],
                      ["공지", news.noticeText],
                    ]}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <ListSection title="원장님께 부탁할 것" items={plan.ownerAsks} />
      <ListSection title="다음 리포트 때 여쭤볼 숫자" items={plan.checkMetrics} />
      <ListSection title="다음 방문 때 확인할 것" items={plan.nextVisitChecks} />
    </div>
  );
}

function RefLine({ items }: { items: Array<[string, string]> }) {
  const shown = items.filter(([, v]) => v);
  if (shown.length === 0) return null;
  return (
    <p className="mt-1 text-xs leading-relaxed text-muted">
      {shown.map(([k, v], i) => (
        <span key={k}>
          {i > 0 && " · "}
          {k}: {v}
        </span>
      ))}
    </p>
  );
}

function ListSection({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold text-muted">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
