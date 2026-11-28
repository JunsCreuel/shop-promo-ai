"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Button, FormField, Input, Textarea } from "@/components/ui";
import { PlanView } from "./PlanView";
import { cn } from "@/lib/utils/cn";
import { priceInputValue, todayIn } from "@/lib/locale/format";
import {
  BOOKING_METHODS,
  LIMITS,
  emptyEventForm,
  emptyStoreForm,
  emptyTreatment,
  validateEventForm,
  type BookingMethod,
  type Errors,
  type EventFacts,
  type EventForm as EventFormValue,
  type SavedTreatmentForm,
  type StoreForm,
} from "@/lib/event/schema";

/**
 * 행사 홍보 세트 1단계: 첫 방문 이벤트 입력 양식 (휴대폰 화면 기준, 2026-11-13).
 * 가게 정보는 한 번 저장하면 접힌 한 줄로만 보이고(수정 가능), 행사 정보는 매번 적는다.
 * 저장하면 서버가 같은 검사를 한 번 더 하고 stores/{id}·events/{id} 에 넣는다. AI·크레딧 없음.
 */

const BOOKING_SHORT: Record<BookingMethod, string> = { naver: "네이버 예약", phone: "전화", both: "둘 다" };
/** 비워 두면 결과가 단조로워지는 칸 옆의 짧은 안내 (2026-11-13 사용자 지시 — "안내 문구 넣지 않기" 규칙의 예외) */
const RICH_HINT = "적어 주시면 글이 훨씬 풍성해져요";
const fieldId = (key: string) => `f-${key.replace(/\./g, "-")}`;

