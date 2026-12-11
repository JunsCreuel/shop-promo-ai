"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";
import { canvasSansFamily } from "../banner-editor/fonts";
import type { ImageLayer, Layer } from "../banner-editor/templates";
import { LiveCanvas } from "../auto-banner/LiveCanvas";
import { STYLE_PRESETS, type StyleId } from "../auto-banner/presets";
import {
  CARD_THEMES,
  CARD_THEME_IDS,
  THEME_IMAGE,
  THEME_PALETTE,
  isCardTheme,
  type CardThemeId,
} from "./themes";
import {
  callCards,
  callImage,
  callRewrite,
  onCredits,
  type CardsAi,
} from "../auto-banner/aiClient";
import { loadDesign, saveDesign } from "../auto-banner/designsClient";
import { CARD_SIZES, composeCard } from "./composeCard";
import { Icon } from "@/components/ui/Icon";
import { RecentWorks } from "@/components/layout/RecentWorks";
import { useSaveFiles, type SaveFile } from "@/components/ui/saveFiles";
import { PHOTO_LOOKS, lookFromText, type PhotoLook } from "../auto-banner/looks";
import { cardsAllowed, cardsCost, perkLockedMessage, type CreditStatus } from "@/lib/credits/plans";
import { accountOf, remainLabel, usedTail } from "../auto-banner/usage";

/**
 * 인스타 카드뉴스 (/create/cards, 유료 요금제 전용).
 * 문장 한 줄 → AI 가 5~8장 글·인스타 본문·해시태그를 짠다(/api/auto/cards, 200) → 표지 사진(쿠폰으로 무료)과
 * 내용 장마다 AI 사진(장당 100)을 한꺼번에 만든다 → 장마다 그린다. 장마다 글 고치기·바로 고치기, 사진 다시, 편집기, 실제 크기 PNG.
 * 한 세트는 내 디자인 한 칸(mode "cards", pages = 장마다 레이어, meta = 글·비율)으로 저장하고 ?d= 로 다시 연다.
 */

const COUNTS = [5, 6, 7, 8];
/** 카드뉴스 용도 (용도마다 AI 가 장 흐름을 다르게 짠다, lib/auto/cards.ts PURPOSE_TEXT) */
const PURPOSES = [
  { id: "", label: "추천" },
  { id: "tips", label: "꿀팁·정보" },
  { id: "checklist", label: "체크리스트" },
  { id: "event", label: "이벤트·할인" },
  { id: "product", label: "신메뉴·상품" },
  { id: "guide", label: "이용 안내" },
  { id: "notice", label: "공지" },
  { id: "compare", label: "비교·추천" },
] as const;
type PurposeId = (typeof PURPOSES)[number]["id"];
const TONES = [
  { id: "", label: "추천" },
  { id: "polite", label: "정중하게" },
  { id: "friendly", label: "친근하게" },
  { id: "bold", label: "짧고 강하게" },
  { id: "trendy", label: "요즘 말투" },
] as const;
type ToneId = (typeof TONES)[number]["id"];
const HOOK_LABEL = { question: "질문형", number: "숫자형", reversal: "반전형" } as const;
const MAX_PAGES = 10;

type Shape = "portrait" | "square";
type Photo = { image: string | null; cutout: string | null; status: "loading" | "ok" | "error" };
type Run =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; ai: CardsAi; shape: Shape };
type Save = "idle" | "saving" | "saved" | "error";
type Mode = "shorter" | "longer" | "fun";
const MODES: { id: Mode; label: string }[] = [
  { id: "shorter", label: "더 짧게" },
  { id: "longer", label: "더 자세히" },
  { id: "fun", label: "더 재밌게" },
];

