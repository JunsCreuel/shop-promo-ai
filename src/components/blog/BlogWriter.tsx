"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { Textarea } from "@/components/ui/Textarea";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils/cn";
import { RecentWorks } from "@/components/layout/RecentWorks";
import { onCredits, reportCredits } from "../auto-banner/aiClient";
import { loadDesign, saveDesign } from "../auto-banner/designsClient";
import {
  blogAllowed,
  CREDIT_COST,
  fmtCredits,
  perkLockedMessage,
  type CreditStatus,
} from "@/lib/credits/plans";

/**
 * 블로그 글 자동 작성 (/create/blog, 프로·울트라 전용, 200크레딧. 2026-11-17 범위 밖, 요금제 표에서 뺌).
 * 문장 한 줄 → AI 가 제목 후보 3개·대표 키워드·도입·소제목 단락(단락마다 찍을 사진)·마무리·가게 정보·해시태그를 쓴다.
 * 오른쪽에서 바로 고치고, "전체 복사"로 네이버 블로그에 붙여 넣는다 (굵은 소제목이 살아 있게 HTML 도 같이 복사).
 * 내 디자인에 한 칸(mode "blog", meta.blog)으로 자동 저장하고 ?d= 로 다시 연다.
 */

export type BlogAi = {
  keyword: string;
  subKeywords: string[];
  titles: string[];
  intro: string;
  sections: { heading: string; body: string; photo: string }[];
  outro: string;
  info: { name: string; address: string; phone: string; hours: string; menus: string[] };
  hashtags: string[];
  notes: string;
  /** 고른 제목 (titles 의 순서) */
  pick?: number;
};
type Run =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; blog: BlogAi };
type Save = "idle" | "saving" | "saved" | "error";

const KINDS = [
  { id: "", label: "추천" },
  { id: "intro", label: "가게 소개" },
  { id: "event", label: "이벤트" },
  { id: "product", label: "신메뉴·상품" },
  { id: "info", label: "정보·꿀팁" },
  { id: "notice", label: "공지" },
] as const;
const LENGTHS = [
  { id: "short", label: "짧게" },
  { id: "normal", label: "보통" },
  { id: "long", label: "길게" },
] as const;
const TONES = [
  { id: "friendly", label: "친근하게" },
  { id: "polite", label: "정중하게" },
] as const;

