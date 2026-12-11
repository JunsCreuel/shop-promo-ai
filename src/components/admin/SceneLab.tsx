"use client";

import { useState } from "react";

/**
 * 장면 사진 한 장 (관리자만, 2026-11-19 사용자 선택: 로그인 화면 왼쪽 판 = "우리 포스터가 가게에 걸린 장면 사진").
 * 지시문을 적고, 장면에 넣을 우리 홍보물 그림(가짜 가게 이름으로 만든 것만)을 고르면 그 그림을 장면 안에 넣어 그린다.
 * 그림이 없으면 글→그림. 한 장 약 210원, 하루 시험 횟수(300번)에 같이 셈, 저장 안 함, 글자 검사 없음.
 */
const ASPECTS = ["3:4", "4:5", "1:1", "9:16", "4:3", "16:9"] as const;
type Aspect = (typeof ASPECTS)[number];

const DEFAULT_PROMPT =
  "The provided image is a finished promotional poster for a small Korean cafe. Create a warm, editorial lifestyle photograph inside that cozy, sunlit cafe in the late afternoon: this exact poster is printed on matte paper and hung on the wall behind the counter, seen at a slight angle and clearly visible. In the foreground, a few soft out-of-focus details of the counter (a glass of strawberry latte, ceramic cups, a small plant) and warm window light with gentle shadows. Shallow depth of field, natural film-like colors, a calm and premium mood, like a magazine interior shot. Keep the poster's design, colors and lettering exactly as in the image; do not redraw or change any letter. No other readable text, signs, menus, logos or brand names anywhere in the scene. No people.";

const INPUT_AREA =
  "w-full rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-2 focus:border-ink";
const chip = (on: boolean) =>
  `h-11 rounded-btn border px-4 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;

function readFile(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(f);
  });
}

export function SceneLab() {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [image, setImage] = useState<string | null>(null);
  const [aspect, setAspect] = useState<Aspect>("3:4");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    setResult(null);
    try {
      const res = await fetch("/api/admin/lab", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "scene", prompt, aspect, ...(image ? { image } : {}) }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        image?: string;
        message?: string;
      } | null;
      if (!res.ok || !data?.ok || !data.image) return setMsg(data?.message ?? "만들지 못했어요.");
      setResult(data.image);
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="block text-sm text-muted">
        지시문 (영어)
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={7}
          maxLength={1500}
          className={INPUT_AREA}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-muted">
          장면에 넣을 우리 홍보물 (선택, 가짜 가게 이름으로 만든 것만)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f)
                void readFile(f)
                  .then(setImage)
                  .catch(() => setMsg("그림을 읽지 못했어요."));
            }}
            className="block text-sm text-ink"
          />
        </label>
        {/* eslint-disable-next-line @next/next/no-img-element -- 고른 그림 미리보기 (data URL, 저장하지 않음) */}
        {image && (
          <img
            src={image}
            alt="장면에 넣을 홍보물"
            className="h-24 w-auto rounded-btn border border-line-soft"
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">비율</span>
        {ASPECTS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setAspect(a)}
            aria-pressed={aspect === a}
            className={chip(aspect === a)}
          >
            {a}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void run()}
          disabled={busy || prompt.trim().length < 10}
          className="press h-11 rounded-btn bg-brand-700 px-6 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-60"
        >
          {busy ? "만드는 중…" : "장면 사진 만들기"}
        </button>
        <span className="text-sm text-muted">약 210원</span>
      </div>
      {msg && <p className="text-sm text-danger">{msg}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- 결과 (data URL, 저장하지 않음) */}
      {result && (
        <img
          src={result}
          alt="장면 사진 결과"
          className="w-full max-w-md rounded-btn border border-line-soft"
        />
      )}
    </div>
  );
}
