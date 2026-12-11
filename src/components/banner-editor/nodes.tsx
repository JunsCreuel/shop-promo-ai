"use client";

import { useEffect, useState } from "react";
import { Ellipse, Group, Image as KImage, Path, Rect, Text } from "react-konva";
import type Konva from "konva";
import { SHAPES, type Fill, type ImageLayer, type Layer, type TextLayer } from "./templates";
import { fontFamilyOf, loadFontFor } from "./fonts";

/** 단색/그라데이션을 Konva 속성으로 바꾼다 */
export function fillProps(fill: Fill, w: number, h: number) {
  if (typeof fill === "string") return { fill };
  const end =
    fill.dir === "vertical"
      ? { x: 0, y: h }
      : fill.dir === "horizontal"
        ? { x: w, y: 0 }
        : { x: w, y: h };
  return {
    fillLinearGradientStartPoint: { x: 0, y: 0 },
    fillLinearGradientEndPoint: end,
    fillLinearGradientColorStops: [0, fill.from, 1, fill.to],
  };
}

function useLoadedImage(src: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) return;
    const i = new window.Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);
  return src ? img : null;
}

/** 사진을 틀에 꽉 차게(잘라서) 넣기 위한 잘라낼 영역 */
/** 사진을 틀에 꽉 차게(잘라서) 넣기 위한 잘라낼 영역. zoom 으로 확대, focus 로 보여 줄 위치를 정한다 */
function coverCrop(img: HTMLImageElement, w: number, h: number, zoom = 1, fx = 0.5, fy = 0.5) {
  const r = w / h;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  // 꽉 차는 가장 큰 영역
  let cw = iw / ih > r ? ih * r : iw;
  let ch = iw / ih > r ? ih : iw / r;
  cw /= zoom;
  ch /= zoom;
  return { x: (iw - cw) * fx, y: (ih - ch) * fy, width: cw, height: ch };
}

function Photo({ layer, fontFamily }: { layer: ImageLayer; fontFamily: string }) {
  const img = useLoadedImage(layer.src);
  const { width: w, height: h, cornerRadius } = layer;
  return (
    <>
      {img ? (
        <KImage
          image={img}
          width={w}
          height={h}
          crop={coverCrop(img, w, h, layer.zoom, layer.focusX, layer.focusY)}
          cornerRadius={cornerRadius}
        />
      ) : (
        <>
          <Rect
            width={w}
            height={h}
            cornerRadius={cornerRadius}
            {...fillProps({ from: "#e9e3db", to: "#d8cfc4", dir: "diagonal" }, w, h)}
          />
          <Text
            text={"＋\n사진 넣기"}
            width={w}
            height={h}
            align="center"
            verticalAlign="middle"
            fontFamily={fontFamily}
            fontSize={Math.max(18, Math.min(w, h) * 0.07)}
            fill="#8b7d6e"
            lineHeight={1.4}
          />
        </>
      )}
      {layer.stroke && (
        <Rect
          width={w}
          height={h}
          cornerRadius={cornerRadius}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth}
          listening={false}
        />
      )}
    </>
  );
}

type Props = {
  layer: Layer;
  fontFamily: string;
  /** 편집 화면이 아니면(미리보기) 손대지 못하게 */
  interactive?: boolean;
  onSelect?: () => void;
  onChange?: (patch: Partial<Layer>) => void;
};

