import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { BannerTemplate } from "@/components/banner/templates";
import { keepCoveredChars, readFontCoverage, type FontCoverage } from "./fontCoverage";
import type { BannerModel } from "./model";

/**
 * 배너 PNG 만들기 (서버 전용, next/og ImageResponse).
 *
 * 글꼴: pretendard 패키지의 OTF 두 개(Regular 400, Bold 700). docs/ARCHITECTURE.md "배너 글꼴".
 * next.config.ts 의 outputFileTracingIncludes 가 이 두 파일을 배포물에 넣어 준다.
 * 글꼴은 서버가 켜진 뒤 처음 한 번만 읽고 계속 쓴다.
 */

const FONT_DIR = path.join(process.cwd(), "node_modules/pretendard/dist/public/static");

interface LoadedFonts {
  regular: ArrayBuffer;
  bold: ArrayBuffer;
  /** 글꼴에 들어 있는 글자 (없는 글자는 그리기 전에 뺀다) */
  coverage: FontCoverage;
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

let fontsPromise: Promise<LoadedFonts> | null = null;

/** 글꼴을 한 번만 읽는다 (실패하면 다음 요청에서 다시 시도) */
function loadFonts(): Promise<LoadedFonts> {
  fontsPromise ??= Promise.all([
    readFile(path.join(FONT_DIR, "Pretendard-Regular.otf")),
    readFile(path.join(FONT_DIR, "Pretendard-Bold.otf")),
  ])
    .then(([regular, bold]) => ({
      regular: toArrayBuffer(regular),
      bold: toArrayBuffer(bold),
      coverage: readFontCoverage(bold),
    }))
    .catch((err) => {
      fontsPromise = null;
      throw err;
    });
  return fontsPromise;
}

/** 모델 안의 모든 글에서 글꼴에 없는 글자(이모지 등)를 뺀다 */
function onlyCoveredText<T>(value: T, coverage: FontCoverage): T {
  if (typeof value === "string") return keepCoveredChars(value, coverage) as T;
  if (Array.isArray(value)) return value.map((item) => onlyCoveredText(item, coverage)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, onlyCoveredText(item, coverage)])) as T;
  }
  return value;
}

/**
 * 배너 한 장을 PNG 로 그린다. 끝까지 그린 뒤 돌려주므로, 그리다 실패하면 여기서 오류가 난다.
 * @param photoSrc 배경 사진 data: 주소 (없으면 null)
 */
export async function renderBannerPng(model: BannerModel, photoSrc: string | null): Promise<ArrayBuffer> {
  const fonts = await loadFonts();
  const safeModel = onlyCoveredText(model, fonts.coverage);
  const image = new ImageResponse(<BannerTemplate model={safeModel} photoSrc={photoSrc} />, {
    width: model.width,
    height: model.height,
    fonts: [
      { name: "Pretendard", data: fonts.regular, weight: 400, style: "normal" },
      { name: "Pretendard", data: fonts.bold, weight: 700, style: "normal" },
    ],
  });
  return image.arrayBuffer();
}
