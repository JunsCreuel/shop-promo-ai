"use client";

import dynamic from "next/dynamic";

/** 3D 마무리 렌더 시험은 캔버스(브라우저 전용)를 쓰므로 화면에서만 불러온다 */
export const FinishLabLoader = dynamic(() => import("./FinishLab").then((m) => m.FinishLab), { ssr: false });
