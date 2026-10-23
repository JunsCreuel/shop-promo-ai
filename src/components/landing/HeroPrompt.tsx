"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PromptBox } from "@/components/auto-banner/PromptBox";
import { OptionsPanel } from "@/components/auto-banner/OptionsPanel";
import { DEFAULT_OPTIONS, type AutoOptions } from "@/components/auto-banner/options";
import { setPrompt } from "@/components/auto-banner/promptStore";
import { TypingHeadline } from "./TypingHeadline";
import { Editable } from "@/components/content/SiteText";

/** 첫 화면: Suno 처럼 타이핑 제목 + 입력창 하나. 만들기를 누르면 자동 제작 화면으로 넘어간다 */
export function HeroPrompt() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [opt, setOpt] = useState<AutoOptions>(DEFAULT_OPTIONS);
  const [open, setOpen] = useState(false);
  const touched = useRef(new Set<keyof AutoOptions>());

  function submit() {
    // 카드뉴스를 골랐으면 카드뉴스 화면에서 바로 만든다
    if (opt.sizes[0] === "cards") return router.push(`/create/cards?go=1&q=${encodeURIComponent(text.trim().slice(0, 1600))}`);
    setPrompt({ text, photos, opt, touched: [...touched.current], go: Boolean(text.trim() || photos.length) });
    router.push("/create");
  }

  return (
    <div className="mx-auto max-w-[920px] text-center">
      <TypingHeadline />
      <p className="mt-3 text-base text-white/55 md:text-lg">
        <Editable k="hero.sub" def="문장 한 줄로 배너·포스터·현수막·카드뉴스까지" />
      </p>
      <div className="mt-10 space-y-4">
        <PromptBox
          tone="dark"
          text={text}
          onText={setText}
          photos={photos}
          onPhotos={setPhotos}
          optionsOpen={open}
          onToggleOptions={() => setOpen((v) => !v)}
          onSubmit={submit}
          size={opt.sizes[0]}
          onSize={(id) => {
            touched.current.add("sizes");
            setOpt((o) => ({ ...o, sizes: [id], preset: o.preset === "shop" && id !== "xbanner" ? "auto" : o.preset }));
          }}
        />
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
