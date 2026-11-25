"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { PrintObject } from "./PrintObject";
import { OUT } from "./outputs";
import { canHover, clamp, easeInOut, useInView, useReducedMotion } from "./motion";

/**
 * 새 첫 화면 (2026-11-17, Trek 의 "제품을 실물로 띄우기"를 밝게. 기법 출처 docs/design/landing-references.md).
 * - 결과물 3장이 원을 도는 회전목마: 앞(0°) · 뒤 오른쪽(+120°) · 뒤 왼쪽(-120°). 4.2초마다 한 칸 돌아 오른쪽 장이 앞으로 오고,
 *   뒤 왼쪽 장은 뒤로 크게 돌아 오른쪽으로 간다 (앞 장을 뚫고 지나가지 않게 원 위에서 움직임).
 * - 앞에 온 결과물에 맞춰 뒤 배경(흐리게 깐 그림)이 서서히 바뀐다.
 *   (맥락 쪽지 알약 "시안 4장 중 1번" 등은 2026-11-17 사용자 지시로 없앰: "둥근 알약 형태의 텍스트를 아예 없애")
 * - 마우스를 올리면 결과물이 그쪽으로 기울고 반짝임 층이 미끄러진다. 올려 둔 동안은 돌지 않는다.
 * - 화면 밖·탭이 안 보일 때는 멈추고, 움직임 줄이기 설정이면 처음 장면 그대로 멈춰 있다.
 * 왼쪽 글(제목·입력창)은 서버가 그려 children 으로 받는다.
 */

// 세 장 모두 지금 엔진의 결과물 (2026-11-20 사용자 "회전목마 앞장도 최신 걸로" · "나머지 두 장도"): 매거진 커버 유자 에이드 · 듀오톤 네일 · 컬러 블록 피부관리.
// 그 전 = 콜라주 생딸기 라떼 + 라온 에스테틱 분홍·먹색 포스터, 처음 = 흰 바탕 포스터 trend_clean
const CARDS = [{ out: OUT.foodBleed }, { out: OUT.cafeCover }, { out: OUT.fitnessList }];
const STEP = 360 / CARDS.length;
const HOLD_MS = 4200;
const TURN_MS = 1100;

/** 원 위 각도(도) → 자리. 앞 0 · 오른쪽 +120 · 왼쪽 -120 · 정반대 180 */
function placeAt(theta: number, tiltX: number, tiltY: number): { transform: string; zIndex: number; opacity: number } {
  const t = (theta * Math.PI) / 180;
  const s = Math.sin(t);
  const c = Math.cos(t);
  const x = s * 62;
  const z = (c - 1) * 150;
  const y = (1 - c) * 8;
  const ry = -s * 26 + tiltY;
  const rz = -2 + s * 7;
  const away = Math.abs((((theta % 360) + 360) % 360) - 180); // 정반대(180°)에서 떨어진 정도: 앞이면 180, 정반대면 0
  return {
    transform: `translate(-50%, -50%) rotateX(${tiltX.toFixed(2)}deg) translate3d(${x.toFixed(2)}%, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`,
    zIndex: Math.round((c + 1) * 10),
    opacity: away < 60 ? 0.7 + (away / 60) * 0.3 : 1,
  };
}

/** 지금 앞에 가장 가까운 결과물 번호 */
const frontOf = (rot: number) => ((Math.round(-rot / STEP) % CARDS.length) + CARDS.length) % CARDS.length;

/** 서버·첫 그림의 자리 (React 가 다시 그려도 바뀌지 않게 한 번만 만든다. 그 뒤로는 움직임 코드가 직접 옮긴다) */
const FIRST: CSSProperties[] = CARDS.map((_, i) => placeAt(i * STEP, 0, 0));

