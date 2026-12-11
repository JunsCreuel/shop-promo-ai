/**
 * 랜딩 템플릿 디자인 목록 (순수, 화면·서버 어디서든 import 가능).
 *
 * - 글 칸 목록은 slots.ts 의 LANDING_TEMPLATES 가 기준이고, 여기는 "디자인"(색·이름)만 둔다.
 * - 예전 기본형("basic")이나 비어 있는 templateId 는 "차분한 스파" 모양으로 그린다.
 * - 색은 CSS 변수(--tpl-*)로 템플릿에 넘긴다. 원장님 브랜드 색이 있으면 주 색·포인트 색만 바꾼다.
 */
import type { BrandColors } from "@/lib/types";
import { ensureContrast, isHexColor, mixColors, readableTextOn } from "./colors";

export const TEMPLATE_DESIGN_IDS = ["calm", "warm", "minimal"] as const;
export type TemplateDesignId = (typeof TEMPLATE_DESIGN_IDS)[number];

export interface TemplatePalette {
  /** 버튼·강조 색 */
  primary: string;
  /** 선·옅은 바탕 같은 장식 색 */
  accent: string;
  /** 페이지 바탕 */
  background: string;
  /** 카드 바탕 */
  surface: string;
  /** 기본 글자 */
  ink: string;
  /** 보조 글자 */
  muted: string;
  /** 테두리 */
  line: string;
}

export interface TemplateDesign {
  id: TemplateDesignId;
  name: string;
  description: string;
  palette: TemplatePalette;
  /** 색 고르기 화면에 보여 줄 추천 색 묶음 */
  colorPresets: Array<BrandColors & { name: string }>;
}

export const TEMPLATE_DESIGNS: Record<TemplateDesignId, TemplateDesign> = {
  calm: {
    id: "calm",
    name: "차분한 스파",
    description: "큰 사진과 넉넉한 여백으로 조용하고 편안한 느낌",
    palette: {
      primary: "#3A6757",
      accent: "#B89B72",
      background: "#F6F3EE",
      surface: "#FFFFFF",
      ink: "#1F2522",
      muted: "#5C645F",
      line: "#E2DDD3",
    },
    colorPresets: [
      { name: "숲", primary: "#3A6757", accent: "#B89B72" },
      { name: "새벽", primary: "#3D5A80", accent: "#98C1D9" },
      { name: "모래", primary: "#7A6248", accent: "#D8C3A5" },
      { name: "라벤더", primary: "#5E548E", accent: "#BFB1D9" },
    ],
  },
  warm: {
    id: "warm",
    name: "따뜻한",
    description: "둥근 카드와 부드러운 색으로 다정하고 편한 느낌",
    palette: {
      primary: "#A1543A",
      accent: "#E9B98F",
      background: "#FFF8F1",
      surface: "#FFFFFF",
      ink: "#3A2A22",
      muted: "#6E5A4E",
      line: "#F0DCCB",
    },
    colorPresets: [
      { name: "테라코타", primary: "#A1543A", accent: "#E9B98F" },
      { name: "로즈", primary: "#A4475E", accent: "#F2B5C0" },
      { name: "꿀", primary: "#8C5A16", accent: "#F2C878" },
      { name: "올리브", primary: "#5B6B34", accent: "#D6CF9B" },
    ],
  },
  minimal: {
    id: "minimal",
    name: "깔끔한 미니멀",
    description: "선과 글자 중심으로 메뉴와 가격이 한눈에",
    palette: {
      primary: "#1F2937",
      accent: "#C2A878",
      background: "#FFFFFF",
      surface: "#F7F7F5",
      ink: "#111111",
      muted: "#5F5F5F",
      line: "#E5E5E2",
    },
    colorPresets: [
      { name: "먹색", primary: "#1F2937", accent: "#C2A878" },
      { name: "남색", primary: "#1E3A5F", accent: "#9DB4C0" },
      { name: "와인", primary: "#5C2335", accent: "#D9B8A0" },
      { name: "청록", primary: "#0F5257", accent: "#9CC5A1" },
    ],
  },
};

/** 화면에서 고를 수 있는 템플릿 id 인지 */
export function isTemplateDesignId(value: unknown): value is TemplateDesignId {
  return typeof value === "string" && (TEMPLATE_DESIGN_IDS as readonly string[]).includes(value);
}

/** 가게의 templateId → 그릴 디자인. 기본형·빈 값·모르는 값은 "차분한 스파" */
export function designIdFor(templateId: string | null | undefined): TemplateDesignId {
  return isTemplateDesignId(templateId) ? templateId : "calm";
}

/** 템플릿에 넘길 색 값 (CSS 변수 이름 → 값). 원장님 브랜드 색이 있으면 주 색·포인트 색을 바꾼다. */
export interface TemplateColors {
  primary: string;
  /** 주 색 바탕 위 글자 */
  onPrimary: string;
  /** 바탕 위에 주 색 글자를 쓸 때 (대비를 맞춘 주 색) */
  primaryText: string;
  accent: string;
  /** 포인트 색을 옅게 섞은 바탕 */
  accentSoft: string;
  background: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
}

export function resolveTemplateColors(
  designId: TemplateDesignId,
  brandColors: BrandColors | null | undefined,
): TemplateColors {
  const palette = TEMPLATE_DESIGNS[designId].palette;
  const primary =
    brandColors && isHexColor(brandColors.primary)
      ? brandColors.primary.toUpperCase()
      : palette.primary;
  const accent =
    brandColors && isHexColor(brandColors.accent)
      ? brandColors.accent.toUpperCase()
      : palette.accent;
  return {
    primary,
    onPrimary: readableTextOn(primary),
    primaryText: ensureContrast(primary, palette.background),
    accent,
    accentSoft: mixColors(accent, palette.background, 0.82),
    background: palette.background,
    surface: palette.surface,
    ink: palette.ink,
    muted: ensureContrast(palette.muted, palette.background),
    line: palette.line,
  };
}

/** style 속성에 바로 넣을 CSS 변수 묶음 */
export function templateCssVariables(colors: TemplateColors): Record<string, string> {
  return {
    "--tpl-primary": colors.primary,
    "--tpl-on-primary": colors.onPrimary,
    "--tpl-primary-text": colors.primaryText,
    "--tpl-accent": colors.accent,
    "--tpl-accent-soft": colors.accentSoft,
    "--tpl-bg": colors.background,
    "--tpl-surface": colors.surface,
    "--tpl-ink": colors.ink,
    "--tpl-muted": colors.muted,
    "--tpl-line": colors.line,
  };
}
