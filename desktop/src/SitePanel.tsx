import { useContext, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { Covered, Go, Plain } from "./controls";
import type { SiteNow, SitePage, SiteWant } from "./studio";

/** 이름에 맞춘 을 / 를 */
const WITH: Record<SitePage, string> = { poster: "포스터를", cards: "카드뉴스를", blog: "블로그 글을", designs: "디자인을" };

type Way = { label: string; go: () => void };
type SiteProps = { want: SiteWant; connected: boolean | null; /** 열렸거나, 만들던 것이 저장돼 디자인 번호가 생겼을 때 */ onNow: (now: SiteNow) => void; /** 열 수 없을 때 돌아갈 곳 */ onBack: Way; /** 로그인 없이 할 수 있는 다른 길 */ other?: Way; /** 오른쪽 좁은 칸에 들어감 */ slim?: boolean };

/** PROMO 제작 화면이 들어갈 자리. 본체가 이 자리에 맞춰 화면을 얹는다 (main.cjs openSite). 위에 창이 열리면 화면을 치우고 그 모습을 그림으로 둔다 */
export function SitePanel({ want, connected, onNow, onBack, other, slim }: SiteProps) {
  const covered = useContext(Covered);
  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<SiteNow>({ key: "", work: "", room: null, state: "idle", design: "", used: false });
  const [still, setStill] = useState("");
  const tell = useRef(onNow);
  const ask = useRef(want);
  useEffect(() => {
    tell.current = onNow;
    ask.current = want;
  });
  useEffect(
    () =>
      window.studio.onSite((next) => {
        if (next.key !== ask.current.key) return;
        setNow(next);
        if (next.state === "ready") tell.current(next);
      }),
    [],
  );
  const { key } = want;
  useEffect(() => {
    const el = box.current;
    if (!connected || !el || covered) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      void window.studio.showSite(ask.current, { x: r.x, y: r.y, width: r.width, height: r.height });
    };
    const watch = new ResizeObserver(place);
    watch.observe(el);
    // 크기는 그대로인데 자리만 옮겨질 때
    window.addEventListener("resize", place);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", place);
      void window.studio.hideSite(true).then(setStill);
    };
  }, [key, connected, covered]);

  const head = slim ? "text-base font-bold" : "text-xl font-bold";
  const ways = slim ? "flex flex-col items-center gap-1" : "flex justify-center gap-2";
  const state = now.key === key ? now.state : "loading";
  const retry = () => {
    const r = box.current?.getBoundingClientRect();
    if (r) void window.studio.showSite({ ...want, again: true }, { x: r.x, y: r.y, width: r.width, height: r.height });
  };
  const leave = [onBack, ...(other ? [other] : [])].map((w) => (
    <Plain key={w.label} className="h-11! text-base!" onClick={w.go}>
      {w.label}
    </Plain>
  ));
  return (
    <div ref={box} className={cn("relative grid h-full place-items-center", slim ? "bg-surface px-5" : "bg-line-soft")}>
      {connected === null ? (
        <p role="status" className="text-base text-muted">
          로그인 확인 중
        </p>
      ) : !connected ? (
        <div className="space-y-5 text-center">
          <h1 className={head}>로그인하면 {WITH[want.page]} 만들 수 있어요</h1>
          <div className={ways}>
            {leave}
            <Go onClick={() => void window.studio.login()}>로그인</Go>
          </div>
        </div>
      ) : state === "denied" ? (
        <div role="alert" className="space-y-5 text-center">
          <h1 className={head}>관리자 계정으로 로그인해 주세요</h1>
          <p className="text-base text-body">지금 계정에 없는 권한: 사이트 제작 화면</p>
          <div className={ways}>
            {leave}
            <Go onClick={() => void window.studio.logout().then(() => window.studio.login())}>다른 계정으로 로그인</Go>
          </div>
        </div>
      ) : state === "failed" ? (
        <div role="alert" className="space-y-5 text-center">
          <h1 className={head}>{WITH[want.page]} 열지 못했어요</h1>
          <div className={ways}>
            {leave}
            <Go onClick={retry}>다시 열기</Go>
          </div>
        </div>
      ) : state === "ready" && still ? (
        <img src={still} alt="" className="absolute inset-0 h-full w-full" />
      ) : (
        <p role="status" className="text-base text-muted">
          여는 중
        </p>
      )}
    </div>
  );
}
