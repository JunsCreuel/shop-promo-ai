"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Stage } from "react-konva";
import { SharpLayer } from "@/components/banner-editor/SharpLayer";
import QRCode from "qrcode";
import { BANNER_SIZES } from "../banner-editor/templates";
import { LayerNode } from "../banner-editor/nodes";
import { setDraft } from "../banner-editor/draft";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import { EXAMPLE_SPECS, REMIX_SPECS, type BannerSpec, type Facts } from "./bannerSpec";
import { composeSpec } from "./specRender";

/**
 * 설계도로 그린 정보형 X배너 예시 (/create/templates).
 * 앞 3장은 예뻐졌다 웰니스 스튜디오 실제 배너를 설계도로 옮긴 것(AI 아트디렉터의 모범 답안),
 * 뒤 2장은 같은 블록을 새로 조합한 예다. 사진은 편집기에서 넣고, QR 은 예약 주소를 넣으면 만들어진다.
 */
const XBANNER = BANNER_SIZES.find((s) => s.id === "xbanner")!;
const SPECS: BannerSpec[] = [...EXAMPLE_SPECS, ...REMIX_SPECS];
const FACTS: Omit<Facts, "qr"> = { phone: "010-9419-2121", address: "부산 남구 신선로 566 GS하이츠자이 401동 141-2호", contactLabel: "예약 및 문의 · 네이버 예약 가능", cta: "지금 예약하기" };

export default function InfoTemplates() {
  const router = useRouter();
  const [fontFamily] = useState(() => canvasSansFamily());
  const [tick, setTick] = useState(0);
  const [qrUrl, setQrUrl] = useState("");
  const [qr, setQr] = useState<string | null>(null);

  // 정보형 배너는 Pretendard·명조·영문 세리프를 쓴다 → 글자를 미리 받아 둔 뒤 다시 그린다 (글 폭 재기도 다시)
  useEffect(() => {
    const all = JSON.stringify(SPECS) + JSON.stringify(FACTS);
    Promise.all([
      loadCanvasSans(fontFamily),
      ...["400", "500", "600", "700"].map((w) => loadFontFor("gothic", w, all)),
      loadFontFor("serif", "500", all),
      loadFontFor("latin", "600", all),
      loadFontFor("latin", "500", all, true),
    ]).then(() => setTick((t) => t + 1));
  }, [fontFamily]);

  useEffect(() => {
    let alive = true;
    const u = qrUrl.trim();
    if (!/^https?:\/\/\S+$/.test(u)) {
      Promise.resolve().then(() => alive && setQr(null));
    } else {
      QRCode.toDataURL(u, { margin: 0, width: 600, errorCorrectionLevel: "M" }).then((d) => alive && setQr(d));
    }
    return () => {
      alive = false;
    };
  }, [qrUrl]);

  const designs = useMemo(
    () => SPECS.map((sp) => ({ id: sp.name, name: sp.name, ...composeSpec(sp, { ...FACTS, qr }, null, XBANNER) })),
    // tick: 글꼴을 받은 뒤 글 폭을 다시 잰다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qr, tick],
  );

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-24">
      <label className="mx-auto block max-w-[560px]">
        <span className="mb-2 block text-sm font-medium text-body">네이버 예약 주소 (넣으면 QR 이 만들어져요)</span>
        <input value={qrUrl} onChange={(e) => setQrUrl(e.target.value)} placeholder="https://m.booking.naver.com/..." className="h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink" />
      </label>
      <div className="mt-10 grid gap-8 md:grid-cols-3">
        {designs.map((d) => (
          <Card key={`${d.id}-${tick}`} name={d.name} desc="" layers={d.layers} fontFamily={fontFamily} onPick={() => {
            setDraft({ size: XBANNER, background: d.background, layers: d.layers });
            router.push("/banner");
          }} />
        ))}
      </div>
    </div>
  );
}

function Card({ name, desc, layers, fontFamily, onPick }: { name: string; desc: string; layers: ReturnType<typeof composeSpec>["layers"]; fontFamily: string; onPick: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(300);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = w / XBANNER.width;
  return (
    <div className="space-y-3">
      <div ref={ref} className="overflow-hidden rounded-card border border-line-soft bg-subtle">
        <Stage width={Math.round(XBANNER.width * k)} height={Math.round(XBANNER.height * k)} scaleX={k} scaleY={k} listening={false}>
          <SharpLayer>
            {layers.map((l) => (
              <LayerNode key={l.id} layer={l} fontFamily={fontFamily} interactive={false} />
            ))}
          </SharpLayer>
        </Stage>
      </div>
      <p className="text-base font-bold">{name}</p>
      {desc && <p className="text-sm text-muted">{desc}</p>}
      <button type="button" onClick={onPick} className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
        사진 넣고 편집하기
      </button>
    </div>
  );
}
