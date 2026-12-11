"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * 관리자 바로 수정 (첫 화면).
 * - SiteTextProvider: 서버가 읽은 고친 글(texts)·목록(lists)과 관리자인지(admin)를 아래로 내려 준다.
 * - Editable: 평소엔 글자. 관리자가 "수정"을 켜면 그 자리에서 고치고, 칸을 벗어나면 바로 서버에 저장한다.
 *   비우고 벗어나면 기본 글로 되돌린다.
 * - useSiteList: 질문 문장·예시 문장처럼 목록인 것 (관리자 화면 /admin/content 에서 고친다)
 */

type Lists = { heroLines?: string[]; examples?: string[] };
type Ctx = {
  texts: Record<string, string>;
  lists: Lists;
  admin: boolean;
  editing: boolean;
  setEditing: (v: boolean) => void;
  save: (key: string, value: string) => Promise<void>;
  status: string;
};
const SiteTextContext = createContext<Ctx | null>(null);

export function SiteTextProvider({
  texts: initial,
  lists,
  admin,
  children,
}: {
  texts: Record<string, string>;
  lists: Lists;
  admin: boolean;
  children: ReactNode;
}) {
  const [texts, setTexts] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState("");
  // 서버가 내려 준 admin 만 믿지 않고, 지금 쿠키로 관리자인지 서버에 한 번 더 묻는다
  // (로그아웃 뒤 뒤로 가기·브라우저 캐시로 예전 화면이 보여도 수정 버튼이 뜨지 않게)
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    if (!admin) return;
    let alive = true;
    const check = () =>
      fetch("/api/admin/content", { cache: "no-store" })
        .then((r) => alive && setVerified(r.ok))
        .catch(() => alive && setVerified(false));
    void check();
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setVerified(false);
        setEditing(false);
        void check();
      }
    };
    window.addEventListener("pageshow", onShow);
    return () => {
      alive = false;
      window.removeEventListener("pageshow", onShow);
    };
  }, [admin]);
  const isAdmin = admin && verified;

  async function save(key: string, value: string) {
    setStatus("저장 중…");
    try {
      const res = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, value }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) throw new Error(data?.message ?? "저장하지 못했어요.");
      setTexts((t) => {
        const next = { ...t };
        if (value.trim()) next[key] = value;
        else delete next[key];
        return next;
      });
      setStatus("저장됨");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "저장하지 못했어요.");
    }
  }

  return (
    <SiteTextContext.Provider
      value={{
        texts,
        lists,
        admin: isAdmin,
        editing: isAdmin && editing,
        setEditing,
        save,
        status,
      }}
    >
      {children}
      {isAdmin && <EditToggle />}
    </SiteTextContext.Provider>
  );
}

function EditToggle() {
  const c = useContext(SiteTextContext)!;
  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full bg-ink px-2 py-2 pl-4 text-sm text-white shadow-float">
      {c.editing && <span className="text-white/70">{c.status || "수정 중"}</span>}
      <a
        href="/admin/content"
        className="text-white/70 underline-offset-4 hover:text-white hover:underline"
      >
        목록·AI 데이터
      </a>
      <button
        type="button"
        onClick={() => c.setEditing(!c.editing)}
        aria-pressed={c.editing}
        className={`press inline-flex h-9 items-center rounded-full px-4 font-semibold ${c.editing ? "bg-brand-500 text-white" : "bg-white text-ink"}`}
      >
        {c.editing ? "수정 끝" : "수정"}
      </button>
    </div>
  );
}

/** 고칠 수 있는 글자. k = 저장 이름, def = 코드에 있는 기본 글 (줄바꿈은 \n) */
export function Editable({ k, def }: { k: string; def: string }) {
  const c = useContext(SiteTextContext);
  const value = c?.texts[k] ?? def;
  if (!c?.admin || !c.editing) return <span className="whitespace-pre-line">{value}</span>;
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={`${k} 고치기`}
      className="whitespace-pre-line rounded-[4px] outline-2 outline-offset-2 outline-dashed outline-brand-500/70 focus:outline-solid"
      // 링크·접는 목록 안에서도 눌러서 고칠 수 있게 (이동·접힘 막기)
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onKeyUp={(e) => {
        if (e.key === " ") e.preventDefault();
      }}
      onBlur={(e) => {
        const next = e.currentTarget.innerText.replace(/\n{3,}/g, "\n\n").trim();
        if (next !== value) void c.save(k, next === def ? "" : next);
        if (!next) e.currentTarget.innerText = def;
      }}
    >
      {value}
    </span>
  );
}

/** 고칠 수 있는 글자의 지금 값과 고치는 중인지 (움직이는 글자가 고치는 동안에는 멈추게) */
export function useSiteText(k: string, def: string): { value: string; editing: boolean } {
  const c = useContext(SiteTextContext);
  return { value: c?.texts[k] || def, editing: Boolean(c?.admin && c.editing) };
}

/** 목록 (없으면 기본값). 공급자 밖(다른 화면)에서는 기본값 */
export function useSiteList(key: keyof Lists, def: string[]): string[] {
  const c = useContext(SiteTextContext);
  const v = c?.lists[key];
  return v && v.length ? v : def;
}