/** 레이어 하나를 그린다. 끌기·크기 바꾸기·회전 결과를 레이어 값으로 돌려준다. */
export function LayerNode({ layer: l, fontFamily, interactive = true, onSelect, onChange }: Props) {
  const common = {
    id: l.id,
    rotation: l.rotation ?? 0,
    opacity: l.opacity ?? 1,
    listening: interactive,
    draggable: interactive && !l.locked,
    ...(l.shadow
      ? {
          shadowColor: l.shadow.color,
          shadowBlur: l.shadow.blur,
          shadowOffsetX: l.shadow.x ?? 0,
          shadowOffsetY: l.shadow.y ?? 0,
        }
      : {}),
    onMouseDown: onSelect,
    onTap: onSelect,
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
      const n = e.target;
      if (l.kind === "ellipse")
        onChange?.({ x: Math.round(n.x() - l.width / 2), y: Math.round(n.y() - l.height / 2) });
      else onChange?.({ x: Math.round(n.x()), y: Math.round(n.y()) });
    },
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
      const n = e.target;
      const rotation = Math.round(n.rotation());
      if (l.kind === "path") {
        // 무늬는 크기를 scale 로 표현한다 (100×100 기준)
        onChange?.({
          x: Math.round(n.x()),
          y: Math.round(n.y()),
          width: Math.round(n.scaleX() * 100),
          height: Math.round(n.scaleY() * 100),
          rotation,
        });
        return;
      }
      const sx = n.scaleX();
      const sy = n.scaleY();
      n.scaleX(1);
      n.scaleY(1);
      if (l.kind === "text") {
        onChange?.({
          x: Math.round(n.x()),
          y: Math.round(n.y()),
          width: Math.round(l.width * sx),
          fontSize: Math.round(l.fontSize * sy),
          rotation,
        });
      } else if (l.kind === "ellipse") {
        const w = Math.round(l.width * sx);
        const h = Math.round(l.height * sy);
        onChange?.({
          x: Math.round(n.x() - w / 2),
          y: Math.round(n.y() - h / 2),
          width: w,
          height: h,
          rotation,
        });
      } else {
        onChange?.({
          x: Math.round(n.x()),
          y: Math.round(n.y()),
          width: Math.round(l.width * sx),
          height: Math.round(l.height * sy),
          rotation,
        });
      }
    },
  };

  if (l.kind === "text") return <TextNode layer={l} fontFamily={fontFamily} common={common} />;
  if (l.kind === "rect") {
    return (
      <Rect
        {...common}
        x={l.x}
        y={l.y}
        width={l.width}
        height={l.height}
        cornerRadius={l.cornerRadius}
        stroke={l.stroke}
        strokeWidth={l.strokeWidth}
        dash={l.dash}
        {...fillProps(l.fill, l.width, l.height)}
      />
    );
  }
  if (l.kind === "ellipse") {
    // Konva 원은 가운데 기준이라 그라데이션 시작점도 옮긴다
    const fp = fillProps(l.fill, l.width, l.height);
    const hw = l.width / 2;
    const hh = l.height / 2;
    const shift =
      typeof l.fill === "string"
        ? {}
        : {
            fillLinearGradientStartPoint: { x: -hw, y: -hh },
            fillLinearGradientEndPoint:
              l.fill.dir === "vertical"
                ? { x: -hw, y: hh }
                : l.fill.dir === "horizontal"
                  ? { x: hw, y: -hh }
                  : { x: hw, y: hh },
          };
    return (
      <Ellipse
        {...common}
        x={l.x + l.width / 2}
        y={l.y + l.height / 2}
        radiusX={l.width / 2}
        radiusY={l.height / 2}
        stroke={l.stroke}
        strokeWidth={l.strokeWidth}
        {...fp}
        {...shift}
      />
    );
  }
  if (l.kind === "path") {
    return (
      <Path
        {...common}
        x={l.x}
        y={l.y}
        data={SHAPES[l.shape]}
        scaleX={l.width / 100}
        scaleY={l.height / 100}
        fill={l.fill}
      />
    );
  }
  if (l.kind !== "image") return null;
  return (
    <Group {...common} x={l.x} y={l.y}>
      <Photo layer={l} fontFamily={fontFamily} />
    </Group>
  );
}

/** 글자. 명조·둥근 글꼴은 글자 묶음을 받아 온 뒤 다시 재서 그린다 */
function TextNode({
  layer: l,
  fontFamily,
  common,
}: {
  layer: TextLayer;
  fontFamily: string;
  common: Record<string, unknown>;
}) {
  const [ver, setVer] = useState(0);
  useEffect(() => {
    let alive = true;
    if (l.font && l.font !== "sans")
      loadFontFor(l.font, l.fontWeight, l.text, l.italic).then(() => alive && setVer((v) => v + 1));
    return () => {
      alive = false;
    };
  }, [l.font, l.fontWeight, l.text, l.italic]);
  const weight =
    l.font === "round" ? "normal" : l.font === "latin" ? (l.italic ? "500" : "600") : l.fontWeight;
  // 그라데이션 글자: 글 상자(폭 × 줄 수 높이)를 기준으로 색을 바꾼다
  const g = l.gradient;
  const textH = (l.text || " ").split("\n").length * l.fontSize * (l.lineHeight ?? 1.2);
  const grad = g
    ? {
        fillPriority: "linear-gradient",
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint:
          g.dir === "horizontal" ? { x: l.width, y: 0 } : { x: 0, y: textH },
        fillLinearGradientColorStops: [0, g.from, 1, g.to],
      }
    : {};
  return (
    <Text
      key={ver}
      {...common}
      x={l.x}
      y={l.y}
      width={l.width}
      // 글을 다 지워도 한 줄 높이의 칸이 남아 다시 눌러 고칠 수 있게 (빈 글은 높이가 0 이라 안 눌린다)
      text={l.text || " "}
      fontSize={l.fontSize}
      fontFamily={fontFamilyOf(l.font, fontFamily)}
      fontStyle={`${l.italic ? "italic " : ""}${weight}`}
      fill={l.fill}
      fillEnabled={!l.hollow}
      stroke={l.stroke}
      strokeWidth={l.strokeWidth}
      // 테두리 글자: 테두리를 먼저 그리고 글자 색을 위에 (굵은 테두리가 글자를 먹지 않게)
      fillAfterStrokeEnabled={Boolean(l.stroke) && !l.hollow}
      {...grad}
      textDecoration={l.decoration ?? ""}
      align={l.align}
      lineHeight={l.lineHeight ?? 1.2}
      letterSpacing={l.letterSpacing ?? 0}
    />
  );
}
