"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Textarea } from "@/components/ui/Textarea";
import { saveFiles } from "@/components/ui/saveFiles";
import { parseStores, storeLine, STORES_MAX, type StoreInfo } from "@/lib/auto/storeInfo";

type Made = { name: string; url: string; blob: Blob } | { name: string; error: string };

/**
 * 관리자: 본사 시안 한 장 + 매장 목록 → 매장마다 아래 띠만 바꾼 매장판 (그림 비용 0원).
 * 시안은 맨 아래를 비워 두고 그린 것(만들기 + 판 "아래 로고 줄"을 켜고 그린 시안)이 가장 깔끔하고,
 * 아니면 포스터를 조금 줄여 위에 두고 띠를 새로 만든다.
 *
 * 짜임 (본사 캠페인 시안 C): 왼쪽 "이렇게 만들게요" 카드 줄(본사 시안 · 로고 · 대상 매장 · 매장 정보 띠) →
 * 오른쪽 "매장판 N장" 넘겨 보기 + "매장 현황"(매장별 상태). 휴대폰은 바닥 줄 "현황 보기" → 아래 판.
 */
export function StoreStripMaker() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [list, setList] = useState("");
  const [made, setMade] = useState<Made[]>([]);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const stores = parseStores(list);

  useEffect(() => () => made.forEach((m) => "url" in m && URL.revokeObjectURL(m.url)), [made]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  function pick(f: File | null) {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function run() {
    if (!file || !stores.length) return;
    setBusy(true);
    setMade([]);
    // 매장마다 한 번씩 (서버 메모리 아끼려고 한 장씩)
    for (const s of stores) {
      const form = new FormData();
      form.set("file", file);
      form.set("store", [s.name, s.phone, s.address].join(" / "));
      if (logo) form.set("logo", logo);
      const res = await fetch("/api/admin/store-strip", { method: "POST", body: form }).catch(
        () => null,
      );
      const next: Made = res?.ok
        ? await res.blob().then((blob) => ({ name: s.name, blob, url: URL.createObjectURL(blob) }))
        : {
            name: s.name,
            error:
              ((await res?.json().catch(() => null)) as { message?: string } | null)?.message ??
              "다시 시도해 주세요.",
          };
      setMade((all) => [...all, next]);
    }
    setBusy(false);
  }

  const done = made.filter((m): m is Extract<Made, { url: string }> => "url" in m);
  const save =
    done.length > 0 && !busy
      ? () => void saveFiles(done.map((m) => ({ blob: m.blob, name: `${m.name}.jpg` })))
      : undefined;
  const status = <Status stores={stores} made={made} busy={busy} onSave={save} />;

  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:pb-0">
      <section className="rounded-card border border-line-soft">
        <h2 className="border-b border-line-soft px-5 py-4 text-xl font-bold">이렇게 만들게요</h2>
        <dl className="divide-y divide-line-soft">
          <Row name="본사 시안">
            <div className="flex items-center gap-4">
              {preview && (
                // eslint-disable-next-line @next/next/no-img-element -- 올린 그림 미리 보기
                <img
                  src={preview}
                  alt="올린 본사 시안"
                  className="h-20 w-auto rounded-print shadow-object"
                />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => pick(e.target.files?.[0] ?? null)}
                aria-label="본사 시안 그림"
                className="block min-w-0 text-base"
              />
            </div>
          </Row>
          <Row name="매장 로고">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setLogo(e.target.files?.[0] ?? null)}
              aria-label="매장 로고"
              className="block min-w-0 text-base"
            />
            <p className="mt-1 text-sm text-muted">선택 · 모든 매장 같은 로고</p>
          </Row>
          <Row name="대상 매장" value={stores.length ? `${stores.length}곳` : undefined}>
            <Textarea
              value={list}
              onChange={(e) => setList(e.target.value)}
              rows={6}
              aria-label="매장 목록"
              placeholder={
                "서면점 / 051-000-0000 / 부산 부산진구 …\n해운대점 / 051-000-0000 / 부산 해운대구 …"
              }
            />
            <p className="mt-1 text-sm text-muted">
              한 줄에 한 곳 · 이름 / 전화 / 주소 (엑셀 세 칸 붙여 넣기도 돼요) · {STORES_MAX}곳까지
            </p>
          </Row>
          <Row name="매장 정보 띠">
            <p className="text-base text-ink">매장 이름 · 전화 · 주소</p>
          </Row>
        </dl>
        <div className="border-t border-line-soft px-5 py-4">
          <Button onClick={run} disabled={busy || !file || !stores.length}>
            {busy
              ? `만드는 중 ${made.length}/${stores.length}`
              : `매장판 ${stores.length}장 만들기`}
          </Button>
        </div>
      </section>

      {/* PC: 오른쪽 칸에 늘 */}
      <aside className="hidden lg:sticky lg:top-6 lg:block">{status}</aside>

      {/* 휴대폰: 바닥 한 줄 → 아래 판 */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line-soft bg-white px-5 py-3 lg:hidden">
        <p className="text-sm font-semibold text-ink tabular-nums">
          매장 현황 ·{" "}
          {made.length > 0
            ? `완료 ${done.length}/${stores.length || made.length}`
            : `${stores.length}곳`}
        </p>
        <Button variant="secondary" size="sm" onClick={() => setSheet(true)}>
          현황 보기
        </Button>
      </div>
      {sheet && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="매장 현황"
        >
          <button
            type="button"
            aria-label="닫기"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setSheet(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-panel bg-white p-5">
            <div className="mb-3 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setSheet(false)}>
                닫기
              </Button>
            </div>
            {status}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ name, value, children }: { name: string; value?: string; children: ReactNode }) {
  return (
    <div className="px-5 py-4">
      <dt className="flex items-center justify-between text-sm text-muted">
        <span>{name}</span>
        {value && <span className="font-semibold text-ink tabular-nums">{value}</span>}
      </dt>
      <dd className="mt-2">{children}</dd>
    </div>
  );
}

function Status({
  stores,
  made,
  busy,
  onSave,
}: {
  stores: StoreInfo[];
  made: Made[];
  busy: boolean;
  onSave?: () => void;
}) {
  const shots = made.filter((m): m is Extract<Made, { url: string }> => "url" in m);
  const [at, setAt] = useState(0);
  const i = Math.max(0, Math.min(at, shots.length - 1));
  const shot = shots[i];
  const badge = (n: number) => {
    const m = made[n];
    if (m && "url" in m) return <Badge tone="success">완료</Badge>;
    if (m) return <Badge tone="danger">실패</Badge>;
    if (busy && n === made.length) return <Badge tone="info">만드는 중</Badge>;
    return <Badge>대기</Badge>;
  };
  return (
    <div className="space-y-5">
      <section className="rounded-card border border-line-soft p-5">
        <h2 className="text-lg font-bold">매장판 {shots.length}장</h2>
        {shot ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- 화면에서 만든 그림 미리 보기 */}
            <img
              src={shot.url}
              alt={`${shot.name} 매장판`}
              className="mx-auto mt-4 w-full max-w-[260px] rounded-print shadow-object"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAt(i - 1)}
                disabled={i <= 0}
                aria-label="앞 매장판"
              >
                ‹
              </Button>
              <p className="min-w-0 truncate text-sm font-semibold tabular-nums">
                {shot.name} · {i + 1} / {shots.length}
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAt(i + 1)}
                disabled={i >= shots.length - 1}
                aria-label="다음 매장판"
              >
                ›
              </Button>
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">아직 만든 매장판이 없어요.</p>
        )}
        {onSave && (
          <Button variant="secondary" block className="mt-4" onClick={onSave}>
            {shots.length}장 다운로드
          </Button>
        )}
      </section>
      <section className="rounded-card border border-line-soft p-5">
        <h2 className="text-lg font-bold">매장 현황</h2>
        {stores.length ? (
          <ul className="mt-3 divide-y divide-line-soft">
            {stores.map((s, n) => {
              const m = made[n];
              return (
                <li key={`${s.name}-${n}`} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold">{s.name}</span>
                    <span className="block truncate text-sm text-muted">
                      {storeLine(s) || "전화 · 주소 없음"}
                    </span>
                    {m && "error" in m && (
                      <span className="block text-sm text-danger">{m.error}</span>
                    )}
                  </span>
                  {badge(n)}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">아직 적은 매장이 없어요.</p>
        )}
      </section>
    </div>
  );
}
