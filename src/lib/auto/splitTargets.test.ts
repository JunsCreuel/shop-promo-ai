import { describe, expect, it } from "vitest";
import { MAX_TARGETS, blendPlate, boxMask, fillHoles, fitClean, knockOutBackground, medianGap, parseTargets, softenMask, toPixelBox, dropSpecks, edgeColor, eraserInput, trimEdges } from "./splitTargets";

/**
 * 원본 크기로 나누기 시험 (2026-11-19 사용자 "포토샵 느낌으로 옮기고 고치되 화질이 깨지면 안 된다"):
 * 그림을 읽는 쪽이 고른 "옮길 것" 목록(이름·종류·오릴 말·네모 0~1000)을 너그럽게 받아 정리하고, 네모를 원본 픽셀로 바꾼다.
 */
describe("옮길 것 목록 정리", () => {
  it("틀린 칸·작은 네모·이상한 종류는 버리고, 최대 개수까지만", () => {
    const raw = {
      targets: [
        { label: "치킨 바구니", kind: "object", prompt: "fried chicken basket", box: [400, 380, 960, 820] },
        { label: "큰 제목", kind: "text", prompt: "text", box: [40, 60, 420, 520] },
        { label: "콜라", kind: "object", prompt: "cola bottle", box: [800, 250, 700, 600] }, // 거꾸로 된 네모 → 고쳐서 받음
        { label: "", kind: "object", prompt: "x", box: [0, 0, 100, 100] }, // 이름 없음
        { label: "점", kind: "object", prompt: "dot", box: [10, 10, 14, 14] }, // 너무 작음
        { label: "이상", kind: "shape", prompt: "y", box: [0, 0, 500, 500] }, // 종류 틀림
        { label: "숫자 아님", kind: "object", prompt: "z", box: ["a", 0, 1, 2] },
      ],
    };
    const t = parseTargets(raw);
    expect(t.map((x) => x.label)).toEqual(["치킨 바구니", "큰 제목", "콜라"]);
    expect(t[2].box).toEqual([700, 250, 800, 600]);
    expect(t[1].kind).toBe("text");
  });

  // P-025 ③: 글 조각은 글 내용 · 글씨 모양도 (수정 화면에서 고칠 수 있는 글자 층으로 바꿀 때). 물건에는 붙이지 않음
  it("글 조각의 글 내용 · 글씨 모양만 받는다", () => {
    const t = parseTargets({
      targets: [
        { label: "큰 제목", kind: "text", prompt: "text", box: [100, 100, 900, 300], text: " 점심 정식 \r\n 7,000원 ", style: "bold" },
        { label: "가게 이름", kind: "text", prompt: "text", box: [100, 800, 900, 900], text: "솥골식당", style: "comic" },
        { label: "국밥", kind: "object", prompt: "soup bowl", box: [100, 400, 900, 700], text: "뭔가", style: "serif" },
      ],
    });
    expect(t[0]).toMatchObject({ text: "점심 정식\n7,000원", style: "bold" });
    expect(t[1].text).toBe("솥골식당");
    expect(t[1].style).toBeUndefined();
    expect(t[2].text).toBeUndefined();
    expect(t[2].style).toBeUndefined();
  });

  it(`최대 ${MAX_TARGETS}개, 이름·오릴 말 길이 제한`, () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ label: `물건${i}`.repeat(10), kind: "object", prompt: "thing ".repeat(40), box: [0, 0, 500, 500] }));
    const t = parseTargets({ targets: many });
    expect(t).toHaveLength(MAX_TARGETS);
    expect(t[0].label.length).toBeLessThanOrEqual(20);
    expect(t[0].prompt.length).toBeLessThanOrEqual(60);
  });

  it("형식이 아예 틀리면 빈 목록", () => {
    expect(parseTargets(null)).toEqual([]);
    expect(parseTargets({ targets: "x" })).toEqual([]);
  });

  it("0~1000 네모 → 원본 픽셀 네모 (여유를 두고 그림 밖으로 안 나가게)", () => {
    expect(toPixelBox([100, 200, 500, 600], 1529, 2048, 0)).toEqual({ x0: 153, y0: 410, x1: 765, y1: 1229 });
    expect(toPixelBox([0, 0, 1000, 1000], 1529, 2048, 0.05)).toEqual({ x0: 0, y0: 0, x1: 1529, y1: 2048 });
    // 여유 5% = 네모 너비·높이의 5% 씩 바깥으로
    expect(toPixelBox([400, 400, 600, 600], 1000, 1000, 0.05)).toEqual({ x0: 390, y0: 390, x1: 610, y1: 610 });
  });
});

