import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import type { SitePage } from "./studio";

const NAME: Record<SitePage, string> = { poster: "포스터", cards: "카드뉴스", blog: "블로그", designs: "내 디자인" };

/** PROMO 제작 화면이 들어갈 자리. 본체가 이 자리에 맞춰 화면을 얹는다 (main.cjs openView) */
export function SitePanel({ page, connected }: { page: SitePage; connected: boolean | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!connected || !el) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      void window.studio.showSite(page, { x: r.x, y: r.y, width: r.width, height: r.height });
    };
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => {
      watch.disconnect();
      void window.studio.hideSite();
    };
  }, [page, connected]);

  if (connected === false)
    return (
      <div className="grid h-full place-items-center">
        <div className="w-80 space-y-5 text-center">
          <h1 className="font-display text-xl font-bold">{NAME[page]} 제작은 로그인이 필요해요</h1>
          <Button block onClick={() => void window.studio.login()}>
            로그인
          </Button>
        </div>
      </div>
    );
  return <div ref={box} className="h-full" aria-label={NAME[page]} />;
}
