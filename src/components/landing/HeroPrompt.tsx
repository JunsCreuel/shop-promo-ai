"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PromptBox } from "@/components/auto-banner/PromptBox";
import { OptionsPanel } from "@/components/auto-banner/OptionsPanel";
import { DEFAULT_OPTIONS, type AutoOptions } from "@/components/auto-banner/options";
import { setPrompt } from "@/components/auto-banner/promptStore";
import { TypingHeadline } from "./TypingHeadline";

/** 첫 화면: Suno 처럼 타이핑 제목 + 입력창 하나. 만들기를 누르면 자동 제작 화면으로 넘어간다 */
export function HeroPrompt() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [opt, setOpt] = useState<AutoOptions>(DEFAULT_OPTIONS);
  const [open, setOpen] = useState(false);
  const touched = useRef(new Set<keyof AutoOptions>());

  function submit() {
    setPrompt({ text, photos, opt, touched: [...touched.current], go: Boolean(text.trim() || photos.length) });
    router.push("/create");
  }

  return (
    <div className="mx-auto max-w-[800px] text-center">
      <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-700">에스테틱·피부관리샵 전용 홍보 서비스</span>
      <div className="mt-6 flex min-h-[2.8em] items-center justify-center text-2xl md:text-3xl">
        <TypingHeadline />
      </div>
      <p className="mx-auto mt-4 max-w-[560px] text-base text-muted md:text-lg">
        가게 주소를 붙여 넣거나 한 줄로 적어 주세요. X배너·현수막·포스터 중 원하는 크기로 AI가 디자인해 드려요.
      </p>
      <div className="mt-8 space-y-4">
        <PromptBox text={text} onText={setText} photos={photos} onPhotos={setPhotos} optionsOpen={open} onToggleOptions={() => setOpen((v) => !v)} onSubmit={submit} />
        {open && (
          <OptionsPanel
            opt={opt}
            onChange={(patch) => {
              for (const k of Object.keys(patch) as (keyof AutoOptions)[]) touched.current.add(k);
              setOpt((o) => ({ ...o, ...patch }));
            }}
          />
        )}
      </div>
    </div>
  );
}
