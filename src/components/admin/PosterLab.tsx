"use client";

import { useState } from "react";

/**
 * 포스터 시험 화면 (관리자만). 가게 정보 → 이미지 AI 가 글씨까지 넣은 포스터를 모델별 2장씩 그린다.
 * 한글이 정확한지, 디자인 완성도가 어떤지 비교하려는 화면이라 결과는 저장하지 않는다.
 */

type Result = { model: string; label: string; images: string[]; error?: string };
const INPUT =
  "h-11 w-full rounded-btn border border-line bg-white px-3 text-sm outline-none focus:border-2 focus:border-ink";
const MODELS = [
  { id: "seedream", label: "Seedream 4.5", won: 56 },
  { id: "nanoPro", label: "Nano Banana Pro", won: 210 },
] as const;

export function PosterLab() {
  const [b, setB] = useState({
    shop: "라온 에스테틱",
    industry: "skincare esthetic salon",
    headline: "가을 피부 깊은 수분 충전",
    sub: "건조한 계절, 1:1 맞춤 관리",
    points: "1인 프라이빗 룸\n100% 예약제\n주차 2시간",
    menus: "수분 관리 70,000원\n리프팅 90,000원",
    offer: "첫 방문 20% 할인",
    period: "11.1 — 11.30",
    phone: "02-123-4567",
    mood: "warm, premium, clean",
  });
  const [aspect, setAspect] = useState<"9:16" | "3:4" | "1:1">("3:4");
  const [models, setModels] = useState<string[]>(["seedream", "nanoPro"]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [prompt, setPrompt] = useState("");

  const cost = MODELS.filter((m) => models.includes(m.id)).reduce((n, m) => n + m.won * 2, 0);
  const lines = (t: string) =>
    t
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);

  async function run() {
    setBusy(true);
    setMsg(null);
    setResults([]);
    try {
      const res = await fetch("/api/admin/lab", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          brief: { ...b, points: lines(b.points).slice(0, 4), menus: lines(b.menus).slice(0, 4) },
          aspect,
          models,
          count: 2,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        results?: Result[];
        prompt?: string;
        message?: string;
      } | null;
      if (!res.ok || !data?.ok) return setMsg(data?.message ?? "만들지 못했어요.");
      setResults(data.results ?? []);
      setPrompt(data.prompt ?? "");
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof b, label: string, multi = false) => (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-ink">{label}</span>
      {multi ? (
        <textarea
          value={b[k]}
          onChange={(e) => setB({ ...b, [k]: e.target.value })}
          rows={3}
          className="w-full rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-2 focus:border-ink"
        />
      ) : (
        <input
          value={b[k]}
          onChange={(e) => setB({ ...b, [k]: e.target.value })}
          className={INPUT}
        />
      )}
    </label>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
      <div className="space-y-3">
        {field("shop", "가게 이름")}
        {field("industry", "업종 (영문)")}
        {field("headline", "제목")}
        {field("sub", "부제")}
        {field("points", "장점 (줄마다 하나)", true)}
        {field("menus", "메뉴·가격 (줄마다 하나)", true)}
        {field("offer", "혜택")}
        {field("period", "기간")}
        {field("phone", "전화")}
        {field("mood", "분위기 (영문)")}
        <div className="flex flex-wrap gap-2">
          {(["9:16", "3:4", "1:1"] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAspect(a)}
              aria-pressed={aspect === a}
              className={`press h-9 rounded-full border px-3 text-sm ${aspect === a ? "border-ink bg-ink text-white" : "border-line"}`}
            >
              {a === "9:16" ? "X배너 9:16" : a === "3:4" ? "포스터 3:4" : "정사각 1:1"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {MODELS.map((m) => {
            const on = models.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setModels(on ? models.filter((x) => x !== m.id) : [...models, m.id])}
                aria-pressed={on}
                className={`press h-9 rounded-full border px-3 text-sm ${on ? "border-brand-700 bg-brand-50 text-brand-800" : "border-line"}`}
              >
                {m.label} · 장당 약 {m.won}원
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void run()}
          disabled={busy || !models.length}
          className="press h-12 w-full rounded-full bg-brand-700 font-bold text-white disabled:bg-brand-300"
        >
          {busy ? "그리는 중… (1~2분)" : `시안 만들기 · 약 ${cost}원`}
        </button>
        {msg && <p className="text-sm text-danger">{msg}</p>}
      </div>

      <div className="space-y-8">
        {results.map((r) => (
          <section key={r.model}>
            <h2 className="text-lg font-bold">{r.label}</h2>
            {r.error && <p className="mt-2 text-sm text-danger">{r.error}</p>}
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {r.images.map((src) => (
                <div
                  key={src.slice(-48)}
                  className="overflow-hidden rounded-card border border-line bg-subtle"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 서버가 받아 넘긴 시험 결과 */}
                  <img src={src} alt={`${r.label} 시안`} className="w-full" />
                </div>
              ))}
            </div>
          </section>
        ))}
        {prompt && (
          <details className="rounded-card border border-line-soft p-4 text-xs text-muted">
            <summary className="cursor-pointer text-sm font-medium text-ink">보낸 지시문</summary>
            <pre className="mt-3 whitespace-pre-wrap">{prompt}</pre>
          </details>
        )}
      </div>
    </div>
  );
}