/**
 * 가장자리 다듬기 (2026-11-19 사용자 "테두리가 살짝 다닥다닥"): 오리는 모델의 마스크가 0·255 두 단계뿐이라 계단처럼 보였다.
 * 경계에만 중간 투명도를 만들고(포토샵 가장자리 다듬기처럼), 부드러운 구간은 물건 안쪽으로 — 바깥 배경색이 테두리에 비치지 않게.
 */
describe("가장자리 다듬기", () => {
  const W = 40, H = 40;
  const square = () => {
    const m = new Uint8Array(W * H);
    for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) m[y * W + x] = 255;
    return m;
  };

  it("경계에 중간 투명도가 생긴다 (두 단계 → 여러 단계)", () => {
    const out = softenMask(square(), W, H);
    const levels = new Set(out);
    expect(levels.size).toBeGreaterThan(3);
    // 왼쪽 경계 한 줄 (y=20): 바깥 2칸 → 안쪽 2칸이 점점 진해진다
    const row = [8, 9, 10, 11, 12].map((x) => out[20 * W + x]);
    expect(row[0]).toBe(0);
    for (let i = 1; i < row.length; i++) expect(row[i]).toBeGreaterThanOrEqual(row[i - 1]);
    expect(row[4]).toBe(255);
  });

  it("안쪽은 그대로 불투명, 멀리 바깥은 그대로 투명", () => {
    const out = softenMask(square(), W, H);
    expect(out[20 * W + 20]).toBe(255);
    expect(out[0]).toBe(0);
    expect(out[5 * W + 5]).toBe(0);
  });

  it("바깥으로 번지지 않는다: 원래 바깥 칸은 아주 옅게만, 두 칸 밖은 0", () => {
    const out = softenMask(square(), W, H);
    expect(out[20 * W + 9]).toBeLessThan(40); // 바로 바깥 한 칸
    expect(out[20 * W + 8]).toBe(0); // 두 칸 밖
    expect(out[20 * W + 10]).toBeGreaterThan(100); // 원래 경계 칸은 절반 넘게 남음
  });

  it("빈 마스크는 그대로 비어 있다", () => {
    expect(softenMask(new Uint8Array(W * H), W, H).every((v) => v === 0)).toBe(true);
  });
});

/**
 * 글자 흰 테두리 빼기 (2026-11-19 사용자 "글자 흰 테두리 빼기도 같이"): 글자 레이어가 글자 주변 바탕까지 같이 오려져
 * 어두운 곳으로 옮기면 흰 테두리가 보였다. 테두리 색으로 바탕색을 정해 그 색과 비슷한 픽셀만 투명하게,
 * 반쯤 섞인 가장자리는 바탕색을 덜어 낸다. 바탕이 여러 색(사진)이거나 글자색이 바탕과 비슷하면 건드리지 않는다.
 */
