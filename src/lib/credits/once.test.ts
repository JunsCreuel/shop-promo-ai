import { describe, expect, it } from "vitest";
import { claimOnce, finishOnce, memoryOnceStore, PENDING_MS, releaseOnce, waitOnce } from "./once";

/**
 * 보안 점검 2번 (2026-11-19, 결제·크레딧 중복): 만들기 요청이 두 번 오면 650크레딧이 두 번 빠졌다 (서버에 같은 요청을 한 번만 처리하는 장치가 없음).
 * → 화면이 만들기마다 요청 키를 보내고, 서버는 같은 키를 한 번만 처리한다. 두 번째는 첫 번째 결과를 기다려 받는다.
 */
describe("같은 요청은 한 번만", () => {
  it("처음 키는 새 요청, 같은 키가 또 오면 처리 중", async () => {
    const s = memoryOnceStore();
    expect((await claimOnce(s, "u1", "k1")).state).toBe("new");
    expect((await claimOnce(s, "u1", "k1")).state).toBe("pending");
  });
  it("끝나면 같은 키는 저장된 결과를 그대로 돌려준다 (다시 차감하지 않음)", async () => {
    const s = memoryOnceStore();
    await claimOnce(s, "u1", "k1");
    await finishOnce(s, "u1", "k1", { ok: true, ticket: "t" });
    expect(await claimOnce(s, "u1", "k1")).toEqual({
      state: "done",
      response: { ok: true, ticket: "t" },
    });
  });
  it("실패해서 풀면 같은 키로 다시 시도할 수 있다", async () => {
    const s = memoryOnceStore();
    await claimOnce(s, "u1", "k1");
    await releaseOnce(s, "u1", "k1");
    expect((await claimOnce(s, "u1", "k1")).state).toBe("new");
  });
  it("다른 사람의 같은 키는 따로 센다", async () => {
    const s = memoryOnceStore();
    await claimOnce(s, "u1", "k1");
    expect((await claimOnce(s, "u2", "k1")).state).toBe("new");
  });
  it("오래 멈춘 처리 중(서버가 죽은 경우)은 새 요청으로 본다", async () => {
    const s = memoryOnceStore();
    await claimOnce(s, "u1", "k1", 1_000);
    expect((await claimOnce(s, "u1", "k1", 1_000 + PENDING_MS + 1)).state).toBe("new");
  });
  it("처리 중인 두 번째 요청은 첫 번째가 끝나기를 기다려 같은 결과를 받는다", async () => {
    const s = memoryOnceStore();
    await claimOnce(s, "u1", "k1");
    setTimeout(() => void finishOnce(s, "u1", "k1", { ok: true, n: 1 }), 30);
    expect(await waitOnce(s, "u1", "k1", { everyMs: 10, maxMs: 1_000 })).toEqual({
      ok: true,
      n: 1,
    });
  });
  it("기다리는 동안 첫 번째가 실패하면 null (화면이 다시 시도)", async () => {
    const s = memoryOnceStore();
    await claimOnce(s, "u1", "k1");
    setTimeout(() => void releaseOnce(s, "u1", "k1"), 20);
    expect(await waitOnce(s, "u1", "k1", { everyMs: 10, maxMs: 1_000 })).toBeNull();
  });
});
