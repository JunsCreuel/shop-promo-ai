"use client";

import { useState } from "react";
import type { AiData, ReferencePattern } from "@/lib/auto/references";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

/**
 * 관리자 화면 /admin/content: 목록(첫 화면 질문 문장·예시 문장)과 AI 데이터(광고 멘트·원칙·기법·묶음·패턴)를 고친다.
 * 저장하면 서버(siteContent/main)에 들어가 다음 화면·AI 요청부터 바로 쓰인다.
 * 여러 줄 칸은 한 줄에 하나씩.
 */

type Lists = { heroLines: string[]; examples: string[] };

const toLines = (s: string) =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
const fromLines = (a: string[]) => a.join("\n");
/** 광고 멘트: "멘트 | 업종" 한 줄에 하나 */
const copiesToText = (c: AiData["copies"]) =>
  c.map((x) => (x.tag ? `${x.text} | ${x.tag}` : x.text)).join("\n");
const textToCopies = (s: string): AiData["copies"] =>
  toLines(s).map((l) => {
    const [text, ...rest] = l.split("|");
    return { text: text.trim().slice(0, 80), tag: rest.join("|").trim().slice(0, 30) };
  });

async function put(body: unknown): Promise<string> {
  try {
    const res = await fetch("/api/admin/site-data", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    return res.ok ? "저장됨" : (data?.message ?? "저장하지 못했어요.");
  } catch {
    return "인터넷 연결을 확인해 주세요.";
  }
}

export function ContentEditor({
  lists,
  defaults,
  ai: initialAi,
  aiDefault,
}: {
  lists: Lists;
  defaults: Lists;
  ai: AiData;
  aiDefault: AiData;
}) {
  const [hero, setHero] = useState(fromLines(lists.heroLines));
  const [examples, setExamples] = useState(fromLines(lists.examples));
  const [listMsg, setListMsg] = useState("");
  const [ai, setAi] = useState<AiData>(initialAi);
  const [copies, setCopies] = useState(copiesToText(initialAi.copies));
  const [aiMsg, setAiMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveLists(reset = false) {
    setBusy(true);
    const msg = await put({
      lists: reset ? null : { heroLines: toLines(hero), examples: toLines(examples) },
    });
    if (reset && msg === "저장됨") {
      setHero(fromLines(defaults.heroLines));
      setExamples(fromLines(defaults.examples));
    }
    setListMsg(msg);
    setBusy(false);
  }

  async function saveAi(reset = false) {
    setBusy(true);
    const next = { ...ai, copies: textToCopies(copies) };
    const msg = await put({ ai: reset ? null : next });
    if (reset && msg === "저장됨") {
      setAi(aiDefault);
      setCopies(copiesToText(aiDefault.copies));
    }
    setAiMsg(msg);
    setBusy(false);
  }

  const setGroup = (i: number, patch: Partial<AiData["groups"][number]>) =>
    setAi((a) => ({ ...a, groups: a.groups.map((g, j) => (j === i ? { ...g, ...patch } : g)) }));
  const setPattern = (i: number, patch: Partial<ReferencePattern>) =>
    setAi((a) => ({
      ...a,
      patterns: a.patterns.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    }));
  const addPattern = () =>
    setAi((a) => ({
      ...a,
      patterns: [
        ...a.patterns,
        {
          id: `p-${Date.now().toString(36)}`,
          group: a.groups[0]?.id ?? "calm",
          name: "새 패턴",
          fits: "",
          flow: "",
          color: "",
          type: "",
          devices: "",
        },
      ],
    }));
  const removePattern = (i: number) =>
    setAi((a) => ({ ...a, patterns: a.patterns.filter((_, j) => j !== i) }));

  return (
    <div className="space-y-6">
      <Card title="첫 화면 목록">
        <div className="space-y-4">
          <Field label="질문 문장 (타이핑 제목)">
            <Textarea rows={5} value={hero} onChange={(e) => setHero(e.target.value)} />
          </Field>
          <Field label="예시 문장">
            <Textarea rows={7} value={examples} onChange={(e) => setExamples(e.target.value)} />
          </Field>
          <SaveRow
            msg={listMsg}
            busy={busy}
            onSave={() => void saveLists()}
            onReset={() => void saveLists(true)}
          />
        </div>
      </Card>

      <Card title="AI 데이터">
        <div className="space-y-4">
          <Field label="광고 멘트 (멘트 | 업종, 숫자가 있는 줄만 씀)">
            <Textarea
              rows={8}
              value={copies}
              onChange={(e) => setCopies(e.target.value)}
              placeholder="오늘 단 30그릇, 다 팔리면 끝 | 음식점"
            />
          </Field>
          <Field label="공통 원칙">
            <Textarea
              rows={7}
              value={fromLines(ai.principles)}
              onChange={(e) => setAi((a) => ({ ...a, principles: toLines(e.target.value) }))}
            />
          </Field>
          <Field label="2026 트렌드">
            <Textarea
              rows={9}
              value={fromLines(ai.trends)}
              onChange={(e) => setAi((a) => ({ ...a, trends: toLines(e.target.value) }))}
            />
          </Field>
          <Field label="연출 기법">
            <Textarea
              rows={3}
              value={fromLines(ai.techniques)}
              onChange={(e) => setAi((a) => ({ ...a, techniques: toLines(e.target.value) }))}
            />
          </Field>
        </div>
      </Card>

      {ai.groups.map((g, gi) => (
        <Card key={g.id} title={`[${g.industry}] ${g.name}`}>
          <div className="space-y-4">
            <Field label="이름">
              <Input value={g.name} onChange={(e) => setGroup(gi, { name: e.target.value })} />
            </Field>
            <Field label="고를 때">
              <Textarea
                rows={2}
                value={g.when}
                onChange={(e) => setGroup(gi, { when: e.target.value })}
              />
            </Field>
            <Field label="원칙">
              <Textarea
                rows={6}
                value={fromLines(g.principles)}
                onChange={(e) => setGroup(gi, { principles: toLines(e.target.value) })}
              />
            </Field>
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink">패턴</p>
              {ai.patterns.map((p, pi) =>
                p.group !== g.id ? null : (
                  <div key={p.id} className="space-y-2 rounded-xl border border-line p-4">
                    <div className="flex items-center gap-2">
                      <Input
                        value={p.name}
                        onChange={(e) => setPattern(pi, { name: e.target.value })}
                        aria-label="패턴 이름"
                      />
                      <select
                        value={p.group}
                        onChange={(e) =>
                          setPattern(pi, { group: e.target.value as ReferencePattern["group"] })
                        }
                        aria-label="묶음"
                        className="h-11 rounded-xl border border-line bg-surface px-3 text-sm"
                      >
                        {ai.groups.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <Button variant="secondary" size="sm" onClick={() => removePattern(pi)}>
                        삭제
                      </Button>
                    </div>
                    {(["fits", "flow", "color", "type", "devices"] as const).map((k) => (
                      <Field key={k} label={PATTERN_LABEL[k]}>
                        <Textarea
                          rows={k === "flow" ? 3 : 2}
                          value={p[k]}
                          onChange={(e) => setPattern(pi, { [k]: e.target.value })}
                        />
                      </Field>
                    ))}
                  </div>
                ),
              )}
            </div>
          </div>
        </Card>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={addPattern}>
          패턴 추가
        </Button>
        <SaveRow
          msg={aiMsg}
          busy={busy}
          onSave={() => void saveAi()}
          onReset={() => void saveAi(true)}
        />
      </div>
    </div>
  );
}

const PATTERN_LABEL = {
  fits: "어울리는 상황",
  flow: "정보 흐름",
  color: "색",
  type: "글자",
  devices: "장치",
} as const;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

function SaveRow({
  msg,
  busy,
  onSave,
  onReset,
}: {
  msg: string;
  busy: boolean;
  onSave: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={onSave} loading={busy}>
        저장
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          if (window.confirm("코드 기본값으로 되돌릴까요?")) onReset();
        }}
        disabled={busy}
      >
        기본값으로
      </Button>
      {msg && (
        <span className="text-sm text-muted" role="status">
          {msg}
        </span>
      )}
    </div>
  );
}