/** 저장한 장에서 사진·누끼 주소를 찾는다 (그 장을 새로 그릴 때 사진을 잃지 않게) */
function photoOf(layers: Layer[] | undefined): Photo | undefined {
  const img = layers?.find((l): l is ImageLayer => l.kind === "image" && l.id === "photo");
  const cut = layers?.find((l): l is ImageLayer => l.kind === "image" && l.id === "cutout");
  if (!img?.src && !cut?.src) return undefined;
  return { image: img?.src ?? null, cutout: cut?.src ?? null, status: "ok" };
}
/** 저장한 세트 전체에서 세트 공통 사진(배경 "set-bg"·누끼 "cutout")을 찾는다 */
function setImagesOf(pages: Record<number, Layer[]>): Photo | undefined {
  const all = Object.values(pages).flat();
  const bg = all.find(
    (l): l is ImageLayer => l.kind === "image" && l.id === "set-bg" && Boolean(l.src),
  );
  const cut = all.find(
    (l): l is ImageLayer => l.kind === "image" && l.id === "cutout" && Boolean(l.src),
  );
  if (!bg && !cut) return undefined;
  return { image: bg?.src ?? null, cutout: cut?.src ?? null, status: "ok" };
}
const styleName = (id: string) =>
  isCardTheme(id) ? CARD_THEMES[id].name : (STYLE_PRESETS[id as StyleId]?.name ?? "");

