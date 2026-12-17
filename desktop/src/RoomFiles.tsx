import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import type { Result } from "./Bar";
import { draftInfo, draftName, type Draft, type Facts, type Order } from "./roomDrafts";
import { mediaUrl } from "./project";
import { Mark } from "./icons";
import { picOf } from "./Originals";
import { Count, FREE, Quiet, Tool } from "./RoomParts";

export type RoomView = { at: "brief" } | { at: "draft" | "compare"; draft: string } | { at: "source"; source: string };

type FilesProps = {
  project: string;
  view: RoomView;
  drafts: readonly Draft[];
  sources: readonly Source[];
  others: readonly Result[];
  facts: Facts;
  order: Order | undefined;
  /** 가져오지 못한 시안 수 */
  lost: number;
  full: boolean;
  onAgain: () => void;
  onView: (v: RoomView) => void;
  onOpen: (key: string) => void;
  onGet: () => void;
  onFacts: () => void;
};

/** 왼쪽: 시안 · 받은 자료 · 의뢰 정보 */
export function RoomFiles({ project, view, drafts, sources, others, facts, order, lost, full, onAgain, onView, onOpen, onGet, onFacts }: FilesProps) {
  const rows = [...drafts].reverse();
  return (
    <>
      <section className="p-5 max-[1150px]:p-4">
        <h2 className="flex items-center justify-between text-[16px] font-bold">
          작업 파일 <Count>{drafts.length + sources.length}</Count>
        </h2>
        <Group>매장 포스터</Group>
        <ul className="-mx-2">
          {!rows.length && <li className="px-2 py-2 text-[13px] text-muted">의뢰 접수 중</li>}
          {rows.map((d) => (
            <File key={d.id} pic={mediaUrl(project, d.file)} name={draftName(d, drafts)} info={draftInfo(d)} on={(view.at === "draft" || view.at === "compare") && view.draft === d.id} onClick={() => onView({ at: "draft", draft: d.id })} />
          ))}
        </ul>
        {lost > 0 && (
          <p role="alert" className="mt-1 flex items-center justify-between gap-2 text-[13px] text-danger">
            가져오지 못한 시안 {lost}장
            <Quiet onClick={onAgain}>다시 가져오기</Quiet>
          </p>
        )}
        <div className="flex items-center justify-between">
          <Group>받은 자료</Group>
          <Quiet className="mt-3 -mr-2" disabled={full} title={full ? "자료 12개까지" : undefined} onClick={onGet}>
            <Icon name="plus" className="h-4 w-4" />
            자료 넣기
          </Quiet>
        </div>
        {sources.length > 0 && (
          <ul className="-mx-2">
            {sources.map((s) => (
              <File key={s.id} pic={picOf(project, s)} name={s.shows || s.name} info={[s.kind === "photo" ? "사진 원본" : "영상 원본", order?.said.length && order.sent.includes(s.id) && "대화에 넣음"].filter(Boolean).join(" · ")} on={view.at === "source" && view.source === s.id} onClick={() => onView({ at: "source", source: s.id })} />
            ))}
          </ul>
        )}
        {others.length > 0 && (
          <>
            <Group>다른 결과물</Group>
            <ul className="-mx-2">
              {others.map((r) => (
                <File key={r.key} pic={r.pic} name={r.name} info={r.old ? "거래 조건 바뀜" : "열기"} on={false} onClick={() => onOpen(r.key)} />
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="border-t border-line-soft p-5 max-[1150px]:p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold">의뢰 정보</h2>
          <Tool label="의뢰 정보 모두 보기" className="-mr-2" onClick={onFacts}>
            <Mark name="grow" className="h-4 w-4" />
          </Tool>
        </div>
        <dl className="mt-1">
          <Row name="매장">{facts.shop}</Row>
          <Row name="용도">{facts.use}</Row>
          <Row name="형식">{facts.kind}</Row>
          <Row name="인쇄 규격">{order?.print}</Row>
          <Row name="가격">{facts.price}</Row>
        </dl>
        {facts.said && <p className="mt-4 max-h-44 overflow-y-auto rounded-[7px] bg-[#f0f3ed] px-3 py-3 text-[13px] leading-relaxed whitespace-pre-line">{`“${facts.said}”`}</p>}
      </section>
    </>
  );
}
const Group = ({ children }: { children: ReactNode }) => <h3 className="mt-[18px] mb-1.5 text-xs font-semibold text-muted">{children}</h3>;
const Row = ({ name, children }: { name: string; children: string | undefined }) => (
  <div className="mt-[11px] flex gap-2 text-[13px]">
    <dt className="w-[61px] shrink-0 text-muted">{name}</dt>
    <dd className={cn("min-w-0 font-medium", !children && "text-muted")}>{children || FREE}</dd>
  </div>
);
function File({ pic, name, info, on, onClick }: { pic: string; name: string; info: string; on: boolean; onClick: () => void }) {
  return (
    <li className="my-1">
      <button type="button" aria-current={on || undefined} onClick={onClick} className={cn("press flex w-full items-center gap-3 rounded-[8px] p-2 text-left hover:bg-brand-50/60", on && "bg-brand-50 text-brand-500 shadow-[inset_0_0_0_1px_#d0dbcc] hover:bg-brand-50")}>
        <span className="grid h-[50px] w-[38px] shrink-0 place-items-center overflow-hidden rounded-[4px] bg-subtle shadow-[0_1px_3px_#1e392022]">{pic && <img src={pic} alt="" className="h-full w-full object-cover" />}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{name}</span>
          <span className="block truncate text-xs text-muted" title={info}>
            {info}
          </span>
        </span>
        {on && <Icon name="check" className="h-4 w-4" />}
      </button>
    </li>
  );
}
