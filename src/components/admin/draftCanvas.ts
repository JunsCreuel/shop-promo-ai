import {
  DRAFT_FONT,
  DRAFT_PALETTES,
  draftTexts,
  layoutDraft,
  type DraftAspect,
  type DraftInput,
  type DraftLayout,
  type DraftOp,
  type DraftPaletteId,
} from "./fullDraft";

/**
 * 밑그림을 브라우저 캔버스에 그린다 (관리자 시험 화면 FullLab 과 손님 만들기 화면 FullResults 가 같이 씀, 2026-11-19 손님 화면 연결 때 FullLab 에서 꺼냄).
 * 배치 계산은 fullDraft.ts layoutDraft (순수 계산), 여기서는 그리기만.
 */
export function drawOps(ctx: CanvasRenderingContext2D, ops: DraftOp[]) {
  for (const op of ops) {
    if (op.kind === "rect") {
      ctx.fillStyle = op.color;
      ctx.beginPath();
      ctx.roundRect(op.x, op.y, op.w, op.h, op.radius ?? 0);
      ctx.fill();
      continue;
    }
    ctx.font = `${op.weight} ${op.size}px ${DRAFT_FONT}`;
    ctx.fillStyle = op.color;
    ctx.textAlign = op.align;
    ctx.textBaseline = "middle";
    if (op.outline) {
      ctx.strokeStyle = op.outline.color;
      ctx.lineWidth = op.outline.width;
      ctx.lineJoin = "round";
      ctx.strokeText(op.text, op.x, op.y);
    }
    ctx.fillText(op.text, op.x, op.y);
    if (op.strike) {
      const w = ctx.measureText(op.text).width;
      ctx.fillRect(
        op.align === "right" ? op.x - w : op.align === "center" ? op.x - w / 2 : op.x,
        op.y - op.size * 0.04,
        w,
        Math.max(2, op.size * 0.07),
      );
    }
  }
}

/** 글꼴을 받은 뒤에 재고 그린다 (안 그러면 기본 글꼴로 재서 자리가 어긋남) */
export async function loadDraftFonts(d: DraftInput): Promise<void> {
  const all = draftTexts(d).join("");
  await Promise.all(
    [
      ...[500, 600, 700, 800].map((w) =>
        document.fonts.load(`${w} 40px "Pretendard Variable"`, all),
      ),
      document.fonts.load('400 40px "Black Han Sans"', all),
    ].map((x) => x.catch(() => null)),
  );
}

/** 밑그림 한 장을 JPEG data URL 로 (손님 화면: 서버로 보내 전체 렌더) */
export async function draftImage(
  d: DraftInput,
  aspect: DraftAspect,
  palette: DraftPaletteId,
  layout: DraftLayout,
): Promise<string> {
  await loadDraftFonts(d);
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const measure = (t: string, size: number, weight: number) => {
    ctx.font = `${weight} ${size}px ${DRAFT_FONT}`;
    return ctx.measureText(t).width;
  };
  const draft = layoutDraft(d, aspect, DRAFT_PALETTES[palette], measure, layout);
  c.width = draft.width;
  c.height = draft.height;
  drawOps(ctx, draft.ops);
  return c.toDataURL("image/jpeg", 0.92);
}
