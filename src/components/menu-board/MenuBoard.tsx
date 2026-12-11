"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { reportCredits } from "@/components/auto-banner/aiClient";
import { type CreditStatus } from "@/lib/credits/plans";
import { accountOf, remainLabel } from "@/components/auto-banner/usage";
import {
  FOOTER_MAX,
  MENU_MAX,
  SIGNATURE_MAX,
  menuStyles,
  type MenuKind,
} from "@/lib/auto/menuBoard";
import type { MenuHandoff } from "./handoff";
import { blobFrom } from "@/lib/blobFrom";

/**
 * 메뉴판 화면 (2026-11-21, 답 = docs/agents/product-conditions.md 2·3회차 · 시험 2·3):
 * 음식점 / 카페 → 가게 이름 · 메뉴 줄(분류 · 이름 · 가격 · 한 줄 설명, 20개까지) · 카페는 대표 메뉴(최대 4, 사진 줄) · 아래 안내 줄(최대 3)
 * → 만들기 350크레딧 → 2장 (음식점 = 차림표 2장 · 카페 = 목록형 + 격자형, 대표 메뉴가 없으면 목록형 2장). 글자 검사를 통과한 장만 온다. 저장은 아직 안 함.
 */
type Row = { cat: string; name: string; desc: string; price: string; sig: boolean };
type Foot = { label: string; value: string };
type Result = { image: string; style: string };

const empty = (cat = ""): Row => ({ cat, name: "", desc: "", price: "", sig: false });
const START: Record<MenuKind, Row[]> = {
  food: [empty("식사"), empty("식사"), empty("식사"), empty("안주")],
  cafe: [empty("COFFEE"), empty("COFFEE"), empty("NON-COFFEE"), empty("DESSERT")],
};
const HINT: Record<MenuKind, { name: string; cat: string; desc: string }> = {
  food: { name: "예) 돼지국밥", cat: "예) 식사", desc: "예) 사골 육수에 삶은 앞다리" },
  cafe: { name: "예) 아메리카노", cat: "예) COFFEE", desc: "예) 국산 생딸기" },
};
const STYLE_NAME: Record<string, string> = { list: "목록형", grid: "격자형" };

/** 가격은 숫자만 적어도 "9,000원"으로 */
function price(raw: string): string {
  const t = raw.trim();
  const n = t.replace(/[^\d]/g, "");
  return /^[\d,\s]+원?$/.test(t) && n ? `${Number(n).toLocaleString("ko-KR")}원` : t;
}

/** 주문서에서 넘어온 메뉴를 줄로 (분류는 그 업종 기본값, 줄이 넷보다 적으면 빈 줄로 채움) */
function startRows(h: MenuHandoff | null): Row[] {
  const base = START[h?.kind ?? "food"];
  if (!h?.menus.length) return base;
  const rows = h.menus.map((m, i) => ({
    ...empty(base[Math.min(i, base.length - 1)].cat),
    name: m.name,
    price: m.price,
  }));
  return rows.length >= base.length ? rows : [...rows, ...base.slice(rows.length)];
}