export default function CardNews({
  initialCredits,
  initialDesignId,
  initialText = "",
  autoGo = false,
}: {
  initialCredits: CreditStatus | null;
  initialDesignId: string | null;
  initialText?: string;
  autoGo?: boolean;
}) {
  const [text, setText] = useState(initialText);
  const [style, setStyle] = useState<CardThemeId | "">("");
  const [count, setCount] = useState(6);
  const [tone, setTone] = useState<ToneId>("");
  const [purpose, setPurpose] = useState<PurposeId>("");
  const [look, setLook] = useState<PhotoLook>("auto");
  // 문구 다시 쓰는 중인 장 (장 번호 → 방향), 실패 문구
  const [rewriting, setRewriting] = useState<Record<number, Mode>>({});
  const [rewriteErr, setRewriteErr] = useState<Record<number, string>>({});
  const [shape, setShape] = useState<Shape>("portrait");
  const [run, setRun] = useState<Run>(initialDesignId ? { status: "loading" } : { status: "idle" });
  const [credits, setCredits] = useState(initialCredits);
  // 장마다 사진 (0번 = 표지, 누끼 포함)
  const [photos, setPhotos] = useState<Record<number, Photo>>({});
  // 결과 화면에서 직접 고친 장 (장 번호 → 레이어). 저장한 세트를 열면 모든 장이 여기로 들어온다
  const [edited, setEdited] = useState<Record<number, Layer[]>>({});
  const [save, setSave] = useState<Save>(initialDesignId ? "saved" : "idle");
  const designId = useRef<string | null>(initialDesignId);
  // 최근 작업 목록을 새로 부르는 신호 (저장될 때마다) · 지금 열린 세트
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const { save: saveImages, retry: saveRetry } = useSaveFiles();
  const [currentId, setCurrentId] = useState<string | null>(initialDesignId);
  // 고칠 때마다 올라가는 번호 (저장하는 동안 또 고쳤으면 서버 응답으로 덮어쓰지 않으려고)
  const ver = useRef(0);
  const [exportRefs] = useState<MutableRefObject<(() => Promise<Blob | null>) | null>[]>(() =>
    Array.from({ length: MAX_PAGES }, () => ({ current: null })),
  );
  const [coverSnap] = useState<MutableRefObject<(() => string | null) | null>>(() => ({
    current: null,
  }));
  const fontFamily = useMemo(
    () => (typeof document === "undefined" ? "sans-serif" : canvasSansFamily()),
    [],
  );

  useEffect(
    () =>
      onCredits((e) => {
        if ("out" in e)
          setRun((r) =>
            r.status === "done"
              ? r
              : { status: "error", message: "이용 횟수를 모두 사용했습니다." },
          );
        else if (e.balance !== null)
          setCredits((c) => (c ? { ...c, balance: e.balance as number } : c));
      }),
    [],
  );

  // 저장한 세트 다시 열기
  useEffect(() => {
    if (!initialDesignId) return;
    let alive = true;
    void loadDesign(initialDesignId).then((d) => {
      if (!alive) return;
      const meta = d?.meta as { ai?: CardsAi; shape?: Shape } | null | undefined;
      if (!d || d.mode !== "cards" || !meta?.ai || !d.pages?.length) {
        designId.current = null;
        setSave("idle");
        return setRun({ status: "error", message: "카드뉴스를 불러오지 못했어요." });
      }
      setEdited(Object.fromEntries(d.pages.map((p, i) => [i, p.layers])));
      setRun({
        status: "done",
        ai: meta.ai,
        shape: meta.shape === "square" ? "square" : "portrait",
      });
    });
    return () => {
      alive = false;
    };
  }, [initialDesignId]);

  const allowed = !credits || credits.unlimited || cardsAllowed(credits.plan);
  const busy = Object.values(photos).some((p) => p.status === "loading");
  const cost = cardsCost(count);
  const short = Boolean(credits && !credits.unlimited && credits.balance < cost);
  // 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, usage.ts)
  const account = accountOf(credits);
  // 글 고치기 칸이 열린 장
  const [textOpen, setTextOpen] = useState<number | null>(null);

  async function photoFor(ai: CardsAi, i: number, ticket: string | null) {
    setPhotos((p) => ({
      ...p,
      [i]: { image: p[i]?.image ?? null, cutout: null, status: "loading" },
    }));
    const subject = (i === 0 ? ai.subject : ai.slides[i]?.subject) || ai.subject;
    let img;
    if (isCardTheme(ai.style)) {
      // 0번 = 세트 사진 (메모장·엽서는 배경, 파스텔은 누끼 주인공), 나머지 = 그 장 사진
      img = await callImage(
        i === 0 ? ai.style : "card_photo",
        "portrait",
        subject,
        THEME_PALETTE[ai.style],
        ai.mood,
        ticket,
        ai.industry,
        i === 0 && THEME_IMAGE[ai.style] === "cutout",
        ai.look ?? "auto",
      );
    } else {
      const sc = STYLE_PRESETS[ai.style as StyleId]?.scheme;
      img = await callImage(
        ai.style as StyleId,
        "portrait",
        subject,
        sc ? [sc.bg, sc.accent] : [],
        ai.mood,
        ticket,
        ai.industry,
        i === 0,
        ai.look ?? "auto",
      );
    }
    // 사진을 넣으면 그 장은 새로 그린다 (직접 고친 것은 사라짐)
    if (img.kind === "ok")
      setEdited((e) => Object.fromEntries(Object.entries(e).filter(([k]) => Number(k) !== i)));
    setPhotos((p) => ({
      ...p,
      [i]:
        img.kind === "ok"
          ? { image: img.image, cutout: i === 0 ? (img.cutout ?? null) : null, status: "ok" }
          : { image: p[i]?.image ?? null, cutout: p[i]?.cutout ?? null, status: "error" },
    }));
    if (img.kind === "ok") {
      ver.current++;
      setSave("idle");
    }
  }

  // 결과 칸 (만들기를 누르면 그쪽으로 화면을 내린다)
  const resultRef = useRef<HTMLDivElement>(null);

  async function make() {
    if (!text.trim() || run.status === "loading" || busy || short) return;
    window.setTimeout(
      () => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      80,
    );
    setRun({ status: "loading" });
    setEdited({});
    setPhotos({});
    designId.current = null;
    setCurrentId(null);
    setSave("idle");
    // 주소만 바꾼다 (화면을 다시 불러오지 않게)
    window.history.replaceState(null, "", "/create/cards");
    const r = await callCards(text.trim(), style, count, tone, purpose);
    if (r.kind === "off")
      return setRun({ status: "error", message: "카드뉴스 기능이 아직 연결되지 않았어요." });
    if (r.kind === "error") return setRun({ status: "error", message: r.message });
    const full: CardsAi = {
      ...r.result,
      tone,
      look: look !== "auto" ? look : (lookFromText(text) ?? "auto"),
    };
    setRun({ status: "done", ai: full, shape });
    // 표지 + 내용 장 사진을 한꺼번에 (마무리 장은 글만)
    const jobs = full.slides
      .slice(0, MAX_PAGES)
      .flatMap((sl, i) =>
        i === 0
          ? [photoFor(full, 0, r.ticket)]
          : sl.kind === "content"
            ? [photoFor(full, i, null)]
            : [],
      );
    await Promise.all(jobs);
  }

  // 첫 화면에서 카드뉴스를 골라 만들기를 눌렀으면 바로 만든다 (한 번만)
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoGo || autoStarted.current || !initialText.trim() || !allowed || initialDesignId)
      return;
    autoStarted.current = true;
    void make();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = useMemo(() => {
    if (run.status !== "done") return [];
    const size = CARD_SIZES[run.shape];
    const { ai } = run;
    const shop = {
      name: ai.shop.name,
      phone: ai.shop.phone,
      address: ai.shop.address,
      benefit: ai.shop.benefit,
      period: ai.shop.period,
    };
    const theme = isCardTheme(ai.style) ? CARD_THEMES[ai.style] : null;
    const set = photos[0];
    // 파스텔은 누끼가 없으면(실패) 원래 사진을 배경 자리로 넘겨 흰 카드 안에 보여 준다
    const bg =
      theme && set
        ? THEME_IMAGE[ai.style as CardThemeId] === "bg" || !set.cutout
          ? set.image
          : null
        : null;
    return ai.slides.slice(0, MAX_PAGES).map((s, i) => {
      const base = theme
        ? {
            size,
            ...theme.compose({
              slide: s,
              index: i,
              total: ai.slides.length,
              shop,
              label: ai.label,
              series: ai.slides[0]?.title.replace(/\n/g, " ") ?? "",
              size,
              bg,
              photo: i > 0 ? (photos[i]?.image ?? null) : null,
              cutout: set?.cutout ?? null,
            }),
          }
        : {
            size,
            ...composeCard(
              STYLE_PRESETS[ai.style as StyleId],
              s,
              i,
              ai.slides.length,
              shop,
              ai.label,
              size,
              photos[i]?.image ?? null,
              photos[i]?.cutout ?? null,
            ),
          };
      return edited[i] ? { ...base, layers: edited[i] } : base;
    });
  }, [run, photos, edited]);

  // 저장: 사진이 다 나온 뒤, 고친 뒤 2초 쉬면 자동으로
  useEffect(() => {
    if (run.status !== "done" || busy || save !== "idle" || !items.length) return;
    const { ai, shape: runShape } = run;
    const t = setTimeout(async () => {
      const v = ver.current;
      setSave("saving");
      const pages = items.map((it) => ({ background: it.background, layers: it.layers }));
      const r = await saveDesign(designId.current, {
        title: `${ai.shop.name || "카드뉴스"} · 카드뉴스 ${pages.length}장`.slice(0, 60),
        sizeId: CARD_SIZES[runShape].id,
        style: ai.style,
        mode: "cards",
        background: pages[0].background,
        layers: pages[0].layers,
        pages,
        meta: { ai, shape: runShape },
        thumb: coverSnap.current?.() ?? undefined,
      });
      if (!r) return setSave("error");
      const first = !designId.current;
      designId.current = r.id;
      if (v !== ver.current) {
        // 저장하는 동안 또 고쳤으면 한 번 더 저장한다
        setSave("idle");
      } else {
        // 서버가 사진을 주소로 바꿔 돌려준 레이어로 맞춘다 (다음 저장 때 사진을 다시 올리지 않게)
        if (r.pages) setEdited(Object.fromEntries(r.pages.map((p, i) => [i, p.layers])));
        setSave("saved");
      }
      if (first) window.history.replaceState(null, "", `/create/cards?d=${r.id}`);
      setCurrentId(r.id);
      if (first) setSavedAt(r.id);
    }, 2000);
    return () => clearTimeout(t);
  }, [run, busy, save, items, coverSnap]);

  function onEdit(i: number, layers: Layer[]) {
    setEdited((e) => ({ ...e, [i]: layers }));
    ver.current++;
    setSave("idle");
  }

  /** i 번째 장의 글을 바꾸고 그 장만 새로 그린다 (사진은 그대로, 그 장에서 직접 고친 것은 사라짐) */
  function redraw(i: number, patch: Partial<CardsAi["slides"][number]>) {
    setRun((cur) =>
      cur.status === "done"
        ? {
            ...cur,
            ai: {
              ...cur.ai,
              slides: cur.ai.slides.map((s, j) => (j === i ? { ...s, ...patch } : s)),
            },
          }
        : cur,
    );
    const theme = run.status === "done" && isCardTheme(run.ai.style);
    // 테마 세트: 0번 = 세트 공통 사진 (저장한 장들에서 찾는다), 그 밖의 장은 그 장 사진
    const keep = theme && i === 0 ? undefined : photoOf(edited[i]);
    const set = theme ? setImagesOf(edited) : undefined;
    setPhotos((p) => {
      let next = p;
      if (!next[i] && keep) next = { ...next, [i]: keep };
      if (set && !next[0]) next = { ...next, 0: set };
      return next;
    });
    setEdited((e) => Object.fromEntries(Object.entries(e).filter(([k]) => Number(k) !== i)));
    ver.current++;
    setSave("idle");
  }

  /** 표지 제목을 다른 훅(질문형·숫자형·반전형)으로 바꾼다 */
  function pickHook(h: { title: string; body: string }) {
    redraw(0, { title: h.title, body: h.body });
  }

  /** 한 장 문구 다시 쓰기 (더 짧게·자세히·재밌게, 100크레딧) */
  async function rewrite(i: number, mode: Mode) {
    if (run.status !== "done" || rewriting[i]) return;
    const { ai } = run;
    const slide = ai.slides[i];
    if (!slide) return;
    setRewriting((r) => ({ ...r, [i]: mode }));
    setRewriteErr((e) => ({ ...e, [i]: "" }));
    const s = ai.shop;
    const facts = [
      s.name,
      s.phone,
      s.address,
      s.benefit,
      s.period,
      ...s.menus.map((m) => `${m.name} ${m.price}`),
    ]
      .filter(Boolean)
      .join("\n");
    const r = await callRewrite(slide, mode, ai.tone ?? "", facts);
    setRewriting((x) => Object.fromEntries(Object.entries(x).filter(([k]) => Number(k) !== i)));
    if (r.kind === "error") return setRewriteErr((e) => ({ ...e, [i]: r.message }));
    redraw(i, r.slide);
  }

  /** i 번째 장 그림 파일 */
  async function fileOf(i: number): Promise<SaveFile | null> {
    const blob = await exportRefs[i]?.current?.();
    return blob ? { blob, name: `카드뉴스-${String(i + 1).padStart(2, "0")}.png` } : null;
  }
  // 휴대폰은 공유 창(사진 저장·인스타로 여러 장 한 번에), PC 는 파일 다운로드
  async function download(i: number) {
    const f = await fileOf(i);
    if (f) await saveImages([f]);
  }
  async function downloadAll() {
    const files: SaveFile[] = [];
    for (let i = 0; i < items.length; i++) {
      const f = await fileOf(i);
      if (f) files.push(f);
    }
    await saveImages(files);
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-12 text-center">
        <h1 className="mb-6 text-xl font-bold">카드뉴스</h1>
        <p className="rounded-card bg-subtle px-5 py-8 text-body">{perkLockedMessage("cards")}</p>
        <Link href="/pricing" className={cn(buttonClasses({ size: "md" }), "mt-5")}>
          요금제 보기
        </Link>
      </div>
    );
  }

  const caption =
    run.status === "done"
      ? `${run.ai.caption.trim()}\n\n${run.ai.hashtags.map((h) => `#${h.replace(/^#/, "").replace(/\s+/g, "")}`).join(" ")}`
      : "";
  const saveText =
    save === "saving"
      ? "저장 중…"
      : save === "saved"
        ? "내 디자인에 저장됨"
        : save === "error"
          ? "저장하지 못했어요"
          : "";

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[minmax(380px,460px)_1fr]">
      {/* 왼쪽: 만들기 칸 */}
      <div className="space-y-4 px-5 pb-10 pt-8 lg:overflow-y-auto lg:border-r lg:border-line-soft">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">카드뉴스</h1>
          {credits && !credits.unlimited && (
            <span className="text-sm font-semibold tabular-nums text-ink">
              {remainLabel(account, credits.balance, credits.trial)}
            </span>
          )}
        </div>
        <Textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="예) 가을 수분 관리 이벤트 카드뉴스, 첫 방문 20% 할인, 수분 관리 7만원 리프팅 9만원, 02-123-4567"
          maxLength={1600}
          aria-label="카드뉴스 내용"
        />
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="용도">
          {PURPOSES.map((p) => (
            <Chip key={p.id} on={purpose === p.id} onClick={() => setPurpose(p.id)}>
              {p.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="스타일">
          <Chip on={style === ""} onClick={() => setStyle("")}>
            추천
          </Chip>
          {CARD_THEME_IDS.map((id) => (
            <Chip key={id} on={style === id} onClick={() => setStyle(id)}>
              {CARD_THEMES[id].name}
            </Chip>
          ))}
        </div>
        <div
          className="flex flex-wrap gap-1 rounded-btn bg-subtle p-1 sm:inline-flex"
          role="radiogroup"
          aria-label="사진 느낌"
        >
          {PHOTO_LOOKS.map((l) => (
            <Seg key={l.id} on={look === l.id} onClick={() => setLook(l.id)}>
              {l.label}
            </Seg>
          ))}
        </div>
        <div
          className="flex flex-wrap gap-1 rounded-btn bg-subtle p-1 sm:inline-flex"
          role="radiogroup"
          aria-label="말투"
        >
          {TONES.map((t) => (
            <Seg key={t.id} on={tone === t.id} onClick={() => setTone(t.id)}>
              {t.label}
            </Seg>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex gap-1 rounded-btn bg-subtle p-1"
            role="radiogroup"
            aria-label="장 수"
          >
            {COUNTS.map((n) => (
              <Seg key={n} on={count === n} onClick={() => setCount(n)}>
                {n}장
              </Seg>
            ))}
          </div>
          <div className="flex gap-1 rounded-btn bg-subtle p-1" role="radiogroup" aria-label="비율">
            <Seg on={shape === "portrait"} onClick={() => setShape("portrait")}>
              4:5
            </Seg>
            <Seg on={shape === "square"} onClick={() => setShape("square")}>
              1:1
            </Seg>
          </div>
        </div>
        <Button
          className="w-full"
          onClick={() => void make()}
          loading={run.status === "loading" || busy}
          disabled={!text.trim() || short}
        >
          {short ? "잔여 이용 횟수 없음" : "카드뉴스 만들기"}
          <span className="ml-1.5 text-white/70">{`${count}장${usedTail(account, "카드뉴스 1세트")}`}</span>
        </Button>
      </div>

      {/* 오른쪽: 결과 + 최근 작업 */}
      <div className="space-y-12 border-t border-line-soft px-5 pb-24 pt-8 lg:overflow-y-auto lg:border-t-0 lg:px-8">
        <div ref={resultRef} className="scroll-mt-6">
          {run.status === "idle" && (
            <div
              className="hidden min-h-[360px] items-center justify-center rounded-card border border-dashed border-line lg:flex"
              aria-hidden
            >
              <Icon name="card" className="h-8 w-8 text-faint" />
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
          {run.status === "done" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  {styleName(run.ai.style)} · {items.length}장{busy ? " · 사진 만드는 중…" : ""}
                  {saveText && (
                    <span className={cn("ml-2", save === "error" && "text-red-700")}>
                      · {saveText}
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  {saveRetry}
                  <Button variant="secondary" onClick={() => void downloadAll()}>
                    모두 다운로드
                  </Button>
                </div>
              </div>
              <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-3 lg:-mx-8 lg:px-8">
                {items.map((it, i) => {
                  const ph = photos[i];
                  const kind = run.ai.slides[i]?.kind;
                  return (
                    <div
                      key={`${i}-${run.shape}`}
                      className="w-[300px] shrink-0 snap-start space-y-2"
                    >
                      <LiveCanvas
                        item={it}
                        fontFamily={fontFamily}
                        maxH={run.shape === "portrait" ? 375 : 300}
                        onChange={(layers) => onEdit(i, layers)}
                        exportRef={exportRefs[i]}
                        snapshotRef={i === 0 ? coverSnap : undefined}
                      />
                      {/* 장마다 버튼 둘: 다운로드 · 고치기 (2026-11-26 P-006 서비스기획팀 제안: 8개는 40~50대에게 많음). 고치기를 펴면 사진 다시 · 문구 다시 · 글 고치기 · 편집기 */}
                      <div className="flex items-center gap-1">
                        <span className="mr-auto text-xs text-muted">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => void download(i)}>
                          다운로드
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-expanded={textOpen === i}
                          onClick={() => setTextOpen(textOpen === i ? null : i)}
                        >
                          {textOpen === i ? "고치기 닫기" : "고치기"}
                        </Button>
                      </div>
                      {ph?.status === "error" && (
                        <p className="text-xs text-red-700">사진을 만들지 못했어요.</p>
                      )}
                      {rewriteErr[i] && <p className="text-xs text-red-700">{rewriteErr[i]}</p>}
                      {textOpen === i && (
                        <div className="space-y-3 rounded-card border border-line-soft bg-white p-3">
                          <div className="flex flex-wrap items-center gap-1">
                            {(kind === "content" ||
                              (kind === "cover" && ph?.status === "error")) && (
                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-8 px-2.5 text-xs"
                                loading={ph?.status === "loading"}
                                onClick={() => void photoFor(run.ai, i, null)}
                              >
                                {`${ph?.status === "ok" || it.layers.some((l) => l.kind === "image") ? "사진 다시" : "사진 넣기"}${usedTail(account, "1회")}`}
                              </Button>
                            )}
                          </div>
                          <div>
                            <p className="mb-1 text-xs text-muted">{`문구 다시 쓰기${usedTail(account, "1회")}`}</p>
                            <div className="flex items-center gap-1">
                              {MODES.map((m) => (
                                <Button
                                  key={m.id}
                                  variant="secondary"
                                  size="sm"
                                  className="h-8 px-2.5 text-xs"
                                  loading={rewriting[i] === m.id}
                                  disabled={Boolean(rewriting[i])}
                                  onClick={() => void rewrite(i, m.id)}
                                >
                                  {m.label}
                                </Button>
                              ))}
                            </div>
                          </div>
                          {run.ai.slides[i] && (
                            <SlideText
                              key={`${i}-${run.ai.slides[i].title}`}
                              slide={run.ai.slides[i]}
                              onApply={(patch) => redraw(i, patch)}
                            />
                          )}
                        </div>
                      )}
                      {kind === "cover" && (run.ai.hooks?.length ?? 0) > 1 && (
                        <div className="space-y-1.5" role="radiogroup" aria-label="표지 제목">
                          {run.ai.hooks!.map((h) => {
                            const on = run.ai.slides[0]?.title === h.title;
                            return (
                              <button
                                key={h.type + h.title}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => pickHook(h)}
                                className={cn(
                                  "flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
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
                                  {HOOK_LABEL[h.type]}
                                </span>
                                <span className="whitespace-pre-line leading-snug">{h.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mx-auto max-w-[760px] space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">인스타 본문</h2>
                  <CopyButton text={caption} />
                </div>
                <Textarea rows={8} value={caption} readOnly aria-label="인스타 본문" />
                {run.ai.notes && <p className="text-sm text-muted">{run.ai.notes}</p>}
              </div>
            </div>
          )}
        </div>
        <RecentWorks refresh={savedAt} current={currentId} kind="cards" />
      </div>
    </div>
  );
}

/** 한 장 글 고치기 (제목·설명·항목 한 줄에 하나). 적용하면 그 장만 새로 그린다 (사진은 그대로) */
function SlideText({
  slide,
  onApply,
}: {
  slide: CardsAi["slides"][number];
  onApply: (patch: Partial<CardsAi["slides"][number]>) => void;
}) {
  const [title, setTitle] = useState(slide.title);
  const [body, setBody] = useState(slide.body);
  const [points, setPoints] = useState(slide.points.join("\n"));
  const field =
    "w-full rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-ink";
  return (
    <form
      className="space-y-2 rounded-xl border border-line bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onApply({
          title: title.trim(),
          body: body.trim(),
          points: points
            .split("\n")
            .map((p) => p.trim())
            .filter(Boolean)
            .slice(0, 8),
        });
      }}
    >
      <label className="block text-xs font-semibold text-muted">
        제목
        <textarea
          rows={2}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
          className={cn(field, "mt-1 resize-none")}
        />
      </label>
      <label className="block text-xs font-semibold text-muted">
        설명
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={300}
          className={cn(field, "mt-1 resize-none")}
        />
      </label>
      <label className="block text-xs font-semibold text-muted">
        항목 (한 줄에 하나, 가격은 이름 | 가격)
        <textarea
          rows={4}
          value={points}
          onChange={(e) => setPoints(e.target.value)}
          maxLength={600}
          className={cn(field, "mt-1 resize-none")}
        />
      </label>
      <Button type="submit" size="sm" className="w-full">
        적용
      </Button>
    </form>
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
