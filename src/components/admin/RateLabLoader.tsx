"use client";

import dynamic from "next/dynamic";

/** 디자인 평가는 캔버스·3D(브라우저 전용)를 쓰므로 화면에서만 불러온다 */
export const RateLabLoader = dynamic(() => import("./RateLab").then((m) => m.RateLab), {
  ssr: false,
});