describe("글자 흰 테두리 빼기", () => {
  const W = 30, H = 20;
  /** 흰 바탕(불투명) 안에 진한 갈색 글자 막대 (x 10~19, y 6~13), 테두리 바깥 1칸은 투명 */
  const card = (bg: [number, number, number] | ((x: number, y: number) => [number, number, number]) = [250, 250, 250]) => {
    const a = new Uint8Array(W * H * 4);
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = (y * W + x) * 4;
        const ink = x >= 10 && x < 20 && y >= 6 && y < 14;
        const c: [number, number, number] = ink ? [70, 35, 10] : typeof bg === "function" ? bg(x, y) : bg;
        a[i] = c[0];
        a[i + 1] = c[1];
        a[i + 2] = c[2];
        a[i + 3] = 255;
      }
    return a;
  };
  const A = (a: Uint8Array, x: number, y: number) => a[(y * W + x) * 4 + 3];

  it("바탕(흰색)은 투명해지고 글자는 그대로 남는다", () => {
    const out = knockOutBackground(card(), W, H);
    expect(A(out, 3, 3)).toBe(0);
    expect(A(out, 25, 15)).toBe(0);
    expect(A(out, 15, 10)).toBe(255);
    expect([...out.slice((10 * W + 15) * 4, (10 * W + 15) * 4 + 3)]).toEqual([70, 35, 10]);
  });

  it("반쯤 섞인 가장자리는 반투명 + 바탕색을 덜어 낸 글자색", () => {
    const a = card();
    const i = (10 * W + 9) * 4; // 글자 바로 왼쪽 칸을 글자·바탕 반반으로
    a[i] = 160;
    a[i + 1] = 142;
    a[i + 2] = 130;
    const out = knockOutBackground(a, W, H);
    expect(out[i + 3]).toBeGreaterThan(60);
    expect(out[i + 3]).toBeLessThan(230);
    // 흰빛이 빠져 원래 글자색 쪽으로
    expect(out[i]).toBeLessThan(130);
  });

  it("바탕이 여러 색(사진)이면 건드리지 않는다", () => {
    const busy = card((x, y) => [(x * 37) % 256, (y * 91) % 256, ((x + y) * 53) % 256]);
    expect(knockOutBackground(busy, W, H)).toEqual(busy);
  });

  // P-018 C14 (2026-11-28 팀장 점검): 배지 위 글자("2인 기준 한 냄비")는 배지 바탕을 지우면 배지·사진이 섞인 가장자리가 갈색 얼룩으로 남았다
  it("테두리 색이 레이어 바깥 색과 다르면(배지·띠) 그대로 둔다", () => {
    const badge = card([200, 30, 30]);
    expect(knockOutBackground(badge, W, H, [110, 70, 40])).toEqual(badge);
  });
  it("바깥도 같은 색이면(그림 바탕 위 글자) 예전처럼 바탕을 뺀다", () => {
    const flat = card([200, 30, 30]);
    expect(A(knockOutBackground(flat, W, H, [205, 32, 28]), 3, 3)).toBe(0);
  });

  it("글자색이 바탕과 비슷해 거의 다 지워질 것 같으면 건드리지 않는다", () => {
    const a = card();
    for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { a[i] = 245; a[i + 1] = 245; a[i + 2] = 245; }
    expect(knockOutBackground(a, W, H)).toEqual(a);
  });
});

/**
 * 지운 배경 되돌려 붙이기 (2026-11-19 사용자 "오려냈을 때 화질 깨짐은 없었어?" → 재 보니 지우는 모델이 그림 전체를 다시 만들어
 * 남겨 둔 작은 글자·솔잎·가게 이름까지 미세하게 바뀌었다): 지운 자리(마스크)만 새 그림, 나머지는 원본 픽셀 그대로.
 */
describe("지운 배경 되돌려 붙이기", () => {
  const W = 4, H = 1;
  const orig = new Uint8Array([10, 20, 30, 10, 20, 30, 10, 20, 30, 10, 20, 30]);
  const erased = new Uint8Array([200, 100, 0, 200, 100, 0, 200, 100, 0, 210, 110, 10]);

  it("마스크 밖은 원본 그대로 (지우는 모델이 바꾼 것을 되돌림), 안은 지운 그림, 경계는 섞음", () => {
    const out = blendPlate(orig, erased, new Uint8Array([0, 255, 128, 0]), W, H);
    expect([...out.slice(0, 3)]).toEqual([10, 20, 30]);
    expect([...out.slice(3, 6)]).toEqual([200, 100, 0]);
    expect([...out.slice(6, 9)]).toEqual([105, 60, 15]);
    expect([...out.slice(9, 12)]).toEqual([10, 20, 30]);
  });
});

/**
 * 잔상 줄이기 (2026-11-20 사용자 "오브제가 이동하고 나면 잔상이 남는데 너무 크다"): 글자 덩어리는 글자 모양 대신
 * 글자를 감싸는 네모 칸 전체를 지운다 — 글자 모양대로 지우면 그 모양이 유리처럼 볼록한 잔상으로 남았다.
 */
