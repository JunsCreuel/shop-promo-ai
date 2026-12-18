"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ServiceWork } from "@/components/landing/ServiceWork";
import { CONSULT_LABEL } from "@/config/site";
import { LeadForm } from "@/components/leads/LeadForm";
import { passOn } from "@/components/auto-banner/agent/arrows";
import { firstOffer } from "@/components/auto-banner/agent/firstOffer";
import { SHOP_INDUSTRIES, industryLabel } from "@/components/shop/industries";
import type { ClientAsset } from "@/lib/clients/assetKinds";
import { shopProgress, type ShopStep, type ShopStepId } from "@/lib/clients/shopSteps";
import { TitleBar } from "@/components/landing/TitleBar";
import { Icon } from "@/components/ui/Icon";

type Shop = { id: string; name: string; industry: string; area: string; menu: string; phone: string; colors: string };
type Data = { shop: Shop | null; assets?: ClientAsset[]; steps?: ShopStep[]; made?: boolean };

const picture = (id: string) => `/api/my-shop/assets/${id}`;
/** 고르는 칩 · 칸 (만들기 화면 밖 = 고르면 ink 바탕 흰 글자, DESIGN.md) */
const chip = (on: boolean) => `press relative min-h-11 rounded-full border px-4 text-sm font-semibold after:absolute after:inset-x-0 after:-inset-y-0.5 ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;
const LABEL = "mb-2 block text-sm font-semibold text-ink";
/** 관리 서비스 진행 방식 — 단계마다 누가 하는지 (PROMO · 사장님) */
const FLOW = [
  ["매달 홍보 제안", "PROMO"],
  ["시안 확인 · 승인", "사장님"],
  ["받은 홍보물", "사장님"],
] as const;

/**
 * 내 가게 (사이트 가게 등록). 한 화면 최소 등록 → 진행 방식 ① 첫 시안 ② 가게 정보 · 사진 등록 ③ 관리 서비스 안내 · 상담.
 * 레퍼런스 원리: Google 비즈니스 프로필 최소 등록 + 완성도 · Shopify 설정 안내(하면 저절로 완료, 첫 미완료 줄만 주 버튼, 미루기) · 크몽 진행 단계 · 페이히어 짧은 상담.
 */
export function MyShop({ firstName = "" }: { firstName?: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const load = () => setRound((n) => n + 1);
  useEffect(() => {
    let live = true;
    fetch("/api/my-shop", { cache: "no-store" })
      .then(async (res) => ({ res, d: (await res.json().catch(() => null)) as (Data & { message?: string }) | null }))
      .then(({ res, d }) => {
        if (!live) return;
        if (res.ok && d) setData(d);
        else setError(d?.message ?? "불러오지 못했어요.");
      })
      .catch(() => live && setError("불러오지 못했어요."));
    return () => {
      live = false;
    };
  }, [round]);
  if (error) return <p className="text-base text-danger">{error}</p>;
  if (!data) return <p className="text-base text-muted">불러오는 중</p>;
  if (!data.shop) return <Register firstName={firstName} onDone={load} />;
  return <Home shop={data.shop} assets={data.assets ?? []} steps={data.steps ?? []} made={Boolean(data.made)} onChange={load} />;
}

function Register({ firstName, onDone }: { firstName: string; onDone: () => void }) {
  const [name, setName] = useState(firstName);
  const [industry, setIndustry] = useState("");
  const [area, setArea] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = name.trim() && industry && area.trim() && agree;
  async function submit() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/my-shop", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, industry, area, agree: true }) }).catch(() => null);
    if (res?.ok) return onDone();
    setError(((await res?.json().catch(() => null)) as { message?: string } | null)?.message ?? "다시 시도해 주세요.");
    setBusy(false);
  }
  return (
    <div className="mx-auto max-w-[560px]">
      <h1 className="font-display break-keep text-2xl font-extrabold leading-snug sm:text-3xl tracking-tight">
        가게 등록
        <TitleBar />
      </h1>
      <div className="mt-6 space-y-6">
        <div>
          <p className={LABEL}>업종</p>
          <div className="flex flex-wrap gap-x-2 gap-y-1" role="group" aria-label="업종">
            {SHOP_INDUSTRIES.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={industry === id} onClick={() => setIndustry(id)} className={chip(industry === id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className={LABEL}>가게 이름</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="예: 느린 오후" />
        </label>
        <label className="block">
          <span className={LABEL}>지역</span>
          <Input value={area} onChange={(e) => setArea(e.target.value)} maxLength={40} placeholder="예: 부산 해운대구" />
        </label>
        <div>
          <label htmlFor="agree" className="flex min-h-11 cursor-pointer items-center gap-2 py-2.5">
            <input id="agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="h-5 w-5 shrink-0 rounded border-line accent-brand-700" />
            <span className="text-sm font-semibold text-ink">가게 정보 수집 · 이용에 동의해요 (필수)</span>
          </label>
          <Link href="/privacy" className="inline-flex h-11 items-center text-sm text-muted underline">
            개인정보처리방침 보기
          </Link>
        </div>
      </div>
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      <Button onClick={submit} disabled={!ready || busy} block size="lg" className="mt-6">
        등록하고 시작하기
      </Button>
    </div>
  );
}

function Home({ shop, assets, steps, made, onChange }: { shop: Shop; assets: ClientAsset[]; steps: ShopStep[]; made: boolean; onChange: () => void }) {
  const router = useRouter();
  const firstOpen = steps.find((s) => !s.done)?.id;
  const [open, setOpen] = useState<ShopStepId | "">(firstOpen ?? "");
  const [later, setLater] = useState(false);
  const [consult, setConsult] = useState(false);
  const offer = firstOffer(shop.industry, [], new Date());
  const progress = shopProgress(steps);
  const allDone = steps.length > 0 && !firstOpen;
  const photos = assets.filter((a) => a.kind === "photo");
  const label = industryLabel(shop.industry);
  const showForm = allDone || consult;

  function make() {
    // 만들기 대화의 첫 부탁으로 가게 이름 · 업종 · 다가오는 홍보를 건넨다 (arrows.ts), 가게 사진은 3장까지 같이
    const text = [`${shop.name}${label ? ` (${label}, ${shop.area})` : ""}`, offer ? `${offer.what} 포스터` : "가게 홍보 포스터", shop.phone && `전화 ${shop.phone}`, shop.menu].filter(Boolean).join("\n");
    passOn("promo", text, photos.slice(-3).map((p) => picture(p.id)));
    router.push("/create");
  }
  function openConsult() {
    setConsult(true);
    requestAnimationFrame(() => document.getElementById("consult")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const checklist = (
    <section aria-label="가게 정보 · 사진" className="rounded-card border border-line-soft p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight">가게 정보 · 사진</h2>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-muted">
          {progress.done}/{progress.total}{allDone && " ✓"}
        </span>
      </div>
      <div role="progressbar" aria-label="가게 정보 등록" aria-valuemin={0} aria-valuemax={Math.max(1, progress.total)} aria-valuenow={progress.done} className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle">
        <div className="h-full rounded-full bg-ink" style={{ width: `${progress.total ? progress.done / progress.total * 100 : 0}%` }} />
      </div>
      {!allDone && !later && (
        <>
          <ul className="mt-4 divide-y divide-line-soft">
            {steps.map((s) =>
              s.id === "basic" ? (
                <li key={s.id} className="flex min-h-12 items-center justify-between gap-3 py-2 text-base font-semibold text-ink">
                  {s.label}<Icon name="check" className="h-5 w-5 shrink-0 text-ink" />
                </li>
              ) : (
                <li key={s.id} className="py-1">
                  <button type="button" onClick={() => setOpen(open === s.id ? "" : s.id)} className="press flex min-h-12 w-full items-center justify-between gap-3 text-left hover:text-ink" aria-expanded={open === s.id}>
                    <span className="text-base font-semibold">{s.label}</span>
                    <span className="flex shrink-0 items-center gap-2 text-sm text-muted">{s.done ? "완료" : "+ 추가"}<Icon name="chevronRight" className={`h-4 w-4 ${open === s.id ? "rotate-90" : ""}`} /></span>
                  </button>
                  {open === s.id && <StepEditor id={s.id} shop={shop} assets={assets} primary={s.id === firstOpen && made} onSaved={onChange} />}
                </li>
              ),
            )}
          </ul>
          <button type="button" onClick={() => setLater(true)} className="press mt-1 inline-flex h-11 items-center text-sm font-semibold text-muted">
            다음에
          </button>
        </>
      )}
      {!allDone && later && (
        <button type="button" onClick={() => setLater(false)} className="press mt-1 inline-flex h-11 items-center text-sm font-semibold text-body">
          + 추가
        </button>
      )}
    </section>
  );

  return (
    <div className="mx-auto max-w-[1120px]">
      <header className="mb-6 sm:mb-8">
        <h1 className="font-display text-2xl font-bold tracking-tight">{shop.name}</h1>
        {(label || shop.area) && <p className="mt-1 break-keep text-sm text-muted">{[label, shop.area].filter(Boolean).join(" · ")}</p>}
      </header>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)] md:items-start md:gap-8">
        <section aria-labelledby="shop-first" className="rounded-panel bg-subtle p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 id="shop-first" className="font-display text-lg font-bold">첫 시안</h2>
            {made && <span className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Icon name="check" className="h-4 w-4" />완료</span>}
          </div>
          {offer && <p className="mt-4 break-keep text-xl font-bold leading-snug tracking-tight">{offer.ask.split(". ")[0]}.</p>}
          <Button onClick={make} variant={!made ? "primary" : "secondary"} size="lg" className="mt-5 w-full sm:w-auto">
            {offer ? `${offer.what} 포스터 만들기` : "홍보물 만들기"}
          </Button>
        </section>
        <aside>{checklist}</aside>
        <section id="consult" aria-labelledby="shop-service" className="scroll-mt-20 space-y-5 border-t border-line-soft pt-7 md:col-span-2 md:mt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="shop-service" className="font-display text-xl font-bold tracking-tight">PROMO 관리 서비스</h2>
            {!showForm && <Button onClick={openConsult} variant="secondary">{CONSULT_LABEL}</Button>}
          </div>
          <ServiceWork limit={2} />
          {showForm && <LeadForm open from="" known={{ shop: shop.name, industry: label, area: shop.area, phone: shop.phone }} />}
          <ol aria-label="관리 서비스 진행 방식" className="grid gap-3 sm:grid-cols-3">
            {FLOW.map(([what, who]) => (
              <li key={what} className="rounded-card bg-subtle p-4">
                <span className="block text-sm text-muted">{who}</span>
                <span className="mt-1 block text-base font-semibold">{what}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function StepEditor({ id, shop, assets, primary, onSaved }: { id: ShopStepId; shop: Shop; assets: ClientAsset[]; primary: boolean; onSaved: () => void }) {
  const [value, setValue] = useState(id === "menu" ? shop.menu : id === "phone" ? shop.phone : id === "colors" ? shop.colors : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kind = id === "logo" ? "logo" : "photo";
  async function upload(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("file", f);
    form.set("kind", kind);
    const res = await fetch("/api/my-shop/assets", { method: "POST", body: form }).catch(() => null);
    if (res?.ok) onSaved();
    else setError(((await res?.json().catch(() => null)) as { message?: string } | null)?.message ?? "다시 시도해 주세요.");
    setBusy(false);
  }
  async function save() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/my-shop", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ [id]: value }) }).catch(() => null);
    if (res?.ok) onSaved();
    else setError("다시 시도해 주세요.");
    setBusy(false);
  }
  if (id === "photo" || id === "logo") {
    const have = assets.filter((a) => a.kind === kind);
    return (
      <div className="mt-3 space-y-3">
        {have.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {have.map((a) => (
              <li key={a.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 사장님이 올린 그림 */}
                <img src={picture(a.id)} alt="" className={`h-20 w-20 rounded-btn ${kind === "logo" ? "object-contain" : "object-cover"} border border-line-soft`} />
              </li>
            ))}
          </ul>
        )}
        <label className={`press inline-flex h-11 cursor-pointer items-center rounded-btn px-4 text-base font-bold ${primary ? "bg-brand-700 text-white" : "border border-line"}`}>
          {busy ? "올리는 중" : id === "photo" ? "사진 올리기" : "로고 올리기"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    );
  }
  return (
    <div className="mt-3 space-y-2">
      {id === "menu" ? (
        <Textarea value={value} onChange={(e) => setValue(e.target.value)} rows={4} maxLength={600} placeholder="예: 아메리카노 4,500원" aria-label="메뉴 · 가격" />
      ) : (
        <Input value={value} onChange={(e) => setValue(e.target.value)} maxLength={id === "phone" ? 30 : 60} placeholder={id === "phone" ? "홍보물에 넣을 번호" : "예: 주황, 크림색"} aria-label={id === "phone" ? "전화번호" : "대표 색"} />
      )}
      <Button size="sm" variant={primary ? "primary" : "secondary"} onClick={save} disabled={busy}>
        저장
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