export function MenuBoard({
  initialCredits,
  initial = null,
}: {
  initialCredits: CreditStatus | null;
  initial?: MenuHandoff | null;
}) {
  const [kind, setKind] = useState<MenuKind>(initial?.kind ?? "food");
  const [shop, setShop] = useState(initial?.shop ?? "");
  const [rows, setRows] = useState<Row[]>(() => startRows(initial));
  const [foot, setFoot] = useState<Foot[]>([]);
  const [credits, setCredits] = useState(initialCredits);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const { save, retry } = useSaveFiles();

  const filled = rows.filter((r) => r.name.trim() && r.price.trim());
  const sigCount = rows.filter((r) => r.sig).length;
  // 한 번에 그리는 장 수 = 서버와 같은 계산 (보내는 signatures 와 같은 조건)
  const sheets = menuStyles(
    kind,
    filled.some((r) => r.sig),
  ).length;
  const unlimited = !credits || credits.unlimited;
  const ready = shop.trim() && filled.length > 0 && !busy;

  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const pickKind = (k: MenuKind) => {
    setKind(k);
    if (!rows.some((r) => r.name.trim())) setRows(START[k]);
  };

  async function make() {
    if (!ready) return;
    setBusy(true);
    setError("");
    setResults(null);
    try {
      const body = {
        kind,
        shop,
        items: filled.map((r) => ({
          cat: r.cat,
          name: r.name,
          desc: r.desc,
          price: price(r.price),
        })),
        signatures: kind === "cafe" ? filled.filter((r) => r.sig).map((r) => r.name.trim()) : [],
        footer: foot.filter((f) => f.label.trim() && f.value.trim()),
      };
      const res = await fetch("/api/auto/menu", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as {
        images?: Result[];
        message?: string;
        credits?: number | null;
      } | null;
      reportCredits(res, data ?? {});
      if (data && typeof data.credits === "number")
        setCredits((c) => (c ? { ...c, balance: data.credits as number } : c));
      if (!res.ok || !Array.isArray(data?.images))
        throw new Error(data?.message ?? "메뉴판을 만들지 못했어요.");
      setResults(data.images);
    } catch (e) {
      setError(e instanceof Error ? e.message : "메뉴판을 만들지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function download(r: Result, i: number) {
    await save([{ blob: await blobFrom(r.image), name: `menu-${i + 1}.jpg` }]);
  }

  const tab = (k: MenuKind, label: string) => (
    <button
      type="button"
      aria-pressed={kind === k}
      onClick={() => pickKind(k)}
      className={`press h-10 rounded-btn border-2 px-5 text-sm font-semibold ${kind === k ? "border-ink text-ink" : "border-line text-body hover:text-ink"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-[880px] px-5 pt-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-xl font-bold xl:text-2xl">메뉴판</h1>
        {credits && !credits.unlimited && (
          // 남은 양 = 이용 횟수 (2026-11-25 팀장 결정, usage.ts)
          <span className="text-sm font-semibold tabular-nums text-ink">
            {remainLabel(accountOf(credits), credits.balance, credits.trial)}
          </span>
        )}
      </div>

      <section className="mt-8 space-y-6">
        <div className="flex gap-2">
          {tab("food", "음식점 차림표")}
          {tab("cafe", "카페 메뉴판")}
        </div>
        <div>
          <label htmlFor="menu-shop" className="mb-2 block text-base font-bold text-ink">
            가게 이름
          </label>
          <Input
            id="menu-shop"
            value={shop}
            maxLength={30}
            onChange={(e) => setShop(e.target.value)}
            placeholder={kind === "food" ? "예) 한솥 국밥" : "예) 오후 세시 커피"}
          />
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-base font-bold text-ink">메뉴</span>
            <span className="text-sm tabular-nums text-muted">
              {filled.length}/{MENU_MAX}
              {kind === "cafe" ? ` · 대표 ${sigCount}/${SIGNATURE_MAX}` : ""}
            </span>
          </div>
          <div className="space-y-3">
            {rows.map((r, i) => (
              <div
                key={i}
                className="grid grid-cols-[5.5rem_1fr_6rem_auto] items-start gap-2 sm:grid-cols-[7rem_1fr_7rem_1fr_auto]"
              >
                <Input
                  aria-label="분류"
                  value={r.cat}
                  maxLength={24}
                  onChange={(e) => setRow(i, { cat: e.target.value })}
                  placeholder={HINT[kind].cat}
                />
                <Input
                  aria-label="메뉴 이름"
                  value={r.name}
                  maxLength={24}
                  onChange={(e) => setRow(i, { name: e.target.value })}
                  placeholder={HINT[kind].name}
                />
                <Input
                  aria-label="가격"
                  value={r.price}
                  maxLength={14}
                  inputMode="numeric"
                  onChange={(e) => setRow(i, { price: e.target.value })}
                  placeholder="9000"
                />
                <Input
                  aria-label="한 줄 설명"
                  value={r.desc}
                  maxLength={30}
                  onChange={(e) => setRow(i, { desc: e.target.value })}
                  placeholder={HINT[kind].desc}
                  className="col-span-3 sm:col-span-1"
                />
                <div className="row-start-1 col-start-4 flex h-12 items-center gap-1 sm:col-start-5">
                  {kind === "cafe" && (
                    <button
                      type="button"
                      aria-pressed={r.sig}
                      disabled={!r.sig && sigCount >= SIGNATURE_MAX}
                      onClick={() => setRow(i, { sig: !r.sig })}
                      className={`press h-9 rounded-btn px-2 text-sm ${r.sig ? "font-bold text-ink" : "text-muted hover:text-ink"} disabled:opacity-40`}
                    >
                      대표
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="이 줄 지우기"
                    onClick={() =>
                      setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [empty()]))
                    }
                    className="press inline-flex h-9 items-center rounded-btn px-1 text-ink hover:text-body"
                  >
                    <CloseMark size={24} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          {rows.length < MENU_MAX && (
            <button
              type="button"
              onClick={() => setRows((rs) => [...rs, empty(rs[rs.length - 1]?.cat ?? "")])}
              className="press mt-3 h-10 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink"
            >
              + 메뉴 추가
            </button>
          )}
        </div>

        <div>
          <span className="mb-2 block text-base font-bold text-ink">아래 안내 줄</span>
          <div className="space-y-3">
            {foot.map((f, i) => (
              <div key={i} className="grid grid-cols-[8rem_1fr_auto] gap-2">
                <Input
                  aria-label="이름"
                  value={f.label}
                  maxLength={12}
                  onChange={(e) =>
                    setFoot((fs) =>
                      fs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                    )
                  }
                  placeholder="예) 단체 주문"
                />
                <Input
                  aria-label="내용"
                  value={f.value}
                  maxLength={40}
                  onChange={(e) =>
                    setFoot((fs) =>
                      fs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)),
                    )
                  }
                  placeholder="예) 02-555-1234"
                />
                <button
                  type="button"
                  aria-label="이 줄 지우기"
                  onClick={() => setFoot((fs) => fs.filter((_, j) => j !== i))}
                  className="press inline-flex h-12 items-center rounded-btn px-1 text-ink hover:text-body"
                >
                  <CloseMark size={26} />
                </button>
              </div>
            ))}
          </div>
          {foot.length < FOOTER_MAX && (
            <button
              type="button"
              onClick={() => setFoot((fs) => [...fs, { label: "", value: "" }])}
              className="press mt-3 h-10 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink"
            >
              + 안내 줄 추가
            </button>
          )}
        </div>
      </section>

      {error && (
        <p className="mt-6 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {(busy || results) && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-ink">
              {busy ? "PROMO가 메뉴판을 그리는 중…" : `메뉴판 ${results?.length ?? 0}장`}
            </h2>
            {retry}
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {busy
              ? Array.from({ length: sheets }, (_, i) => (
                  <div key={i} className="aspect-[2/3] animate-pulse rounded-card bg-subtle" />
                ))
              : results?.map((r, i) => (
                  <figure key={i}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- 서버가 보낸 그림 (data URL) */}
                    <img
                      src={r.image}
                      alt={`메뉴판 ${STYLE_NAME[r.style] ?? ""}`}
                      className="block aspect-[2/3] w-full rounded-card object-cover shadow-object"
                    />
                    <figcaption className="mt-2 flex items-center justify-between">
                      <span className="text-sm text-muted">
                        {kind === "cafe" ? STYLE_NAME[r.style] : "차림표"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void download(r, i)}
                        className="press h-9 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink"
                      >
                        다운로드
                      </button>
                    </figcaption>
                  </figure>
                ))}
          </div>
        </section>
      )}

      <div className="sticky bottom-[var(--tabbar,0px)] z-10 -mx-5 mt-10 border-t border-line bg-white px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <div className="flex items-center justify-end gap-4">
          <span className="mr-auto text-sm text-muted tabular-nums">{`세로 2:3 · ${sheets}장`}</span>
          {!unlimited && (
            // 무료 체험(300)으로는 메뉴판(350)을 만들 수 없어 누르기 전에 잠금 표시 (P-003 7-3 15번)
            <span className="text-sm text-muted">
              {accountOf(credits) === "trial" ? "유료 전용" : "메뉴판 1건 사용"}
            </span>
          )}
          <button
            type="button"
            onClick={() => void make()}
            disabled={!ready || accountOf(credits) === "trial"}
            className="press h-12 rounded-btn bg-brand-700 px-8 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:opacity-40"
          >
            {busy ? "만드는 중…" : "만들기"}
          </button>
        </div>
      </div>
    </div>
  );
}
