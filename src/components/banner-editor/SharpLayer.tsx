"use client";

import Konva from "konva";
import { useEffect, useRef, type ComponentProps } from "react";
import { Layer } from "react-konva";

// 화면 배율이 1~1.5 인 PC 모니터에서도 캔버스를 2배 이상으로 그린다 (작은 글씨·사진이 흐려 보이지 않게).
// 폰처럼 원래 배율이 높은 화면은 그 배율을 쓰되 3배까지만 (메모리).
if (typeof window !== "undefined")
  Konva.pixelRatio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));

/** 큰 사진을 작게 줄여 그릴 때 고품질 축소를 쓰는 레이어 (기본값은 뭉개지고 계단이 생김) */
export function SharpLayer(props: ComponentProps<typeof Layer>) {
  const ref = useRef<Konva.Layer>(null);
  useEffect(() => {
    const layer = ref.current;
    if (!layer) return;
    // 캔버스 크기가 바뀌면 설정이 초기화되므로 그릴 때마다 다시 건다
    const high = () => {
      layer.getContext()._context.imageSmoothingQuality = "high";
    };
    layer.on("beforeDraw.sharp", high);
    layer.batchDraw();
    return () => {
      layer.off("beforeDraw.sharp");
    };
  }, []);
  return <Layer ref={ref} {...props} />;
}
