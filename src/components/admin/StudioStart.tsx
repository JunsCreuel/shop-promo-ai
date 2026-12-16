"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { passOn, type Arrow } from "@/components/auto-banner/agent/arrows";

const TO: Readonly<Record<Arrow, string>> = { promo: "/create", cards: "/create/cards", blog: "/create/blog" };
declare global {
  interface Window {
    /** 프로그램(desktop/main.cjs handOver)이 부른다 */
    promoStart?: (ask: { to: Arrow; text: string }) => void;
  }
}

/** 홍보 건의 첫 부탁을 받아 그 만들기 대화로 이어 간다. 글은 창 안에서만 건네고 주소에 적지 않는다 */
export function StudioStart() {
  const router = useRouter();
  useEffect(() => {
    window.promoStart = ({ to, text }) => {
      if (!(to in TO)) return;
      passOn(to, text);
      router.replace(TO[to]);
    };
    return () => void delete window.promoStart;
  }, [router]);
  return null;
}
