import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { SessionUser } from "@/lib/types";

/** P-025 ③ 예전 사본의 글 조각 읽기: 처음 한 번만 읽고 남긴다, 이 사본 저장소 조각만 */
const update = vi.fn(async () => undefined);
vi.mock("@/lib/firebase/admin", () => ({ db: { collection: () => ({ doc: () => ({ update }) }) } }));
vi.mock("./designs", () => ({ getDesign: vi.fn(), readAsset: vi.fn() }));
const create = vi.fn();
vi.mock("@/lib/auto/analyze", () => ({ getClient: () => ({ messages: { create } }) }));
vi.mock("@/lib/auto/costMeter", () => ({ meterClaude: vi.fn() }));

const designs = await import("./designs");
const { readPieceText } = await import("./pieceRead");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const own = "/api/designs/copy123/asset/abcd.png";
const copy = (meta: unknown, src = own) => ({ id: "copy123", layers: [{ id: "plate", kind: "image", src: "x" }, { id: "obj-1", kind: "image", src }], meta }) as never;

beforeEach(async () => {
  update.mockClear();
  create.mockReset().mockResolvedValue({ content: [{ type: "text", text: JSON.stringify({ text: " 점심 정식 \n 7,000원 ", style: "bold" }) }], usage: null });
  vi.mocked(designs.readAsset).mockReset().mockResolvedValue({ buf: await sharp({ create: { width: 8, height: 4, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).png().toBuffer(), type: "image/png" });
});

describe("readPieceText", () => {
  it("나누기 때 적힌 · 이미 읽은 조각은 다시 읽지 않는다", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(copy({ split: { texts: { "obj-1": "솥골식당" }, styles: { "obj-1": "serif" } } }));
    expect(await readPieceText(owner, "copy123", "obj-1")).toEqual({ text: "솥골식당", style: "serif" });
    expect(create).not.toHaveBeenCalled();
  });

  it("처음이면 한 번 읽고 줄을 다듬어 사본에 남긴다", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(copy({ split: { labels: { "obj-1": "큰 제목" } } }));
    expect(await readPieceText(owner, "copy123", "obj-1")).toEqual({ text: "점심 정식\n7,000원", style: "bold" });
    expect(designs.readAsset).toHaveBeenCalledWith(owner, "copy123", "abcd.png");
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("이 사본 저장소 조각이 아니면 읽지 않는다 (404)", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(copy({}, "https://evil.example/x.png"));
    await expect(readPieceText(owner, "copy123", "obj-1")).rejects.toMatchObject({ status: 404 });
    expect(create).not.toHaveBeenCalled();
  });
});
