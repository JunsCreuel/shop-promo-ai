import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { newProject, type Project } from "./project";
import type { ProjectRow } from "./studio";

const day = (iso: string) => new Date(iso).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

/** 이 컴퓨터에 저장한 릴스 작업 */
export function Home({ onOpen }: { onOpen: (p: Project) => void }) {
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [gone, setGone] = useState<ProjectRow | null>(null);
  const [error, setError] = useState("");
  useEffect(() => void window.studio.list().then(setRows), []);

  async function open(id: string) {
    const p = await window.studio.open(id).catch(() => null);
    if (p) onOpen(p);
    else setError("작업 파일을 열지 못했어요.");
  }
  async function create() {
    const p = newProject();
    await window.studio.save(p).then(
      () => onOpen(p),
      () => setError("새 작업을 저장하지 못했어요."),
    );
  }
  async function trash(row: ProjectRow) {
    setGone(null);
    await window.studio.trash(row.id).catch(() => setError("작업을 지우지 못했어요."));
    setRows(await window.studio.list());
  }

  return (
    <div className="h-full overflow-y-auto px-10 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">릴스</h1>
        <Button onClick={() => void create()}>새 릴스</Button>
      </div>
      {error && (
        <Notice tone="danger" className="mt-6">
          {error}
        </Notice>
      )}
      {rows?.length === 0 && <p className="mt-32 text-center text-base text-muted">저장한 릴스가 없어요.</p>}
      <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-6">
        {rows?.map((r) => (
          <li key={r.id} className="group relative">
            <button type="button" onClick={() => void open(r.id)} className="press block w-full text-left">
              <span className="block aspect-[9/16] overflow-hidden rounded-card bg-subtle">{r.cover && <img src={r.cover} alt="" className="h-full w-full object-cover" />}</span>
              <span className="mt-3 block truncate text-base font-semibold">{r.name}</span>
              <span className="block text-sm text-muted">{day(r.updatedAt)}</span>
            </button>
            <button
              type="button"
              aria-label={`${r.name} 지우기`}
              onClick={() => setGone(r)}
              className="press absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-btn bg-surface text-ink opacity-0 shadow-float group-focus-within:opacity-100 group-hover:opacity-100"
            >
              <Icon name="trash" />
            </button>
          </li>
        ))}
      </ul>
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
