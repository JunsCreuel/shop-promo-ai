"use client";

import { useEffect } from "react";
import type { ClientStep } from "@/lib/admin/funnelSteps";
import { pingFunnel } from "./ping";

/** 화면이 열릴 때 퍼널 단계를 한 번 알린다 (아무것도 그리지 않음) */
export function FunnelPing({ step }: { step: ClientStep }) {
  useEffect(() => {
    pingFunnel(step);
  }, [step]);
  return null;
}