export function HeroScene({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const visible = useInView(stage);
  const reduced = useReducedMotion();
  const [front, setFront] = useState(0);
  const st = useRef({ rot: 0, from: 0, to: 0, t0: 0, turning: false, tx: 0, ty: 0, goalX: 0, goalY: 0, sheen: 70, raf: 0, hover: false, front: 0 });

  // 한 프레임: 돌기와 기울이기를 따라잡을 때까지만 돈다 (다 따라잡으면 멈춘다)
  function frame(now: number) {
    const s = st.current;
    let busy = false;
    if (s.turning) {
      const k = clamp((now - s.t0) / TURN_MS);
      s.rot = s.from + (s.to - s.from) * easeInOut(k);
      if (k >= 1) s.turning = false;
      else busy = true;
    }
    s.tx += (s.goalX - s.tx) * 0.12;
    s.ty += (s.goalY - s.ty) * 0.12;
    if (Math.abs(s.goalX - s.tx) > 0.02 || Math.abs(s.goalY - s.ty) > 0.02) busy = true;
    cards.current.forEach((el, i) => {
      if (!el) return;
      const p = placeAt(i * STEP + s.rot, s.tx, s.ty);
      el.style.transform = p.transform;
      el.style.zIndex = String(p.zIndex);
      el.style.opacity = String(p.opacity);
    });
    stage.current?.style.setProperty("--sheen", `${(70 - s.ty * 4).toFixed(1)}%`);
    // 새 결과물이 원의 절반을 넘어 앞에 더 가까워지는 순간 뒤 배경을 바꾼다 (돌기 시작할 때 바꾸면 그림과 배경이 어긋나 보임)
    const now0 = frontOf(s.rot);
    if (now0 !== s.front) {
      s.front = now0;
      setFront(now0);
    }
    s.raf = busy ? requestAnimationFrame(frame) : 0;
  }
  function kick() {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(frame);
  }

  // 돌기: 화면 안 · 탭이 보임 · 마우스를 안 올림 · 움직임 줄이기 아님일 때만
  useEffect(() => {
    if (reduced || !visible) return;
    const id = window.setInterval(() => {
      const s = st.current;
      if (document.hidden || s.hover || s.turning) return;
      s.from = s.rot;
      s.to = s.rot - STEP;
      s.t0 = performance.now();
      s.turning = true;
      kick();
    }, HOLD_MS + TURN_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kick 은 ref 만 쓴다
  }, [reduced, visible]);

  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);

  function move(e: PointerEvent<HTMLDivElement>) {
    if (reduced || !canHover()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width) - 0.5;
    const py = clamp((e.clientY - r.top) / r.height) - 0.5;
    st.current.hover = true;
    st.current.goalY = px * 14;
    st.current.goalX = -py * 10;
    kick();
  }
  function leave() {
    st.current.hover = false;
    st.current.goalX = 0;
    st.current.goalY = 0;
    kick();
  }

  return (
    <section className="relative isolate -mt-20 overflow-hidden px-5 pb-8 pt-32 md:pb-16 md:pt-40">
      {/* 뒤 배경: 앞에 온 결과물을 크게 흐리게 옅게, 바뀔 때 서서히 (DESIGN.md 사진 위 덮개 예외) */}
      {CARDS.map((x, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- 배경 장식
        <img
          key={x.out.src}
          src={x.out.src}
          alt=""
          aria-hidden
          className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover blur-3xl saturate-150 transition-opacity duration-1000 ease-out"
          style={{ opacity: i === front ? 0.3 : 0 }}
        />
      ))}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-white/30 via-white/60 to-white" />
      <div className="mx-auto grid max-w-[1120px] items-center gap-12 md:grid-cols-2">
        {/* min-w-0: 칸이 글 길이만큼 넓어져 휴대폰에서 입력창 버튼이 화면 밖으로 잘렸음 (2026-11-25 P-001 #1, 버튼 끝 386px > 375px) */}
        <div className="min-w-0">{children}</div>
        <div ref={stage} onPointerMove={move} onPointerLeave={leave} className="relative h-[400px] md:h-[560px]" style={{ perspective: "1600px" }}>
          {CARDS.map((x, i) => (
            <PrintObject
              key={x.out.src}
              ref={(el) => {
                cards.current[i] = el;
              }}
              out={x.out}
              eager={i === 0}
              className="absolute left-1/2 top-1/2 w-[200px] will-change-transform md:w-[300px]"
              style={FIRST[i]}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
