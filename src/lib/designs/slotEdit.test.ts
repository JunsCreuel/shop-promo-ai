import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * P-016 구조 4 · P-018 A2: 시안 칸 하나의 수정 화면 열기 — 이미 나눈 칸은 그 사본(무료), 처음이면 나눠서 사본 + 원본 edits 에 적기,
 * 수정 1번은 칸마다 한 번, 실패하면 돌려주고 장부에서 뺀다.
 */
const copyExists = vi.fn();
const txUpdate = vi.fn();
vi.mock("@/lib/firebase/admin", () => ({
  db: {
    collection: () => ({ doc: (id: string) => ({ id, get: async () => ({ exists: copyExists(id), get: () => "u1" }) }) }),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ get: async () => ({ get: () => [null] }), update: txUpdate }),
  },
}));
vi.mock("@/lib/credits/credits", () => ({ chargeCredits: vi.fn(), refundCredits: vi.fn() }));
vi.mock("@/lib/auto/fullResSplit", () => ({ splitFullRes: vi.fn() }));
vi.mock("./designs", async () => {
  const { z } = await import("zod");
  return {
    getDesign: vi.fn(),
    slotImage: vi.fn(async () => ({ buf: Buffer.from("x"), type: "image/jpeg" })),
    claimSplitSlot: vi.fn(),
    releaseSplitSlot: vi.fn(async () => undefined),
    createDesign: vi.fn(async () => ({ id: "copy99", layers: [] })),
    designBodySchema: z.object({}).passthrough(),
  };
});

const credits = await import("@/lib/credits/credits");
const split = await import("@/lib/auto/fullResSplit");
const designs = await import("./designs");
const { openSlotEdit } = await import("./slotEdit");

const user: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const fullDesign = (edits: (string | null)[]) => ({ id: "full01", uid: "u1", mode: "full", meta: { full: { edits, shopName: "솥골식당" } } }) as never;

beforeEach(() => {
  vi.mocked(credits.chargeCredits).mockReset().mockResolvedValue({ action: "split", credits: 100, status: { plan: "starter", balance: 100, unlimited: false } } as never);
  vi.mocked(credits.refundCredits).mockReset();
  vi.mocked(split.splitFullRes).mockReset().mockResolvedValue({ w: 1080, h: 1440, plate: "data:image/png;base64,AA", layers: [], misses: [], ms: 1, cleaned: 0 } as never);
  vi.mocked(designs.createDesign).mockClear();
  txUpdate.mockReset();
  copyExists.mockReset().mockReturnValue(true);
});

describe("openSlotEdit", () => {
  it("이미 나눈 칸은 그 사본 그대로 (나누지도 빼지도 않음)", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(fullDesign(["copy01"]));
    const r = await openSlotEdit(user, "full01", 0);
    expect(r).toMatchObject({ copyId: "copy01", split: false });
    expect(split.splitFullRes).not.toHaveBeenCalled();
    expect(credits.chargeCredits).not.toHaveBeenCalled();
  });

  it("처음 나누는 칸: 1번 빼고, 원본 표시가 있는 사본을 만들고, 원본 edits 에 적는다", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(fullDesign([null]));
    vi.mocked(designs.claimSplitSlot).mockResolvedValue(true);
    const r = await openSlotEdit(user, "full01", 0);
    expect(r.copyId).toBe("copy99");
    expect(credits.chargeCredits).toHaveBeenCalledWith(user, "split");
    expect(vi.mocked(designs.createDesign).mock.calls[0][1]).toMatchObject({ parent: "full01", slot: 0, title: "솥골식당 · 수정" });
    expect(txUpdate.mock.calls[0][1]).toEqual({ "meta.full.edits": ["copy99"] });
  });

  it("다시 그려 비운 칸을 다시 나누면 무료 (칸마다 한 번)", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(fullDesign([null]));
    vi.mocked(designs.claimSplitSlot).mockResolvedValue(false);
    await openSlotEdit(user, "full01", 0);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
  });

  it("나누기가 실패하면 돌려주고 장부에서 뺀다", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue(fullDesign([null]));
    vi.mocked(designs.claimSplitSlot).mockResolvedValue(true);
    vi.mocked(split.splitFullRes).mockRejectedValue(new Error("boom"));
    await expect(openSlotEdit(user, "full01", 0)).rejects.toThrow("boom");
    expect(credits.refundCredits).toHaveBeenCalled();
    expect(designs.releaseSplitSlot).toHaveBeenCalledWith(user, "full01", 0);
  });
});
