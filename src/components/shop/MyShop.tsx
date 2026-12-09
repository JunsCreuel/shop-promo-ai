"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ServiceWork } from "@/components/landing/ServiceWork";
import { passOn } from "@/components/auto-banner/agent/arrows";
import { firstOffer } from "@/components/auto-banner/agent/firstOffer";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import type { ClientAsset } from "@/lib/clients/assetKinds";
import type { ShopStep, ShopStepId } from "@/lib/clients/shopSteps";

type Shop = { id: string; name: string; industry: string; area: string; menu: string; phone: string; colors: string };
type Data = { shop: Shop | null; assets?: ClientAsset[]; steps?: ShopStep[] };

/** 업종 (앱 가게 등록과 같은 목록 — 꽃집 · 옷가게는 한 칸) */
const INDUSTRIES = INDUSTRY_TILES.filter((t) => t.key !== "goods").map((t) => [t.id, t.key === "flower" ? "꽃집·옷가게·소품" : t.label] as const);
const picture = (id: string) => `/api/my-shop/assets/${id}`;

/**
 * 내 가게 (사이트 가게 등록, 시안 C: 한 화면 최소 등록 → 시즌 제안 + 가게 완성도 → 관리 서비스 · 상담).
 * 레퍼런스 원리: Google 비즈니스 프로필 최소 등록 + 완성도 · Shopify 설정 안내(하면 저절로 완료, 첫 미완료 줄만 주 버튼) · Canva 빈 화면 없이.
 */
export function MyShop() {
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
  if (!data.shop) return <Register onDone={load} />;
  return <Home shop={data.shop} assets={data.assets ?? []} steps={data.steps ?? []} onChange={load} />;
}

function Register({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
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
    <div className="mx-auto max-w-[560px] space-y-6">
      <h1 className="text-2xl font-extrabold">가게 등록</h1>
      <div className="space-y-2">
        <p className="text-sm text-muted">업종</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="업종">
          {INDUSTRIES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={industry === id} onClick={() => setIndustry(id)} className={`press h-11 rounded-full border px-4 text-base font-semibold ${industry === id ? "border-brand-700 bg-brand-50 text-brand-700" : "border-line"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="block space-y-2">
        <span className="text-sm text-muted">가게 이름</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="예: 느린 오후" />
      </label>
      <label className="block space-y-2">
        <span className="text-sm text-muted">지역</span>
        <Input value={area} onChange={(e) => setArea(e.target.value)} maxLength={40} placeholder="예: 부산 해운대구" />
      </label>
      <div>
        <Checkbox id="agree" checked={agree} onChange={(e) => setAgree(e.target.checked)} label="가게 정보 수집 · 이용에 동의해요 (필수)" />
        <Link href="/privacy" className="text-sm text-muted underline">
          개인정보처리방침 보기
        </Link>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button onClick={submit} disabled={!ready || busy} block>
        등록하고 시작하기
      </Button>
    </div>
  );
}

function Home({ shop, assets, steps, onChange }: { shop: Shop; assets: ClientAsset[]; steps: ShopStep[]; onChange: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState<ShopStepId | "">(steps.find((s) => !s.done)?.id ?? "");
  const offer = firstOffer(shop.industry, [], new Date());
  const done = steps.filter((s) => s.done).length;
  const allDone = steps.length > 0 && done === steps.length;
  const photos = assets.filter((a) => a.kind === "photo");
  const firstOpen = steps.find((s) => !s.done)?.id;

  function make() {
    // 만들기 대화의 첫 부탁으로 가게 이름 · 업종 · 다가오는 홍보를 건넨다 (arrows.ts), 가게 사진은 3장까지 같이
    const label = INDUSTRIES.find(([id]) => id === shop.industry)?.[1] ?? "";
    const text = [`${shop.name}${label ? ` (${label}, ${shop.area})` : ""}`, offer ? `${offer.what} 포스터` : "가게 홍보 포스터", shop.phone && `전화 ${shop.phone}`, shop.menu].filter(Boolean).join("\n");
    passOn("promo", text, photos.slice(-3).map((p) => picture(p.id)));
    router.push("/create");
  }

  return (
    <div className="mx-auto grid max-w-[1120px] gap-8 md:grid-cols-[1fr_400px]">
      <section className="space-y-4">
        <h1 className="text-2xl font-extrabold">{shop.name}</h1>
        <div className="space-y-3 rounded-card border border-line-soft p-5">
          {offer && <p className="text-lg font-bold">{offer.ask.split(". ")[0]}.</p>}
          <Button onClick={make} variant={firstOpen ? "secondary" : "primary"}>
            {offer ? `${offer.what} 포스터 만들기` : "홍보물 만들기"}
          </Button>
        </div>
        {allDone && (
          <div className="space-y-4 rounded-card border border-line-soft p-5">
            <h2 className="text-xl font-bold">PROMO 관리 서비스</h2>
            <ServiceWork limit={2} />
            <Link href="/pricing#consult" className="press inline-flex h-12 items-center rounded-btn bg-brand-700 px-5 text-base font-bold text-white">
              상담 신청
            </Link>
          </div>
        )}
      </section>
      <aside className="space-y-3 rounded-card border border-line-soft p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">가게 완성도</h2>
          <span className="text-base font-semibold">
            {done} / {steps.length}
          </span>
        </div>
        <ul className="divide-y divide-line-soft">
          {steps.map((s) => (
            <li key={s.id} className="py-3">
              <button type="button" disabled={s.id === "basic"} onClick={() => setOpen(open === s.id ? "" : s.id)} className="flex w-full items-center justify-between text-left" aria-expanded={open === s.id}>
                <span className="text-base font-semibold">{s.label}</span>
                <span className={`text-sm ${s.done ? "text-brand-700" : "text-muted"}`}>{s.done ? "완료" : "+ 추가"}</span>
              </button>
              {open === s.id && <StepEditor id={s.id} shop={shop} assets={assets} primary={s.id === firstOpen} onSaved={onChange} />}
            </li>
          ))}
        </ul>
        {!allDone && (
          <Link href="/pricing#consult" className="block text-sm text-muted underline">
            상담 신청
          </Link>
        )}
      </aside>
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