export default function EventForm({ initialStore, savedTreatments = [], admin = false }: { initialStore: StoreForm | null; savedTreatments?: SavedTreatmentForm[]; admin?: boolean }) {
  const [store, setStore] = useState<StoreForm>(initialStore ? { ...emptyStoreForm(), ...initialStore } : emptyStoreForm());
  const [careOpen, setCareOpen] = useState<Record<number, boolean>>({});
  const [storeOpen, setStoreOpen] = useState(!initialStore);
  const [event, setEvent] = useState<EventFormValue>(emptyEventForm());
  const [moreOpen, setMoreOpen] = useState(false);
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [failMsg, setFailMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ eventId: string; facts: EventFacts; snapshot: string } | null>(null);
  const [plan, setPlan] = useState<Record<string, Record<string, unknown>> | null>(null);
  const [planning, setPlanning] = useState(false);
  const [planFail, setPlanFail] = useState<string[]>([]);

  const snapshot = JSON.stringify({ store, event });
  const check = useMemo(() => validateEventForm({ store, event }, todayIn("KR")), [store, event]);
  const errors: Errors = { ...(tried && !check.ok ? check.errors : {}), ...serverErrors };
  const err = (key: string) => errors[key];
  const isSaved = saved?.snapshot === snapshot;

  const editStore = (patch: Partial<StoreForm>) => {
    setStore((s) => ({ ...s, ...patch }));
    setServerErrors({});
  };
  const editEvent = (patch: Partial<EventFormValue>) => {
    setEvent((e) => ({ ...e, ...patch }));
    setServerErrors({});
  };
  const editTreatment = (i: number, patch: Partial<EventFormValue["treatments"][number]>) =>
    editEvent({ treatments: event.treatments.map((t, j) => (j === i ? { ...t, ...patch } : t)) });

  /** 저장된 시술 불러오기: 빈 시술 칸에 채우고(없으면 하나 더), 행사가는 비워 둔다 */
  function loadSaved(st: SavedTreatmentForm) {
    const filled = {
      name: st.name,
      regularPrice: st.regularPrice !== null ? priceInputValue(String(st.regularPrice)) : "",
      eventPrice: "",
      duration: st.durationMin ? String(st.durationMin) : "",
      steps: st.steps.join("\n"),
      recommend: st.recommend,
    };
    const empty = event.treatments.findIndex((t) => !t.name.trim());
    const at = empty >= 0 ? empty : event.treatments.length;
    if (at >= LIMITS.treatments) return;
    const list = empty >= 0 ? event.treatments.map((t, j) => (j === empty ? filled : t)) : [...event.treatments, filled];
    editEvent({ treatments: list });
    if (filled.duration || filled.steps || filled.recommend) setCareOpen((o) => ({ ...o, [at]: true }));
    requestAnimationFrame(() => document.getElementById(fieldId(`event.treatments.${at}.eventPrice`))?.focus());
  }
  const usedNames = new Set(event.treatments.map((t) => t.name.replace(/\s+/g, "")));

  /** 오류가 난 첫 칸으로 (가게 칸이 접혀 있으면 펼친다) */
  function focusFirst(errs: Errors) {
    const first = Object.keys(errs)[0];
    if (!first) return;
    if (first.startsWith("store.")) setStoreOpen(true);
    if (first === "event.intro" || first === "event.notice") setMoreOpen(true);
    const care = /^event\.treatments\.(\d+)\.(duration|steps|recommend)$/.exec(first);
    if (care) setCareOpen((o) => ({ ...o, [Number(care[1])]: true }));
    requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
  }

  async function submit() {
    setTried(true);
    setFailMsg(null);
    if (!check.ok) return focusFirst(check.errors);
    setSaving(true);
    try {
      const res = await fetch("/api/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store, event, eventId: saved?.eventId }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; eventId?: string; facts?: EventFacts; message?: string; fieldErrors?: Errors };
      if (res.ok && body.ok && body.eventId && body.facts) {
        setSaved({ eventId: body.eventId, facts: body.facts, snapshot });
        setStoreOpen(false);
        setPlan(null); // 행사 내용이 바뀌면 예전 세트는 맞지 않음 (서버도 지움)
        setPlanFail([]);
        return;
      }
      if (body.fieldErrors && Object.keys(body.fieldErrors).length) {
        setServerErrors(body.fieldErrors);
        focusFirst(body.fieldErrors);
        return;
      }
      setFailMsg(res.status === 401 ? "로그인이 필요해요." : (body.message ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요."));
    } catch {
      setFailMsg("인터넷 연결을 확인해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  /** 2단계: 저장된 행사로 채널별 문구 만들기 */
  async function makePlan() {
    if (!saved || planning) return;
    setPlanning(true);
    setFailMsg(null);
    setPlanFail([]);
    try {
      const res = await fetch("/api/event/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId: saved.eventId }) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; plan?: Record<string, Record<string, unknown>>; message?: string; failures?: string[] };
      if (res.ok && body.ok && body.plan) {
        setPlan(body.plan);
        return;
      }
      setFailMsg(res.status === 401 ? "로그인이 필요해요." : (body.message ?? "세트를 만들지 못했어요. 다시 시도해 주세요."));
      setPlanFail(body.failures ?? []);
    } catch {
      setFailMsg("인터넷 연결을 확인해 주세요.");
    } finally {
      setPlanning(false);
    }
  }

  const storeHasError = Object.keys(errors).some((k) => k.startsWith("store."));

  return (
    <div className="md:h-full md:overflow-y-auto">
      <form
        className="mx-auto max-w-xl px-4 pt-6 sm:px-6 md:pt-10"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void (isSaved ? makePlan() : submit());
        }}
      >
        <h1 className="font-display text-xl font-bold md:text-2xl">첫 방문 이벤트</h1>

        {/* ── 가게 ── */}
        <Section title="가게">
          {!storeOpen && !storeHasError ? (
            <div className="flex items-center justify-between gap-3 rounded-card border border-line-soft bg-subtle px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">
                  {store.name} <span className="font-normal text-muted">· {store.area}</span>
                </p>
                <p className="truncate text-sm text-muted">{store.phone}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setStoreOpen(true)}>
                수정
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Field k="store.name" label="가게 이름" required error={err("store.name")}>
                <Input id={fieldId("store.name")} value={store.name} maxLength={LIMITS.storeName + 5} placeholder="라온 에스테틱" autoComplete="organization" invalid={!!err("store.name")} onChange={(e) => editStore({ name: e.target.value })} />
              </Field>
              <Field k="store.area" label="동네 이름" required error={err("store.area")}>
                <Input id={fieldId("store.area")} value={store.area} maxLength={LIMITS.area + 5} placeholder="용호동" invalid={!!err("store.area")} onChange={(e) => editStore({ area: e.target.value })} />
              </Field>
              <Field k="store.phone" label="전화번호" required error={err("store.phone")}>
                <Input id={fieldId("store.phone")} value={store.phone} inputMode="tel" type="tel" autoComplete="tel" placeholder="010-1234-5678" invalid={!!err("store.phone")} onChange={(e) => editStore({ phone: e.target.value })} />
              </Field>
              <Field k="store.address" label="주소" error={err("store.address")}>
                <Input id={fieldId("store.address")} value={store.address} maxLength={LIMITS.address + 5} placeholder="부산 남구 용호로 100, 2층" autoComplete="street-address" invalid={!!err("store.address")} onChange={(e) => editStore({ address: e.target.value })} />
              </Field>
              <Field k="store.naverBookingUrl" label="네이버 예약 링크" error={err("store.naverBookingUrl")}>
                <Input id={fieldId("store.naverBookingUrl")} value={store.naverBookingUrl} type="url" inputMode="url" placeholder="https://naver.me/…" invalid={!!err("store.naverBookingUrl")} onChange={(e) => editStore({ naverBookingUrl: e.target.value.trim() })} />
              </Field>
              <Field k="store.features" label="가게 특징" error={err("store.features")}>
                <div className="space-y-2">
                  {[0, 1, 2].map((j) => (
                    <Input
                      key={j}
                      id={j === 0 ? fieldId("store.features") : undefined}
                      aria-label={`가게 특징 ${j + 1}`}
                      value={store.features?.[j] ?? ""}
                      maxLength={LIMITS.feature + 5}
                      placeholder={["1인 프라이빗 룸", "주차 가능", "여성 전용"][j]}
                      invalid={!!err("store.features")}
                      onChange={(e) => {
                        const next = [0, 1, 2].map((x) => (x === j ? e.target.value : (store.features?.[x] ?? "")));
                        editStore({ features: next });
                      }}
                    />
                  ))}
                </div>
              </Field>
            </div>
          )}
        </Section>

        {/* ── 행사 ── */}
        <Section title="행사">
          <div className="space-y-5">
            <div className="space-y-3">
              {savedTreatments.length > 0 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="저장된 시술">
                  {savedTreatments.map((st) => {
                    const used = usedNames.has(st.name.replace(/\s+/g, ""));
                    return (
                      <button
                        key={st.name}
                        type="button"
                        disabled={used || (event.treatments.every((t) => t.name.trim()) && event.treatments.length >= LIMITS.treatments)}
                        onClick={() => loadSaved(st)}
                        className="h-9 rounded-btn border border-line bg-white px-3.5 text-sm text-body hover:bg-subtle disabled:opacity-40"
                      >
                        {st.name}
                      </button>
                    );
                  })}
                </div>
              )}
              {event.treatments.map((t, i) => (
                <fieldset key={i} aria-label={`시술 ${i + 1}`} className="space-y-2.5 rounded-card border border-line-soft p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[15px] font-semibold text-ink">
                      시술 {event.treatments.length > 1 ? i + 1 : ""}
                      <span className="ml-1 text-sm font-normal text-brand-600">(필수)</span>
                    </span>
                    {event.treatments.length > 1 && (
                      <button type="button" className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline" onClick={() => editEvent({ treatments: event.treatments.filter((_, j) => j !== i) })}>
                        삭제
                      </button>
                    )}
                  </div>
                  <Input
                    id={fieldId(`event.treatments.${i}.name`)}
                    aria-label={`시술 ${i + 1} 이름`}
                    value={t.name}
                    maxLength={LIMITS.treatmentName + 5}
                    placeholder="수분 진정 관리"
                    invalid={!!err(`event.treatments.${i}.name`)}
                    onChange={(e) => editTreatment(i, { name: e.target.value })}
                  />
                  <Err msg={err(`event.treatments.${i}.name`)} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <Price id={fieldId(`event.treatments.${i}.regularPrice`)} label="정가" value={t.regularPrice} placeholder="70,000" invalid={!!err(`event.treatments.${i}.regularPrice`)} onChange={(v) => editTreatment(i, { regularPrice: v })} />
                    <Price id={fieldId(`event.treatments.${i}.eventPrice`)} label="행사가" required value={t.eventPrice} placeholder="39,000" invalid={!!err(`event.treatments.${i}.eventPrice`)} onChange={(v) => editTreatment(i, { eventPrice: v })} />
                  </div>
                  <Err msg={err(`event.treatments.${i}.regularPrice`) ?? err(`event.treatments.${i}.eventPrice`)} />
                  <div className="rounded-xl border border-line-soft">
                    <button
                      type="button"
                      aria-expanded={Boolean(careOpen[i])}
                      onClick={() => setCareOpen((o) => ({ ...o, [i]: !o[i] }))}
                      className="flex h-11 w-full items-center justify-between px-3.5 text-[15px] font-semibold text-ink"
                    >
                      관리 정보 <span className="text-sm font-normal text-muted">{careOpen[i] ? "접기" : RICH_HINT}</span>
                    </button>
                    {careOpen[i] && (
                      <div className="space-y-3 border-t border-line-soft px-3.5 pb-3.5 pt-3">
                        <label className="block space-y-1">
                          <span className="text-sm text-muted">소요 시간</span>
                          <span className="relative block w-32">
                            <Input
                              id={fieldId(`event.treatments.${i}.duration`)}
                              value={t.duration ?? ""}
                              inputMode="numeric"
                              placeholder="60"
                              invalid={!!err(`event.treatments.${i}.duration`)}
                              className="pr-9 text-right tabular-nums"
                              onChange={(e) => editTreatment(i, { duration: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                            />
                            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[15px] text-muted">분</span>
                          </span>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-sm text-muted">관리 순서·특징 (한 줄에 하나, 4줄까지)</span>
                          <Textarea
                            id={fieldId(`event.treatments.${i}.steps`)}
                            rows={4}
                            value={t.steps ?? ""}
                            placeholder={"등 전체 스트레칭\n아로마 오일 관리\n온열 마무리"}
                            invalid={!!err(`event.treatments.${i}.steps`)}
                            onChange={(e) => editTreatment(i, { steps: e.target.value })}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-sm text-muted">추천 대상</span>
                          <Input
                            id={fieldId(`event.treatments.${i}.recommend`)}
                            value={t.recommend ?? ""}
                            maxLength={LIMITS.recommend + 5}
                            placeholder="오래 앉아서 일하시는 분"
                            invalid={!!err(`event.treatments.${i}.recommend`)}
                            onChange={(e) => editTreatment(i, { recommend: e.target.value })}
                          />
                        </label>
                        <Err msg={err(`event.treatments.${i}.duration`) ?? err(`event.treatments.${i}.steps`) ?? err(`event.treatments.${i}.recommend`)} />
                      </div>
                    )}
                  </div>
                </fieldset>
              ))}
              {event.treatments.length < LIMITS.treatments && (
                <Button variant="secondary" size="md" block onClick={() => editEvent({ treatments: [...event.treatments, emptyTreatment()] })}>
                  시술 추가
                </Button>
              )}
            </div>

            <Field k="event.target" label="대상·조건" required error={err("event.target")}>
              <Input id={fieldId("event.target")} value={event.target} maxLength={LIMITS.target + 5} placeholder="첫 방문 고객, 1인 1회" invalid={!!err("event.target")} onChange={(e) => editEvent({ target: e.target.value })} />
            </Field>

            <div className="space-y-1.5">
              <p className="text-[15px] font-semibold text-ink">기간</p>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-sm text-muted">시작일</span>
                  <Input id={fieldId("event.startDate")} type="date" value={event.startDate} invalid={!!err("event.startDate")} onChange={(e) => editEvent({ startDate: e.target.value })} />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm text-muted">
                    종료일<span className="ml-1 text-brand-600">(필수)</span>
                  </span>
                  <Input id={fieldId("event.endDate")} type="date" value={event.endDate} min={event.startDate || undefined} invalid={!!err("event.endDate")} onChange={(e) => editEvent({ endDate: e.target.value })} />
                </label>
              </div>
              <Err msg={err("event.startDate") ?? err("event.endDate")} />
            </div>

            <div className="space-y-1.5">
              <p id="booking-label" className="text-[15px] font-semibold text-ink">
                예약 방법<span className="ml-1 text-sm font-normal text-brand-600">(필수)</span>
              </p>
              <div role="radiogroup" aria-labelledby="booking-label" className="grid grid-cols-3 gap-2">
                {BOOKING_METHODS.map((m, i) => {
                  const on = event.booking === m;
                  return (
                    <button
                      key={m}
                      id={i === 0 ? fieldId("event.booking") : undefined}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => editEvent({ booking: m })}
                      className={cn(
                        "h-11 rounded-xl border text-[15px] transition-colors",
                        on ? "border-ink bg-white font-semibold text-ink" : "border-line bg-white text-body hover:bg-subtle",
                        err("event.booking") && !on && "border-red-400",
                      )}
                    >
                      {BOOKING_SHORT[m]}
                    </button>
                  );
                })}
              </div>
              <Err msg={err("event.booking")} />
            </div>

            <Field k="event.ownerNote" label="원장님 한마디" error={err("event.ownerNote")}>
              <Textarea
                id={fieldId("event.ownerNote")}
                rows={2}
                value={event.ownerNote ?? ""}
                maxLength={LIMITS.ownerNote + 5}
                placeholder="요즘 건조하다고 상담 오시는 분이 많아요"
                invalid={!!err("event.ownerNote")}
                onChange={(e) => editEvent({ ownerNote: e.target.value })}
              />
              {!err("event.ownerNote") && <p className="text-sm text-muted">{RICH_HINT}</p>}
            </Field>

            <div className="rounded-card border border-line-soft">
              <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)} className="flex h-12 w-full items-center justify-between px-4 text-[15px] font-semibold text-ink">
                소개·주의사항 <span className="text-sm font-normal text-muted">{moreOpen ? "접기" : "선택"}</span>
              </button>
              {moreOpen && (
                <div className="space-y-4 border-t border-line-soft px-4 pb-4 pt-3">
                  <Field k="event.intro" label="한 줄 소개" error={err("event.intro")}>
                    <Input id={fieldId("event.intro")} value={event.intro} maxLength={LIMITS.intro + 5} placeholder="1인 원장이 끝까지 직접 관리해요" invalid={!!err("event.intro")} onChange={(e) => editEvent({ intro: e.target.value })} />
                  </Field>
                  <Field k="event.notice" label="주의사항" error={err("event.notice")}>
                    <Input id={fieldId("event.notice")} value={event.notice} maxLength={LIMITS.notice + 5} placeholder="다른 할인과 중복 불가" invalid={!!err("event.notice")} onChange={(e) => editEvent({ notice: e.target.value })} />
                  </Field>
                </div>
              )}
            </div>
          </div>
        </Section>

        {saved && <SavedFacts facts={saved.facts} />}

        {plan && isSaved && (
          <section className="mt-8" aria-label="세트">
            <h2 className="mb-3 text-base font-bold text-ink">세트</h2>
            <PlanView plan={plan} image={saved ? { facts: saved.facts, seed: saved.eventId, admin } : undefined} />
          </section>
        )}

        <div className="sticky bottom-[var(--tabbar,0px)] z-10 -mx-4 mt-8 border-t border-line bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6">
          {failMsg && (
            <p role="alert" className="mb-2 text-sm text-red-600">
              {failMsg}
            </p>
          )}
          {planFail.length > 0 && (
            <ul className="mb-2 max-h-32 space-y-0.5 overflow-y-auto text-xs text-muted">
              {planFail.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          )}
          {!isSaved ? (
            <Button type="submit" size="lg" block loading={saving}>
              저장
            </Button>
          ) : (
            <Button type="submit" size="lg" block loading={planning} variant={plan ? "secondary" : "primary"}>
              {planning ? "PROMO가 제작 중…" : plan ? "다시 만들기" : "세트 만들기"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-base font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Field({ k, label, required, error, children }: { k: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <FormField label={label} htmlFor={fieldId(k)} required={required} error={error}>
      {children}
    </FormField>
  );
}

function Err({ msg }: { msg?: string }) {
  return msg ? (
    <p role="alert" className="text-sm text-red-600">
      {msg}
    </p>
  ) : null;
}

function Price({ id, label, required, value, placeholder, invalid, onChange }: { id: string; label: string; required?: boolean; value: string; placeholder: string; invalid: boolean; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-muted">
        {label}
        {required && <span className="ml-1 text-brand-600">(필수)</span>}
      </span>
      <span className="relative block">
        <Input id={id} value={value} inputMode="numeric" placeholder={placeholder} invalid={invalid} className="pr-9 text-right tabular-nums" onChange={(e) => onChange(priceInputValue(e.target.value))} />
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[15px] text-muted">원</span>
      </span>
    </label>
  );
}

/** 저장된 행사에서 결과 문구에 그대로 들어갈 값 */
function SavedFacts({ facts }: { facts: EventFacts }) {
  const rows: [string, string][] = [
    ...facts.treatments.map((t): [string, string] => [t.name, [t.eventPrice, t.regularPrice && `정가 ${t.regularPrice}`, t.discount].filter(Boolean).join(" · ")]),
    ["기간", facts.period],
    ["대상·조건", facts.target],
    ["예약", facts.booking],
    ["전화", facts.phone],
    ...(facts.notice ? ([["주의사항", facts.notice]] as [string, string][]) : []),
  ];
  return (
    <section className="mt-8 rounded-card border border-line-soft bg-subtle p-4" aria-label="저장된 내용">
      <h2 className="text-base font-bold text-ink">저장된 내용</h2>
      <dl className="mt-3 space-y-2 text-[15px]">
        {rows.map(([k, v], i) => (
          <div key={i} className="flex gap-3">
            <dt className="w-24 shrink-0 text-muted">{k}</dt>
            <dd className="min-w-0 text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