describe("글자 덩어리는 네모 칸으로 지우기", () => {
  const W = 40, H = 30;
  const letters = () => {
    const m = new Uint8Array(W * H);
    // 글자 두 획 (사이가 비어 있음): x 10~12, x 20~22, y 8~19
    for (let y = 8; y < 20; y++) for (const x of [10, 11, 12, 20, 21, 22]) m[y * W + x] = 255;
    return m;
  };

  it("글자 사이 빈 곳까지 네모로 채우고, 둘레를 조금 넓힌다", () => {
    const out = boxMask(letters(), W, H, 0.1);
    // 원래 네모 x 10~22, y 8~19 (13×12) → 너비·높이 10% 씩 바깥으로 (약 1칸)
    expect(out[13 * W + 16]).toBe(255); // 획 사이 빈 곳
    expect(out[7 * W + 9]).toBe(255); // 둘레 한 칸
    expect(out[13 * W + 5]).toBe(0); // 멀리 바깥
    expect(out[25 * W + 16]).toBe(0);
  });

  it("빈 마스크는 그대로 비고, 그림 밖으로 안 나간다", () => {
    expect(boxMask(new Uint8Array(W * H), W, H, 0.1).every((v) => v === 0)).toBe(true);
    const edge = new Uint8Array(W * H);
    edge[0] = 255;
    edge[W * H - 1] = 255;
    expect(boxMask(edge, W, H, 0.5).every((v) => v === 255)).toBe(true);
  });
});

/**
 * 수정 화면 깨끗한 음식 층 (2026-11-25 사용자 "음식사진이랑 배경을 먼저 놓고 텍스트 작업이 들어가니까 오브젝트 별로 누끼를 따놓고 수정모드에서"):
 * 완성 포스터에서 오린 음식에는 위에 얹힌 글자가 같이 딸려 온다 → 사진 먼저로 고른 글자 없는 사진에서 같은 음식을 오려
 * 포스터 속 음식 자리(네모)에 맞춰 놓는다. 사진과 포스터는 같은 장면이라 크기 비율이 거의 같아야 한다 — 많이 다르면 다른 것을 잡은 것(예전처럼 포스터에서 오린 것).
 */
describe("깨끗한 사진의 음식을 포스터 음식 자리에 맞추기", () => {
  const poster = { w: 1536, h: 2048 };

  it("같은 크기 사진: 포스터 음식 네모 가운데에, 넓이가 같게 (비율은 사진 그대로)", () => {
    const fit = fitClean({ x: 300, y: 900, w: 900, h: 700 }, poster, { x: 290, y: 880, w: 920, h: 690 }, poster);
    expect(fit).not.toBeNull();
    const f = fit!;
    // 가운데 = 포스터 음식 가운데 (750, 1250)
    expect(Math.abs(f.x + f.w / 2 - 750)).toBeLessThanOrEqual(1);
    expect(Math.abs(f.y + f.h / 2 - 1250)).toBeLessThanOrEqual(1);
    // 사진 비율 유지
    expect(f.w / f.h).toBeCloseTo(920 / 690, 2);
    // 넓이 ≈ 포스터 음식 넓이
    expect((f.w * f.h) / (900 * 700)).toBeGreaterThan(0.97);
    expect((f.w * f.h) / (900 * 700)).toBeLessThan(1.03);
  });

  it("사진이 절반 크기면 두 배로 키워 놓는다", () => {
    const fit = fitClean({ x: 300, y: 900, w: 900, h: 700 }, poster, { x: 150, y: 450, w: 450, h: 350 }, { w: 768, h: 1024 });
    expect(fit).not.toBeNull();
    expect(fit!.w).toBeCloseTo(900, -1);
    expect(fit!.h).toBeCloseTo(700, -1);
  });

  it("모양이 많이 다르면(포스터는 넓적, 사진은 길쭉) 맞추지 않는다", () => {
    expect(fitClean({ x: 300, y: 900, w: 900, h: 500 }, poster, { x: 300, y: 800, w: 500, h: 900 }, poster)).toBeNull();
  });

  it("같은 장면인데 크기가 많이 다르면(사진에서 곁들임 하나만 잡음) 맞추지 않는다", () => {
    expect(fitClean({ x: 300, y: 900, w: 900, h: 700 }, poster, { x: 600, y: 1100, w: 300, h: 230 }, poster)).toBeNull();
  });

  it("가운데가 많이 어긋나도(다른 접시를 잡음) 맞추지 않는다", () => {
    expect(fitClean({ x: 100, y: 1200, w: 600, h: 500 }, poster, { x: 850, y: 300, w: 600, h: 500 }, poster)).toBeNull();
  });
});

/**
 * 실제 사이트 시험 (2026-11-25 솥밭식당 된장찌개 풀 사진): 오리는 모델이 공깃밥 밥알 사이·뚝배기 속 찌개를 빈칸으로 남겨
 * 물건 층에 구멍이 나고(밑의 지운 배경이 비침), 배경에는 찌개가 남아 유령 그릇이 그려졌다 → 물건 마스크 안쪽 구멍은 채운다.
 */