async function callBlog(body: {
  text: string;
  kind: string;
  length: string;
  tone: string;
  keyword: string;
}): Promise<{ kind: "ok"; blog: BlogAi } | { kind: "error"; message: string }> {
  try {
    const res = await fetch("/api/auto/blog", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: BlogAi;
      message?: string;
      credits?: number | null;
    } | null;
    reportCredits(res, data);
    if (!res.ok || !data?.ok || !data.result)
      return { kind: "error", message: data?.message ?? "블로그 글을 쓰지 못했어요." };
    return { kind: "ok", blog: data.result };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

const titleOf = (b: BlogAi) => b.titles[b.pick ?? 0] ?? b.titles[0] ?? "";
const infoLines = (b: BlogAi) =>
  [
    b.info.name && `📍 ${b.info.name}`,
    b.info.address && `주소: ${b.info.address}`,
    b.info.phone && `전화: ${b.info.phone}`,
    b.info.hours && `영업시간: ${b.info.hours}`,
    b.info.menus.length ? `메뉴: ${b.info.menus.join(" · ")}` : "",
  ].filter(Boolean) as string[];
const tagsOf = (b: BlogAi) => b.hashtags.map((h) => `#${h}`).join(" ");

/** 블로그에 붙여 넣을 글 (사진 자리는 [사진] 줄로) */
function plainText(b: BlogAi): string {
  const parts = [titleOf(b), b.intro];
  for (const s of b.sections) {
    if (s.photo) parts.push(`[사진] ${s.photo}`);
    parts.push(`■ ${s.heading}\n${s.body}`);
  }
  parts.push(b.outro, infoLines(b).join("\n"), tagsOf(b));
  return parts.filter((p) => p.trim()).join("\n\n");
}
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const paras = (t: string) =>
  t
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
/** 굵은 소제목이 살아 있는 HTML (블로그 편집기에 붙여 넣으면 서식이 남는다) */
function richText(b: BlogAi): string {
  const parts = [`<h2>${esc(titleOf(b))}</h2>`, paras(b.intro)];
  for (const s of b.sections) {
    if (s.photo) parts.push(`<p style="color:#888">[사진] ${esc(s.photo)}</p>`);
    parts.push(`<h3><b>${esc(s.heading)}</b></h3>`, paras(s.body));
  }
  parts.push(
    paras(b.outro),
    `<p>${infoLines(b).map(esc).join("<br>")}</p>`,
    `<p>${esc(tagsOf(b))}</p>`,
  );
  return parts.join("");
}

export default function BlogWriter({
  initialCredits,
  initialDesignId,
}: {
  initialCredits: CreditStatus | null;
  initialDesignId: string | null;
}) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("");
  const [length, setLength] = useState<(typeof LENGTHS)[number]["id"]>("normal");
  const [tone, setTone] = useState<(typeof TONES)[number]["id"]>("friendly");
  const [keyword, setKeyword] = useState("");
  const [run, setRun] = useState<Run>(initialDesignId ? { status: "loading" } : { status: "idle" });
  const [credits, setCredits] = useState(initialCredits);
  const [save, setSave] = useState<Save>(initialDesignId ? "saved" : "idle");
  const [copied, setCopied] = useState(false);
  const designId = useRef<string | null>(initialDesignId);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(initialDesignId);
  const resultRef = useRef<HTMLDivElement>(null);

  const allowed = !credits || credits.unlimited || blogAllowed(credits.plan);
  const short = Boolean(credits && !credits.unlimited && credits.balance < CREDIT_COST.blog);

  useEffect(
    () =>
      onCredits((e) => {
        if ("out" in e)
          setRun((r) =>
            r.status === "done" ? r : { status: "error", message: "크레딧이 부족해요." },
          );
        else if (e.balance !== null)
          setCredits((c) => (c ? { ...c, balance: e.balance as number } : c));
      }),
    [],
  );

  // 저장한 글 다시 열기
  useEffect(() => {
    if (!initialDesignId) return;
    let alive = true;
    void loadDesign(initialDesignId).then((d) => {
      if (!alive) return;
      const blog = (d?.meta as { blog?: BlogAi } | null | undefined)?.blog;
      if (!d || d.mode !== "blog" || !blog) {
        designId.current = null;
        setSave("idle");
        return setRun({ status: "error", message: "블로그 글을 불러오지 못했어요." });
      }
      setRun({ status: "done", blog });
    });
    return () => {
      alive = false;
    };
  }, [initialDesignId]);

  async function make() {
    if (!text.trim() || run.status === "loading" || short) return;
    window.setTimeout(
      () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      80,
    );
    setRun({ status: "loading" });
    designId.current = null;
    setCurrentId(null);
    setSave("idle");
    window.history.replaceState(null, "", "/create/blog");
    const r = await callBlog({ text: text.trim(), kind, length, tone, keyword: keyword.trim() });
    if (r.kind === "error") return setRun({ status: "error", message: r.message });
    setRun({ status: "done", blog: { ...r.blog, pick: 0 } });
  }

  function edit(patch: Partial<BlogAi>) {
    setRun((cur) =>
      cur.status === "done" ? { status: "done", blog: { ...cur.blog, ...patch } } : cur,
    );
    setSave("idle");
  }
  function editSection(i: number, patch: Partial<BlogAi["sections"][number]>) {
    if (run.status !== "done") return;
    edit({ sections: run.blog.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  }

  // 고친 뒤 2초 쉬면 자동 저장
  useEffect(() => {
    if (run.status !== "done" || save !== "idle") return;
    const blog = run.blog;
    const t = setTimeout(async () => {
      setSave("saving");
      const r = await saveDesign(designId.current, {
        title: titleOf(blog).slice(0, 60) || "블로그 글",
        sizeId: "blog",
        style: "",
        mode: "blog",
        background: "#ffffff",
        layers: [],
        meta: { blog },
      });
      if (!r) return setSave("error");
      const first = !designId.current;
      designId.current = r.id;
      setSave((s) => (s === "saving" ? "saved" : s));
      if (first) {
        window.history.replaceState(null, "", `/create/blog?d=${r.id}`);
        setCurrentId(r.id);
        setSavedAt(r.id);
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [run, save]);

  const stats = useMemo(() => {
    if (run.status !== "done") return null;
    const all = plainText(run.blog);
    const kw = run.blog.keyword.trim();
    return { chars: all.replace(/\s/g, "").length, kw: kw ? all.split(kw).length - 1 : 0 };
  }, [run]);

  async function copyAll() {
    if (run.status !== "done") return;
    const plain = plainText(run.blog);
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([plain], { type: "text/plain" }),
          "text/html": new Blob([richText(run.blog)], { type: "text/html" }),
        }),
      ]);
    } catch {
      await navigator.clipboard.writeText(plain).catch(() => null);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-12 text-center">
        <h1 className="mb-6 text-xl font-bold">블로그 글</h1>
        <p className="rounded-card bg-subtle px-5 py-8 text-body">{perkLockedMessage("blog")}</p>
        <Link href="/pricing" className={cn(buttonClasses({ size: "md" }), "mt-5")}>
          요금제 보기
        </Link>
      </div>
    );
  }

  const saveText =
    save === "saving"
      ? "저장 중…"
      : save === "saved"
        ? "내 디자인에 저장됨"
        : save === "error"
          ? "저장하지 못했어요"
          : "";
  const field =
    "w-full resize-none rounded-btn border border-transparent bg-transparent px-2 py-1.5 outline-none [field-sizing:content] hover:border-line-soft focus:border-line focus:bg-white";

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[minmax(380px,460px)_1fr]">
      {/* 왼쪽: 만들기 칸 */}
      <div className="space-y-4 px-5 pb-10 pt-8 lg:overflow-y-auto lg:border-r lg:border-line-soft">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">블로그 글</h1>
          {credits && !credits.unlimited && (
            <span className="text-sm tabular-nums text-body">
              크레딧 <b className="font-bold text-ink">{fmtCredits(credits.balance)}</b>
            </span>
          )}
        </div>
        <Textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="예) 해운대 라온에스테틱 가을 수분 관리 이벤트, 첫 방문 20% 할인, 수분 관리 7만원, 10시~8시 일요일 휴무, 051-123-4567"
          maxLength={2000}
          aria-label="블로그 글 내용"
        />
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          maxLength={40}
          placeholder="대표 키워드 (예: 해운대 피부관리)"
          aria-label="대표 키워드"
          className="h-11 w-full rounded-btn border border-line bg-white px-3 text-base outline-none focus:border-ink"
        />
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="글 종류">
          {KINDS.map((k) => (
            <Chip key={k.id} on={kind === k.id} onClick={() => setKind(k.id)}>
              {k.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-btn bg-subtle p-1" role="radiogroup" aria-label="길이">
            {LENGTHS.map((l) => (
              <Seg key={l.id} on={length === l.id} onClick={() => setLength(l.id)}>
                {l.label}
              </Seg>
            ))}
          </div>
          <div className="flex gap-1 rounded-btn bg-subtle p-1" role="radiogroup" aria-label="말투">
            {TONES.map((t) => (
              <Seg key={t.id} on={tone === t.id} onClick={() => setTone(t.id)}>
                {t.label}
              </Seg>
            ))}
          </div>
        </div>
        <Button
          className="w-full"
          onClick={() => void make()}
          loading={run.status === "loading"}
          disabled={!text.trim() || short}
        >
          {short ? "크레딧 부족" : "블로그 글 쓰기"}
          <span className="ml-1.5 text-white/70">{fmtCredits(CREDIT_COST.blog)}크레딧</span>
        </Button>
      </div>

      {/* 오른쪽: 결과 + 최근 작업 */}
      <div className="space-y-12 border-t border-line-soft px-5 pb-24 pt-8 lg:overflow-y-auto lg:border-t-0 lg:px-8">
        <div ref={resultRef} className="mx-auto max-w-[760px] scroll-mt-6">
          {run.status === "idle" && (
            <div
              className="hidden min-h-[360px] items-center justify-center rounded-card border border-dashed border-line lg:flex"
              aria-hidden
            >
              <Icon name="message" className="h-8 w-8 text-faint" />
            </div>
          )}
          {run.status === "loading" && (
            <div
              className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-card bg-subtle text-sm text-muted"
              role="status"
            >
              <span
                className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700"
                aria-hidden
              />
              PROMO가 제작 중…
            </div>
          )}
          {run.status === "error" && (
            <p className="rounded-card bg-red-50 px-4 py-3 text-sm text-red-700">{run.message}</p>
          )}
          {run.status === "done" && stats && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  {stats.chars.toLocaleString("ko-KR")}자
                  {run.blog.keyword && ` · "${run.blog.keyword}" ${stats.kw}번`}
                  {saveText && (
                    <span className={cn("ml-2", save === "error" && "text-red-700")}>
                      · {saveText}
                    </span>
                  )}
                </p>
                <div className="flex gap-2">
                  <CopyButton text={tagsOf(run.blog)} label="해시태그 복사" />
                  <Button size="sm" onClick={() => void copyAll()}>
                    {copied ? "복사했어요" : "전체 복사"}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5" role="radiogroup" aria-label="제목">
                {run.blog.titles.map((t, i) => {
                  const on = (run.blog.pick ?? 0) === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => edit({ pick: i })}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
                        on
                          ? "border-brand-700 bg-brand-50 text-ink"
                          : "border-line bg-surface text-body hover:bg-subtle",
                      )}
                    >
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                          on ? "bg-brand-700 text-white" : "bg-subtle text-muted",
                        )}
                      >
                        제목 {i + 1}
                      </span>
                      <span className="leading-snug">{t}</span>
                    </button>
                  );
                })}
              </div>
              {(run.blog.keyword || run.blog.subKeywords.length > 0) && (
                <div className="flex flex-wrap gap-2">
                  {[run.blog.keyword, ...run.blog.subKeywords].filter(Boolean).map((k, i) => (
                    <span
                      key={k}
                      className={cn(
                        "rounded-full px-3 py-1 text-sm",
                        i === 0
                          ? "bg-brand-50 font-semibold text-brand-800"
                          : "bg-subtle text-body",
                      )}
                    >
                      {k}
                    </span>
                  ))}
                </div>
              )}

              {/* 블로그처럼 보이는 본문 (눌러서 바로 고침) */}
              <article className="space-y-5 rounded-card border border-line bg-white px-4 py-6 text-base leading-relaxed text-ink md:px-8">
                <textarea
                  value={titleOf(run.blog)}
                  onChange={(e) =>
                    edit({
                      titles: run.blog.titles.map((t, i) =>
                        i === (run.blog.pick ?? 0) ? e.target.value : t,
                      ),
                    })
                  }
                  aria-label="제목"
                  rows={1}
                  className={cn(field, "text-xl font-bold")}
                />
                <textarea
                  value={run.blog.intro}
                  onChange={(e) => edit({ intro: e.target.value })}
                  aria-label="도입"
                  className={field}
                />
                {run.blog.sections.map((s, i) => (
                  <section key={i} className="space-y-2">
                    {s.photo && (
                      <div className="flex items-center gap-3 rounded-xl border border-dashed border-line bg-subtle px-4 py-5 text-sm text-muted">
                        <Icon name="image" className="h-5 w-5 shrink-0" />
                        <input
                          value={s.photo}
                          onChange={(e) => editSection(i, { photo: e.target.value })}
                          aria-label={`${i + 1}번 단락 사진`}
                          className="w-full bg-transparent outline-none"
                        />
                      </div>
                    )}
                    <textarea
                      value={s.heading}
                      onChange={(e) => editSection(i, { heading: e.target.value })}
                      aria-label={`${i + 1}번 소제목`}
                      rows={1}
                      className={cn(field, "text-lg font-bold")}
                    />
                    <textarea
                      value={s.body}
                      onChange={(e) => editSection(i, { body: e.target.value })}
                      aria-label={`${i + 1}번 단락`}
                      className={field}
                    />
                  </section>
                ))}
                <textarea
                  value={run.blog.outro}
                  onChange={(e) => edit({ outro: e.target.value })}
                  aria-label="마무리"
                  className={field}
                />
                {infoLines(run.blog).length > 0 && (
                  <p className="whitespace-pre-line rounded-xl bg-subtle px-4 py-3 text-sm text-body">
                    {infoLines(run.blog).join("\n")}
                  </p>
                )}
                <textarea
                  value={tagsOf(run.blog)}
                  onChange={(e) =>
                    edit({ hashtags: e.target.value.split(/[\s#]+/).filter(Boolean) })
                  }
                  aria-label="해시태그"
                  className={cn(field, "text-sm text-brand-700")}
                />
              </article>
              {run.blog.notes && <p className="text-sm text-muted">{run.blog.notes}</p>}
            </div>
          )}
        </div>
        <div className="mx-auto max-w-[760px]">
          <RecentWorks refresh={savedAt} current={currentId} kind="blog" />
        </div>
      </div>
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "h-10 rounded-full border px-4 text-sm transition-colors",
        on
          ? "border-brand-700 bg-brand-50 font-semibold text-brand-800"
          : "border-line bg-surface text-body hover:bg-subtle",
      )}
    >
      {children}
    </button>
  );
}

function Seg({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "h-9 rounded-lg px-3 text-sm transition-colors",
        on ? "bg-surface font-semibold text-ink shadow-sm" : "text-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
