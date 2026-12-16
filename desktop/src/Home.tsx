import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { TextButton, day } from "./fields";
import { CHANNELS, newProject, type Project } from "./project";
import type { ProjectRow } from "./studio";
import { nextRev } from "./useProject";

const byShop = (rows: readonly ProjectRow[]) => {
  const shops = new Map<string, ProjectRow[]>();
  for (const r of rows) {
    const shop = r.shop.trim() || "가게 이름 없음";
    shops.set(shop, [...(shops.get(shop) ?? []), r]);
  }
  return [...shops];
};
const stateOf = (r: ProjectRow, shop: boolean) => [shop && r.shop.trim(), r.channels.map((c) => CHANNELS[c]).join(" · "), r.until && `마감 ${r.until}`, r.version && `릴스 ${r.version.n}차 ${r.version.ok ? "확정" : "확인 전"}`].filter(Boolean).join("  |  ");

/** 이 컴퓨터에 저장한 홍보 건. 수정 요청이 남은 것이 먼저, 나머지는 가게별로 */
export function Home({ onOpen }: { onOpen: (p: Project) => void }) {
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [gone, setGone] = useState<ProjectRow | null>(null);
  const [find, setFind] = useState("");
  const [error, setError] = useState("");
  useEffect(() => void window.studio.list().then(setRows), []);

  const open = (id: string) => window.studio.open(id).then(onOpen, () => setError("작업 파일을 열지 못했어요."));
  async function create(shop = "") {
    const p = newProject();
    p.brief.shop = shop;
    await window.studio.save(p, nextRev()).then(
      () => onOpen(p),
      () => setError("새 작업을 저장하지 못했어요."),
    );
  }
  const copy = (id: string) => window.studio.copy(id).then(open, () => setError("작업을 복사하지 못했어요."));
  const bring = () => window.studio.bring().then((id) => (id ? open(id) : undefined), () => setError("PROMO 스튜디오에서 저장한 사본 폴더가 아니에요."));
  async function trash(row: ProjectRow) {
    setGone(null);
    await window.studio.trash(row.id).catch(() => setError("작업을 지우지 못했어요."));
    setRows(await window.studio.list());
  }

  const word = find.trim();
  const shown = (rows ?? []).filter((r) => !word || `${r.name} ${r.shop}`.includes(word));
  const asked = shown.filter((r) => r.asks > 0);
  const list = (all: readonly ProjectRow[], shop = false) => (
    <ul className="divide-y divide-line-soft rounded-card border border-line-soft">
      {all.map((r) => (
        <li key={r.id} className="group flex items-center gap-2 pr-3">
          <button type="button" onClick={() => void open(r.id)} className="press flex min-w-0 flex-1 items-center gap-4 p-3 text-left">
            <span className="h-16 w-9 shrink-0 overflow-hidden rounded-print bg-subtle">{r.cover && <img src={r.cover} alt="" className="h-full w-full object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold">{r.name}</span>
              <span className="block truncate text-sm whitespace-pre text-body">{stateOf(r, shop)}</span>
            </span>
            {r.asks > 0 && <span className="shrink-0 text-sm font-semibold text-brand-700">수정 요청 {r.asks}건</span>}
            <span className="w-36 shrink-0 text-right text-sm text-muted">{day(r.updatedAt)}</span>
          </button>
          <TextButton onClick={() => void copy(r.id)}>복사</TextButton>
          <button type="button" aria-label={`${r.name} 지우기`} onClick={() => setGone(r)} className="press p-2 text-muted hover:text-ink">
            <Icon name="trash" />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="h-full overflow-y-auto px-10 py-8">
      <div className="flex items-center gap-2">
        <h1 className="mr-auto font-display text-2xl font-bold">작업</h1>
        <div className="w-56">
          <Input aria-label="가게 · 작업 찾기" placeholder="가게 · 작업 찾기" value={find} onChange={(e) => setFind(e.target.value)} />
        </div>
        <Button variant="secondary" onClick={() => void bring()}>
          사본 열기
        </Button>
        <Button onClick={() => void create()}>새 홍보</Button>
      </div>
      {error && (
        <Notice tone="danger" className="mt-6">
          {error}
        </Notice>
      )}
      {rows?.length === 0 && <p className="mt-32 text-center text-base text-muted">저장한 작업 없음</p>}
      {asked.length > 0 && (
        <section className="mt-8 space-y-3">
          <h2 className="font-display text-base font-bold">수정 요청</h2>
          {list(asked, true)}
        </section>
      )}
      {byShop(shown.filter((r) => !r.asks)).map(([shop, all]) => (
        <section key={shop} className="mt-8 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">{shop}</h2>
            {all[0].shop.trim() && <TextButton onClick={() => void create(all[0].shop.trim())}>이 가게의 새 홍보</TextButton>}
          </div>
          {list(all)}
        </section>
      ))}
      <Modal
        open={gone !== null}
        onClose={() => setGone(null)}
        title="이 작업을 지울까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setGone(null)}>
              취소
            </Button>
            <Button variant="danger" onClick={() => gone && void trash(gone)}>
              휴지통으로 보내기
            </Button>
          </>
        }
      >
        <p className="text-base">{gone?.name}</p>
      </Modal>
    </div>
  );
}