describe("물건 마스크 안쪽 구멍 채우기", () => {
  const W = 20, H = 20;
  it("테두리에 둘러싸인 빈칸은 채우고, 바깥과 이어진 빈칸은 그대로", () => {
    const m = new Uint8Array(W * H);
    // 그릇 테두리 x 4~15, y 4~15 의 네 변
    for (let i = 4; i <= 15; i++) {
      m[4 * W + i] = m[15 * W + i] = m[i * W + 4] = m[i * W + 15] = 255;
    }
    // 안쪽 일부는 원래 채워져 있음 (밥알)
    m[8 * W + 8] = 200;
    const out = fillHoles(m, W, H);
    expect(out[10 * W + 10]).toBe(255); // 안쪽 빈칸 → 채움
    expect(out[8 * W + 8]).toBe(200); // 원래 값은 그대로
    expect(out[4 * W + 4]).toBe(255);
    expect(out[2 * W + 2]).toBe(0); // 바깥
    expect(out[10 * W + 17]).toBe(0);
  });

  it("한쪽이 열린 모양(위가 트인 컵)은 안을 채우지 않는다", () => {
    const m = new Uint8Array(W * H);
    for (let i = 4; i <= 15; i++) {
      m[15 * W + i] = m[i * W + 4] = m[i * W + 15] = 255; // 윗변 없음
    }
    const out = fillHoles(m, W, H);
    expect(out[10 * W + 10]).toBe(0);
  });
});

/**
 * 실제 사이트 시험 (2026-11-25 솥밭식당 된장찌개 풀 사진): "신메뉴 배지"는 사진에 없는 것인데 같은 네모를 주고 오리니
 * 그 자리 벽이 배지 모양·크기로 잡혀 바뀌어 들어갔다 (편집기에 갈색 얼룩). 포스터 같은 자리 색과 비교한 차이(가운데 값):
 * 뚝배기 7 · 공깃밥 6 · 배지 82 → 차이가 크면 다른 것을 잡은 것. 가운데 값이라 음식 위에 글자가 일부 얹혀 있어도 흔들리지 않는다.
 */
describe("깨끗한 층과 포스터 같은 자리 색 차이 (가운데 값)", () => {
  const W = 10, H = 10;
  const poster = (rgb: [number, number, number]) => {
    const p = new Uint8Array(W * H * 3);
    for (let i = 0; i < W * H; i++) p.set(rgb, i * 3);
    return p;
  };
  const layer = (lw: number, lh: number, rgb: [number, number, number], alpha = 255) => {
    const l = new Uint8Array(lw * lh * 4);
    for (let i = 0; i < lw * lh; i++) l.set([...rgb, alpha], i * 4);
    return l;
  };

  it("같은 음식이면 차이가 작다", () => {
    expect(medianGap(layer(4, 4, [120, 80, 50]), 4, 4, 2, 3, poster([124, 78, 54]), W, H)).toBeLessThanOrEqual(5);
  });

  it("다른 것(빨간 배지 자리에 갈색 벽)이면 차이가 크다", () => {
    expect(medianGap(layer(4, 4, [120, 80, 50]), 4, 4, 2, 3, poster([210, 40, 40]), W, H)).toBeGreaterThan(40);
  });

  it("음식 위 일부(절반 미만)에 글자가 얹혀 있어도 작게 나온다", () => {
    const p = poster([124, 78, 54]);
    // 층이 놓이는 x 2~5, y 3~6 중 위 한 줄(4칸 = 16칸 중 25%)은 흰 글자
    for (let x = 2; x < 6; x++) p.set([255, 255, 255], (3 * W + x) * 3);
    expect(medianGap(layer(4, 4, [120, 80, 50]), 4, 4, 2, 3, p, W, H)).toBeLessThanOrEqual(5);
  });

  it("거의 투명한 층·그림 밖은 세지 않고, 셀 것이 없으면 255", () => {
    expect(medianGap(layer(4, 4, [120, 80, 50], 10), 4, 4, 2, 3, poster([0, 0, 0]), W, H)).toBe(255);
    expect(medianGap(layer(4, 4, [120, 80, 50]), 4, 4, 50, 50, poster([0, 0, 0]), W, H)).toBe(255);
  });
});

