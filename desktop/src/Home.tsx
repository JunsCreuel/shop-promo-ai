import { Icon } from "@/components/ui/Icon";
import { Bench } from "./Bench";
import { Mark } from "./icons";
import type { ProjectRow, SiteDesign } from "./studio";
import { WorkCards, type CardActions } from "./WorkCard";

const RECENT = 6;
type HomeProps = CardActions & {
  rows: readonly ProjectRow[];
  /** 사이트에서 만든 디자인. 로그인 전이면 빈 목록 */
  designs: readonly SiteDesign[];
  /** 자료를 먼저 가져와 시작. 끌어 놓은 파일이 있으면 그것으로 */
  onGet: (files?: File[]) => void;
  onAll: () => void;
};

/** 처음 화면: 만들 것을 결과물 모습으로 고르고, 만지던 작업을 이어 간다 */
export function Home({ rows, designs, onGet, onAll, ...act }: HomeProps) {
  return (
    <div
      data-home
      className="h-full overflow-y-auto px-12 pt-[clamp(12px,3vh,30px)] pb-12"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const files = [...e.dataTransfer.files];
        if (files.length) onGet(files);
      }}
    >
      <div className="mx-auto max-w-[1620px]">
        <section aria-labelledby="new-work">
          <div className="flex items-center justify-between">
            <h1 id="new-work" className="text-guide font-extrabold">
              새 작업
            </h1>
            <GetButton onClick={() => onGet()} />
          </div>
          <Bench className="mt-[clamp(8px,1.7vh,16px)]" onMake={(c) => act.onNew("", c)} />
        </section>
        {rows.length > 0 && (
          <section aria-labelledby="recent-work" className="mt-[clamp(16px,3.4vh,36px)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="recent-work" className="text-2xl leading-tight font-extrabold">
                최근 작업
              </h2>
              <button type="button" onClick={onAll} className="press flex h-11 items-center gap-2 rounded-btn pl-2 text-lg font-semibold">
                전체 보기
                <Mark name="right" />
              </button>
            </div>
            <WorkCards rows={rows.slice(0, RECENT)} designs={designs} label="최근 작업" {...act} />
          </section>
        )}
      </div>
    </div>
  );
}

/** 처음 화면과 빈 작업의 "자료부터 가져오기" */
export const GetButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="press flex h-12 items-center gap-2.5 rounded-btn border border-brand-500 bg-surface px-6 text-lg font-semibold hover:bg-brand-50">
    <Icon name="upload" className="h-6 w-6" />
    자료부터 가져오기
  </button>
);
