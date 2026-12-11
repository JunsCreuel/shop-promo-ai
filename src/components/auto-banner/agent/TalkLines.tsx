import type { TalkLine } from "./agentTalk";

/** 손님 말풍선 (만들기 대화 · 결과 대화가 같은 모양) */
export function OwnerLine({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-line break-keep rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-base text-ink">
        {text}
      </p>
    </div>
  );
}

/** 만들기에서 주고받은 말 — 만들기를 누른 뒤에도 그 아래로 작업 · 시안 · 수정이 이어진다 (한 줄이면 끝까지, 2026-12-04 대표) */
export function TalkLines({ lines }: { lines: readonly TalkLine[] }) {
  if (!lines.length) return null;
  return (
    <ol className="space-y-3" aria-label="만들기 대화">
      {lines.map((l, i) => (
        <li key={i}>
          {l.who === "owner" ? (
            <OwnerLine text={l.text} />
          ) : (
            <p className="max-w-[90%] whitespace-pre-line break-keep text-sm text-muted">
              {l.text}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