describe("구멍 채우기는 물건 네모 둘레만 본다 (2026-11-25 서버 메모리 512MB 넘침)", () => {
  const W = 30, H = 20;
  it("그림 가장자리에 붙은 그릇도 안쪽 구멍은 채우고, 가장자리로 트인 홈은 그대로", () => {
    const m = new Uint8Array(W * H);
    // 왼쪽 가장자리(x 0)에 붙은 그릇: x 0~9, y 5~14 테두리, 안은 비어 있음
    for (let i = 0; i <= 9; i++) m[5 * W + i] = m[14 * W + i] = 255;
    for (let y = 5; y <= 14; y++) m[y * W + 0] = m[y * W + 9] = 255;
    // 오른쪽 물건(x 20~27, y 2~10)은 위가 트인 컵
    for (let y = 2; y <= 10; y++) m[y * W + 20] = m[y * W + 27] = 255;
    for (let x = 20; x <= 27; x++) m[10 * W + x] = 255;
    const out = fillHoles(m, W, H);
    expect(out[10 * W + 5]).toBe(255); // 그릇 안
    expect(out[6 * W + 24]).toBe(0); // 트인 컵 안
    expect(out[17 * W + 5]).toBe(0); // 그릇 아래 바깥
    expect(out[3 * W + 14]).toBe(0); // 두 물건 사이
  });
});

/**
 * P-004 (A) 떼어낸 물체 가장자리에 원래 배경이 남는 현상 (2026-11-25 실제 사이트 담솥한상 제육볶음: 공깃밥 왼쪽 가장자리에 검은 탁자 조각,
 * 팬 고기 둘레에 팬 조각). 오리는 모델이 가장자리 바깥 배경을 같이 잡는다 → 가장자리 띠 안에서 "물건을 지운 배경과 같은 색"인 픽셀은 지운다.
 */
describe("물건 층 가장자리의 배경 조각 지우기", () => {
  const LW = 30, LH = 30, W = 40, H = 40, OX = 5, OY = 5;
  const BG: [number, number, number] = [40, 28, 22]; // 어두운 탁자
  const RED: [number, number, number] = [200, 60, 40];
  const plate = () => {
    const p = new Uint8Array(W * H * 3);
    for (let i = 0; i < W * H; i++) p.set(BG, i * 3);
    return p;
  };
  const layer = () => {
    const l = new Uint8Array(LW * LH * 4);
    // 빨간 물건 x 5~24, y 5~24
    for (let y = 5; y < 25; y++) for (let x = 5; x < 25; x++) l.set([...RED, 255], (y * LW + x) * 4);
    // 왼쪽에 붙은 탁자 조각 x 1~4, y 10~15 (배경색, 불투명)
    for (let y = 10; y < 16; y++) for (let x = 1; x < 5; x++) l.set([...BG, 255], (y * LW + x) * 4);
    return l;
  };
  const a = (l: Uint8Array, x: number, y: number) => l[(y * LW + x) * 4 + 3];

  it("가장자리에 붙은 배경색 조각은 투명하게, 물건은 그대로", () => {
    const out = trimEdges(layer(), LW, LH, OX, OY, plate(), W, H, { band: 6, tol: 14 });
    expect(a(out, 2, 12)).toBe(0); // 탁자 조각
    expect(a(out, 4, 12)).toBe(0);
    expect(a(out, 5, 12)).toBe(255); // 물건 가장자리
    expect(a(out, 15, 15)).toBe(255); // 물건 안
  });

  it("가장자리에서 먼 안쪽은 배경색과 같아도 지우지 않는다 (물건 무늬)", () => {
    const l = layer();
    l.set([...BG, 255], (15 * LW + 15) * 4); // 물건 한가운데 어두운 점
    const out = trimEdges(l, LW, LH, OX, OY, plate(), W, H, { band: 6, tol: 14 });
    expect(a(out, 15, 15)).toBe(255);
  });

  it("배경과 조금 다른 색(차이가 tol~2tol)은 반쯤 투명하게", () => {
    const l = layer();
    l.set([BG[0] + 21, BG[1] + 21, BG[2] + 21, 255], (12 * LW + 2) * 4); // 차이 21 → (21-14)/14 = 50%
    const out = trimEdges(l, LW, LH, OX, OY, plate(), W, H, { band: 6, tol: 14 });
    expect(a(out, 2, 12)).toBeGreaterThan(100);
    expect(a(out, 2, 12)).toBeLessThan(155);
  });

  it("원본은 바꾸지 않는다", () => {
    const l = layer();
    trimEdges(l, LW, LH, OX, OY, plate(), W, H, { band: 6, tol: 14 });
    expect(a(l, 2, 12)).toBe(255);
  });
});

