import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Logo } from "@/components/ui/Logo";
import { Modal } from "@/components/ui/Modal";
import { Art } from "./Art";
import { Go, More, Plain } from "./controls";
import { clock, day } from "./fields";
import { CHANNELS, knownShops, type ChannelId } from "./project";
import type { Reference } from "@/lib/reels/reference";
import type { ProjectRow, SiteDesign } from "./studio";
import { WorkPic, stateOf } from "./WorkPic";
import type { Door } from "./Workspace";

export type LibraryPage = "media" | "refs" | "shops" | "designs";
type HomeProps = {
  rows: readonly ProjectRow[];
  /** 사이트에서 만든 디자인. 로그인 전이면 빈 목록 */
  designs: readonly SiteDesign[];
  refs: readonly Reference[];
  connected: boolean | null;
  error: string;
  onOpen: (id: string, door?: Door) => void;
  onNew: (shop?: string, make?: ChannelId) => void;
  onCopy: (id: string) => void;
  onTrash: (id: string) => void;
  onBring: () => void;
  onPage: (p: LibraryPage) => void;
};
const MANY = 12;
const WORK: Record<ChannelId, string> = { reels: "영상 편집", poster: "디자인 제작", cards: "슬라이드 제작", blog: "콘텐츠 작성" };

/** 처음 화면: 만들 것을 결과물 모습으로 고르고, 만지던 작업을 이어 간다 */
export function Home({ rows, designs, refs, connected, error, onOpen, onNew, onCopy, onTrash, onBring, onPage }: HomeProps) {
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [gone, setGone] = useState<ProjectRow | null>(null);
  const word = find.trim();
  const found = word ? rows.filter((r) => `${r.name} ${r.shop}`.includes(word)) : [];
  const tile = (r: ProjectRow) => {
    const design = designs.find((d) => d.work === r.id);
    const [ask] = r.open;
    return (
      <li key={r.id} className="w-40">
        <button type="button" onClick={() => onOpen(r.id)} className="press block w-full text-left">
          <span className="flex h-52 items-end">
            <WorkPic row={r} design={design} className="h-52" />
          </span>
          <span className="mt-3 block truncate text-sm text-muted">{r.shop.trim() || "가게 선택 전"}</span>
          <span className="block truncate text-base font-bold">{r.name || "이름 없음"}</span>
        </button>
        <div className="flex items-start">
          <div className="min-w-0 flex-1 text-sm">
            {ask ? (
              <button type="button" title={ask.text} onClick={() => onOpen(r.id, { ask: ask.id })} className="press -ml-1 block max-w-full rounded-print px-1 text-left hover:bg-ink/5">
                <b className="block truncate text-brand-700">{stateOf(r, design)}</b>
                <span className="block truncate">
                  <span className="mr-1 text-muted tabular-nums">{ask.at === null ? "전체" : clock(ask.at)}</span>
                  {ask.text}
                </span>
              </button>
            ) : (
              <p className="truncate font-semibold">{stateOf(r, design)}</p>
            )}
          </div>
          <More
            label={`${r.name} 더보기`}
            items={[
              { label: "작업 복사", onClick: () => onCopy(r.id) },
              ...(r.shop.trim() ? [{ label: "이 가게의 새 홍보", onClick: () => onNew(r.shop.trim()) }] : []),
              { label: "휴지통으로 보내기", onClick: () => setGone(r) },
            ]}
          />
        </div>
        <p className="-mt-1 text-sm text-muted tabular-nums">{day(r.updatedAt)}</p>
      </li>
    );
  };
  const shelf = (list: readonly ProjectRow[], label: string) => (
    <ul aria-label={label} className="flex flex-wrap gap-x-7 gap-y-9">
      {list.map(tile)}
    </ul>
  );
  const shops = useMemo(() => {
    const out = new Map<string, ProjectRow[]>();
    for (const r of rows) out.set(r.shop.trim(), [...(out.get(r.shop.trim()) ?? []), r]);
    return [...out];
  }, [rows]);

  return (
    <div className="flex h-full flex-col">
      <header className="relative z-40 flex h-16 shrink-0 items-center gap-1 bg-surface px-8">
        <Logo className="text-lg" />
        <div className="ml-auto w-64">
          <Input aria-label="가게 · 작업 찾기" placeholder="가게 · 작업 찾기" value={find} onChange={(e) => setFind(e.target.value)} className="h-10!" />
        </div>
        {connected === false && <Plain onClick={() => void window.studio.login()}>로그인</Plain>}
        <More
          items={[
            { label: "저장한 사본 열기", onClick: onBring },
            { label: connected ? "로그아웃" : "로그인", onClick: () => void (connected ? window.studio.logout() : window.studio.login()), disabled: connected === null },
          ]}
        />
      </header>
      <div data-home className="min-h-0 flex-1 overflow-y-auto">
        {error && (
          <p role="alert" className="px-8 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {word ? (
          <div className="p-8">{found.length ? shelf(found, "찾은 작업") : <p className="text-base text-muted">찾은 작업 없음</p>}</div>
        ) : (
          <>
            <section aria-labelledby="new-work" className="bg-line-soft px-8 pt-6 pb-7 [--art:clamp(180px,29vh,320px)]">
              <div className="flex items-center">
                <h1 id="new-work" className="text-2xl font-bold">
                  새로 만들기
                </h1>
                <Plain className="ml-auto" onClick={() => onNew()}>
                  <Icon name="image" className="h-4 w-4" />
                  자료부터 가져오기
                </Plain>
              </div>
              <ul className="mx-auto mt-4 grid max-w-[1400px] grid-cols-[1fr_1.1fr_1.5fr_1.1fr] items-end">
                {(Object.keys(CHANNELS) as ChannelId[]).map((c) => (
                  <li key={c}>
                    <button type="button" onClick={() => onNew("", c)} className="press group flex w-full flex-col items-center rounded-card pt-2 pb-1">
                      <span aria-hidden className="transition-transform duration-200 group-hover:-translate-y-2 motion-reduce:transform-none">
                        <Art channel={c} />
                      </span>
                      <span className="mt-5 text-xl font-bold">{CHANNELS[c]}</span>
                      <span className="text-sm text-body">{WORK[c]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            {rows.length > 0 && (
              <section aria-labelledby="recent-work" className="px-8 pt-8">
                <div className="mb-5 flex min-h-10 items-center">
                  <h2 id="recent-work" className="text-xl font-bold">
                    최근 작업
                  </h2>
                  {rows.length > MANY && (
                    <Plain className="ml-auto" onClick={() => setAll(!all)}>
                      {all ? "최근 작업만" : `가게별 모든 작업 ${rows.length}개`}
                    </Plain>
                  )}
                </div>
                {!all
                  ? shelf(rows.slice(0, MANY), "최근 작업")
                  : shops.map(([shop, list]) => (
                      <div key={shop} className="mb-10">
                        <div className="mb-3 flex items-center gap-2">
                          <h3 className="text-base font-bold">{shop || "가게 선택 전"}</h3>
                          {shop && <Plain onClick={() => onNew(shop)}>이 가게의 새 홍보</Plain>}
                        </div>
                        {shelf(list, shop || "가게 선택 전")}
                      </div>
                    ))}
              </section>
            )}
            <Library rows={rows} designs={designs} refs={refs} onPage={onPage} />
          </>
        )}
      </div>
      <Modal
        open={gone !== null}
        onClose={() => setGone(null)}
        title="이 작업을 지울까요?"
        footer={
          <>
            <Plain className="h-11!" onClick={() => setGone(null)}>
              취소
            </Plain>
            <Go
              onClick={() => {
                if (gone) onTrash(gone.id);
                setGone(null);
              }}
            >
              휴지통으로 보내기
            </Go>
          </>
        }
      >
        <p className="text-base">{[gone?.shop.trim(), gone?.name].filter(Boolean).join(" · ")}</p>
      </Modal>
    </div>
  );
}

/** 완성작 = 파일로 저장한 포스터 시안 · 릴스 시안 · 사이트에 저장한 디자인 */
export const doneCount = (rows: readonly ProjectRow[], designs: readonly SiteDesign[]) => rows.reduce((n, r) => n + (r.version ? 1 : 0) + (r.poster?.saves.length ?? 0), 0) + designs.length;

/** 모아 둔 것 넷. 실제로 든 것의 그림과 수만 보인다 */
function Library({ rows, designs, refs, onPage }: Pick<HomeProps, "rows" | "designs" | "refs" | "onPage">) {
  const media = [...new Map(rows.flatMap((r) => r.media).map((m) => [m.id, m])).values()];
  const shops = knownShops(rows);
  const done = [...rows.flatMap((r) => r.poster?.saves.map((s) => s.thumb) ?? []), ...designs.flatMap((d) => (d.thumb ? [d.thumb] : [])), ...rows.flatMap((r) => (r.version ? [r.cover] : []))];
  const one = (page: LibraryPage, label: string, count: number, unit: string, pics: ReactNode) => (
    <li key={page}>
      <button type="button" onClick={() => onPage(page)} className="press block w-full rounded-btn text-left hover:bg-subtle">
        <span aria-hidden className="flex h-28 gap-1 overflow-hidden rounded-btn bg-line-soft">
          {pics}
        </span>
        <span className="flex items-baseline gap-2 px-1 py-2.5">
          <b className="truncate text-base">{label}</b>
          <span className="shrink-0 text-sm text-muted tabular-nums">{count ? `${count}${unit}` : "없음"}</span>
        </span>
      </button>
    </li>
  );
  const strip = (pics: readonly string[]) => pics.filter(Boolean).slice(0, 4).map((p, i) => <img key={i} src={p} alt="" className="h-full min-w-0 flex-1 object-cover" />);
  return (
    <section aria-labelledby="library" className="px-8 pt-12 pb-12">
      <h2 id="library" className="mb-5 text-xl font-bold">
        제작 자료실
      </h2>
      <ul className="grid grid-cols-4 gap-6">
        {one("media", "보유 사진 · 영상", media.length, "개", strip(media.map((m) => m.thumb)))}
        {one("refs", "디자인 레퍼런스", refs.length, "개", strip(refs.map((r) => r.thumb)))}
        {one(
          "shops",
          "매장별 브랜드 자료",
          shops.length,
          "곳",
          shops.slice(0, 3).map((s) => (
            <span key={s.name} className="relative min-w-0 flex-1">
              {s.cover && <img src={s.cover} alt="" className="h-full w-full object-cover" />}
              <span className="absolute inset-x-0 bottom-0 truncate bg-surface/90 px-2 py-1 text-xs font-semibold">{s.name}</span>
            </span>
          )),
        )}
        {one("designs", "이전 완성작", doneCount(rows, designs), "개", strip(done))}
      </ul>
    </section>
  );
}
