import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { SiteNow, SitePage, SiteWant } from "./studio";

/** 이름에 맞춘 을 / 를 */
const WITH: Record<SitePage, string> = { poster: "포스터를", cards: "카드뉴스를", blog: "블로그를", designs: "내 디자인을" };
const NAME: Record<SitePage, string> = { poster: "포스터", cards: "카드뉴스", blog: "블로그", designs: "내 디자인" };

type SiteProps = { want: SiteWant; connected: boolean | null; work: string; onReady: () => void; onBack: () => void; onFree: () => void };

/** PROMO 제작 화면이 들어갈 자리. 본체가 이 자리에 맞춰 화면을 얹는다 (main.cjs openView). 못 열면 여기에 까닭과 "다시 열기"가 보인다 */
export function SitePanel({ want, connected, work, onReady, onBack, onFree }: SiteProps) {
  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<SiteNow>({ key: "", state: "idle" });
  const ready = useRef(onReady);
  const ask = useRef(want);
  useEffect(() => {
    ready.current = onReady;
    ask.current = want;
  });
  useEffect(
    () =>
      window.studio.onSite((next) => {
        setNow(next);
        if (next.state === "ready" && next.key === ask.current.key) ready.current();
      }),
    [],
  );
  const { key } = want;
  useEffect(() => {
    const el = box.current;
    if (!connected || !el) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      void window.studio.showSite(ask.current, { x: r.x, y: r.y, width: r.width, height: r.height });
    };
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => {
      watch.disconnect();
      void window.studio.hideSite();
    };
  }, [key, connected]);

  const name = NAME[want.page];
  const state = now.key === key ? now.state : "loading";
  const retry = () => {
    const r = box.current?.getBoundingClientRect();
    if (r) void window.studio.showSite({ ...want, again: true }, { x: r.x, y: r.y, width: r.width, height: r.height });
  };
  return (
    <div className="flex h-full flex-col">
      {want.work && (
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line-soft px-4">
          <Button variant="ghost" size="sm" onClick={onBack}>
            작업으로 돌아가기
          </Button>
          <p className="min-w-0 truncate text-sm font-semibold">{work}</p>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onFree}>
            이 작업과 연결 끊기
          </Button>
        </div>
      )}
      <div ref={box} aria-label={name} className="grid min-h-0 flex-1 place-items-center">
        {connected === null ? (
          <p role="status" className="text-base text-muted">
            로그인 확인 중
          </p>
        ) : !connected ? (
          <div className="w-80 space-y-5 text-center">
            <h1 className="font-display text-xl font-bold">{want.page === "designs" ? "로그인하면 저장한 디자인을 볼 수 있어요" : `로그인하면 ${want.page === "blog" ? "블로그 글을" : WITH[want.page]} 만들 수 있어요`}</h1>
            <Button block onClick={() => void window.studio.login()}>
              로그인
            </Button>
          </div>
        ) : state === "failed" ? (
          <div role="alert" className="w-80 space-y-5 text-center">
            <h1 className="font-display text-xl font-bold">{WITH[want.page]} 열지 못했어요</h1>
            <Button block onClick={retry}>
              다시 열기
            </Button>
          </div>
        ) : (
          <p role="status" className="text-base text-muted">
            {name} 여는 중
          </p>
        )}
      </div>
    </div>
  );
}