/**
 * P-004 (A) 이어서: 팬처럼 오리는 모델이 물건 둘레의 배경을 조각조각 같이 잡으면(실제 사이트 제육볶음: 고기 아래 팬 조각 여러 개)
 * 가장 큰 덩어리와 떨어진 작은 조각은 지운다. 큰 덩어리에 붙은 것(파·고추 등)은 그대로.
 */
describe("물건 층의 떨어진 작은 조각 지우기", () => {
  const W = 40, H = 30;
  const put = (l: Uint8Array, x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.set([200, 60, 40, 255], (y * W + x) * 4);
  };
  const a = (l: Uint8Array, x: number, y: number) => l[(y * W + x) * 4 + 3];

  it("큰 덩어리(20×20)와 떨어진 2×2 조각은 지우고, 붙은 작은 돌기는 남긴다", () => {
    const l = new Uint8Array(W * H * 4);
    put(l, 2, 2, 21, 21); // 큰 덩어리 400칸
    put(l, 22, 10, 23, 11); // 붙은 돌기
    put(l, 30, 25, 31, 26); // 떨어진 조각 4칸 (1%)
    const out = dropSpecks(l, W, H, 0.05);
    expect(a(out, 10, 10)).toBe(255);
    expect(a(out, 23, 11)).toBe(255);
    expect(a(out, 30, 25)).toBe(0);
  });

  it("떨어져 있어도 충분히 크면(큰 덩어리의 5% 이상) 남긴다 — 두 접시처럼", () => {
    const l = new Uint8Array(W * H * 4);
    put(l, 2, 2, 21, 21);
    put(l, 28, 2, 35, 9); // 64칸 = 16%
    const out = dropSpecks(l, W, H, 0.05);
    expect(a(out, 30, 5)).toBe(255);
  });
});

/**
 * P-004 (B) 물체를 옮긴 뒤 원래 자리에 윤곽(유리 같은 그릇 모양)이 남는 현상 (실제 사이트 담솥한상 공깃밥):
 * 지우개 모델(fal-ai/bria/eraser)의 mask_type 기본값은 "manual"(붓으로 대충 칠한 마스크)인데, 우리 마스크는 SAM 이 만든 것 →
 * 문서대로 "automatic" (fal.ai/models/fal-ai/bria/eraser/api: "'automatic' mask type should be used when mask had been generated by an algorithm like 'SAM'").
 */
describe("지우개 모델에 보내는 값", () => {
  it("SAM 마스크라 mask_type automatic", () => {
    expect(eraserInput("https://x/img.jpg", "https://x/mask.png")).toEqual({ image_url: "https://x/img.jpg", mask_url: "https://x/mask.png", mask_type: "automatic" });
  });
});

/**
 * P-004 다운로드 합성: "인쇄용 고화질"이 사진을 2배로 키우는 모델은 JPEG 만 돌려줘서 누끼 층(투명 WebP)이 네모 상자가 됐다 (계산 재현: 검은 네모).
 * 투명한 층은 투명한 곳을 가장자리 색으로 채워 키운 뒤 알파를 다시 붙인다 — 채울 색 = 물건 가장자리 픽셀들의 평균 (검은색으로 채우면 가장자리가 어두워짐).
 */
describe("투명 층 가장자리 색", () => {
  it("투명한 곳과 맞닿은 불투명 픽셀들의 평균", () => {
    const W = 6, H = 6;
    const l = new Uint8Array(W * H * 4);
    // 가운데 4×4 불투명: 테두리는 (200,100,0), 안쪽 2×2 는 (0,0,255)
    for (let y = 1; y <= 4; y++) for (let x = 1; x <= 4; x++) l.set(x === 1 || x === 4 || y === 1 || y === 4 ? [200, 100, 0, 255] : [0, 0, 255, 255], (y * W + x) * 4);
    expect(edgeColor(l, W, H)).toEqual({ r: 200, g: 100, b: 0 });
  });
  it("불투명 픽셀이 없으면 회색", () => {
    expect(edgeColor(new Uint8Array(4 * 4 * 4), 4, 4)).toEqual({ r: 128, g: 128, b: 128 });
  });
});
