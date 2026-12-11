import type { CustomerLook } from "./fullEngine";

/**
 * 레퍼런스 그림이 아직 없는 디자인의 짜임 그림 (가는 선, 주문서 "오픈 예정" 그림과 같은 방식).
 * 2026-11-20 새 디자인(풀 사진·컬러 블록·미니멀)을 만들었지만 그날 그림 시험 횟수를 다 써 실제 결과를 못 그렸다 → 배포 뒤 실제 결과로 바꾼다.
 */
export function LookSketch({
  look,
  wide = false,
}: {
  look: CustomerLook;
  /** 웹 광고배너(가로 16:9) 짜임: 왼쪽 글 무리 + 오른쪽에 그 기법 그림 (P-019, 그리는 쪽 16:9 규칙 "상품과 글을 옆으로 나란히") */ wide?: boolean;
}) {
  const line = "stroke-current text-faint";
  const motif = (
    <>
      {look === "bleed" && (
        <>
          {/* 사진이 화면 가득: 탁자 선 · 접시 · 위쪽 글 */}
          <path d="M2 62h76" className={line} />
          <ellipse cx="40" cy="70" rx="22" ry="8" className={line} />
          <path d="M24 66c4-10 28-10 32 0" className={line} />
          <path d="M14 14h22M14 21h40M14 27h30M14 33h18" className={line} strokeWidth="2" />
        </>
      )}
      {look === "block" && (
        <>
          {/* 큰 원 + 원 밖으로 튀어나온 상품 · 왼쪽 위 굵은 제목 */}
          <circle cx="46" cy="62" r="22" className={line} />
          <path d="M40 36h14l-2 50H42z" className={line} />
          <path d="M10 12h34M10 20h28" className={line} strokeWidth="4" />
          <rect x="10" y="86" width="20" height="6" rx="3" className={line} />
        </>
      )}
      {look === "darktable" && (
        <>
          {/* 어두운 바탕(빗금) · 위 큰 붓글씨 제목 · 아래 45도 그릇이 바닥에 살짝 잘림 · 작은 네모 가격표 · 김 */}
          <path d="M6 30l8-8M6 44l22-22M60 30l14-14M66 96l8-8" className={line} strokeWidth="0.6" />
          <path
            d="M12 14c6-3 12 2 18-1s10 1 16-1M14 23c6-2 10 1 16 0"
            className={line}
            strokeWidth="2.6"
          />
          <path d="M10 82c0 10 60 10 60 0" className={line} />
          <ellipse cx="40" cy="82" rx="30" ry="8" className={line} />
          <path d="M34 64c-3-4 3-6 0-10M44 66c-3-4 3-6 0-10" className={line} strokeWidth="0.8" />
          <rect x="60" y="56" width="12" height="10" className={line} />
        </>
      )}
      {look === "callout" && (
        <>
          {/* 위 제목 · 위에서 본 상차림(큰 접시 + 작은 접시) · 가는 선 + 점 라벨 */}
          <path d="M10 10h40M10 16h24" className={line} strokeWidth="2.4" />
          <circle cx="40" cy="58" r="16" className={line} />
          <circle cx="20" cy="38" r="6" className={line} />
          <circle cx="62" cy="80" r="7" className={line} />
          <path
            d="M40 58L66 36M20 38L8 52M62 80L74 92M28 72L10 86"
            className={line}
            strokeWidth="0.7"
          />
          <circle cx="40" cy="58" r="1.5" className="fill-current text-faint" />
          <circle cx="20" cy="38" r="1.5" className="fill-current text-faint" />
          <circle cx="62" cy="80" r="1.5" className="fill-current text-faint" />
          <path d="M64 32h12M4 54h10M66 94h10M4 88h10" className={line} strokeWidth="1.8" />
        </>
      )}
      {look === "minimal" && (
        <>
          {/* 넓은 여백 · 가운데 작은 상품 · 가는 줄 */}
          <rect x="32" y="22" width="16" height="20" rx="2" className={line} />
          <path d="M30 56h20" className={line} />
          <path d="M34 62h12M36 67h8" className={line} />
          <path d="M36 88h8" className={line} />
        </>
      )}
      {look === "arch" && (
        <>
          {/* 아치 틀 + 같은 중심의 가는 바깥 아치 · 틀 안 아래 탁자 · 상품 · 테두리에 걸친 가격 */}
          <path d="M24 88V54a16 16 0 0 1 32 0v34" className={line} />
          <path d="M20.5 88V54a19.5 19.5 0 0 1 39 0v34" className={line} strokeWidth="0.7" />
          <path d="M24 78h32" className={line} />
          <rect x="35" y="62" width="10" height="16" rx="1.5" className={line} />
          <circle cx="56" cy="76" r="5" className={line} />
          <path d="M28 16h24M32 23h16M36 94h8" className={line} />
        </>
      )}
      {look === "halves" && (
        <>
          {/* 위 60% 사진 · 아래 40% 글 판 · 경계에 걸친 상품 */}
          <path d="M2 62h76" className={line} />
          <rect x="32" y="26" width="16" height="40" rx="2" className={line} />
          <path d="M10 72h18M10 79h36M10 85h24" className={line} strokeWidth="2" />
          <rect x="10" y="89" width="14" height="5" rx="2.5" className={line} />
        </>
      )}
      {look === "bento" && (
        <>
          {/* 큰 칸 하나 + 작은 칸들 (간격·모서리 같게) */}
          <path d="M8 9h22" className={line} strokeWidth="2" />
          <rect x="8" y="15" width="31" height="44" rx="4" className={line} />
          <rect x="42" y="15" width="30" height="20" rx="4" className={line} />
          <rect x="42" y="38" width="13" height="21" rx="4" className={line} />
          <rect x="58" y="38" width="14" height="21" rx="4" className={line} />
          <rect x="8" y="62" width="31" height="29" rx="4" className={line} />
          <rect x="42" y="62" width="30" height="29" rx="4" className={line} />
          <rect x="17" y="27" width="13" height="24" rx="2" className={line} />
        </>
      )}
      {look === "sticker" && (
        <>
          {/* 굵은 제목 · 상품 · 별 배지 · 둘레 글자 원 배지 · 알약 스티커 */}
          <path d="M10 12h34M10 21h26" className={line} strokeWidth="4" />
          <rect x="32" y="40" width="16" height="38" rx="2" className={line} />
          <path
            d="M20 47l2.5 5 5-2-2 5 5 2.5-5 2.5 2 5-5-2-2.5 5-2.5-5-5 2 2-5-5-2.5 5-2.5-2-5 5 2z"
            className={line}
          />
          <circle cx="60" cy="48" r="9" className={line} />
          <circle cx="60" cy="48" r="5.5" className={line} strokeWidth="0.7" />
          <rect
            x="46"
            y="80"
            width="24"
            height="7"
            rx="3.5"
            className={line}
            transform="rotate(-8 58 83)"
          />
        </>
      )}
      {look === "annotate" && (
        <>
          {/* 형광펜 제목 · 상품 · 손글씨 메모와 화살표 · 가격 동그라미 */}
          <path d="M12 14h44" className={line} strokeWidth="2" />
          <path d="M34 17h22" className={line} strokeWidth="3.5" opacity="0.5" />
          <rect x="30" y="34" width="20" height="34" rx="2" className={line} />
          <path d="M8 40h12M60 50h12" className={line} />
          <path d="M14 44c2 6 7 9 14 9M27 51l2 2-3 1" className={line} />
          <path d="M64 54c-2 5-6 8-12 9M53 61l-2 2 3 1" className={line} />
          <path d="M47 84c0-5 18-5 18 0s-18 5-18 0c0-3 4-4 7-4" className={line} />
        </>
      )}
      {look === "duotone" && (
        <>
          {/* 두 색 사진(빗금) · 큰 제목 · 흰 가격 */}
          <path
            d="M2 40L40 2M2 64L64 2M2 88L78 12M14 98L78 34M38 98L78 58"
            className={line}
            strokeWidth="0.6"
          />
          <path d="M10 16h40M10 26h30" className={line} strokeWidth="5" />
          <rect x="32" y="42" width="16" height="36" rx="2" className={line} />
          <path d="M10 88h18" className={line} strokeWidth="4" />
        </>
      )}
      {look === "receipt" && (
        <>
          {/* 기울인 영수증(아래 지그재그) · 점선 · 바코드 · 옆 상품 */}
          <g transform="rotate(-4 30 50)">
            <path
              d="M10 12h38v66l-3.8 3-3.8-3-3.8 3-3.8-3-3.8 3-3.8-3-3.8 3-3.8-3-3.8 3-3.8-3z"
              className={line}
            />
            <path d="M20 20h18M24 25h10" className={line} />
            <path d="M14 31h30M14 56h30" className={line} strokeDasharray="2 2" />
            <path d="M14 37h30M14 43h18M14 48h22" className={line} />
            <path
              d="M17 62v8M19 62v8M22 62v8M23.5 62v8M27 62v8M30 62v8M31.5 62v8M35 62v8M38 62v8M40 62v8"
              className={line}
              strokeWidth="0.8"
            />
          </g>
          <rect x="56" y="30" width="14" height="32" rx="2" className={line} />
        </>
      )}
      {look === "pattern" && (
        <>
          {/* 반 칸씩 밀린 작은 상품 무늬 · 가운데 흰 카드 */}
          {[8, 26, 44, 62].flatMap((x) =>
            [10, 30, 50, 70, 90].map((y, r) => (
              <circle
                key={`${x}-${y}`}
                cx={x + (r % 2) * 9}
                cy={y}
                r="3"
                className={line}
                strokeWidth="0.8"
              />
            )),
          )}
          <rect
            x="16"
            y="22"
            width="48"
            height="58"
            rx="5"
            className={line}
            fill="var(--color-subtle)"
          />
          <path d="M30 32h20M26 39h28" className={line} />
          <circle cx="40" cy="56" r="8" className={line} />
          <path d="M34 72h12" className={line} />
        </>
      )}
      {look === "retro" && (
        <>
          {/* 두 줄 테두리 · 위아래 단색 면 · 각진 그림자 · 세로쓰기 상자 · 기울인 도장 가격 */}
          <rect x="6" y="6" width="68" height="88" className={line} strokeWidth="0.7" />
          <path d="M6 64h68" className={line} />
          <path d="M48 64l20-20v20z" className={line} strokeWidth="0.8" />
          <rect
            x="32"
            y="34"
            width="16"
            height="40"
            rx="2"
            className={line}
            fill="var(--color-subtle)"
          />
          <path d="M18 14h44M30 21h20" className={line} strokeWidth="3" />
          <rect x="12" y="38" width="9" height="30" className={line} strokeWidth="0.8" />
          <path d="M16.5 42v22" className={line} strokeWidth="1.6" strokeDasharray="3 2" />
          <ellipse cx="60" cy="40" rx="10" ry="6" className={line} transform="rotate(-15 60 40)" />
          <path d="M24 86h32" className={line} strokeWidth="0.8" />
        </>
      )}
      {look === "studio" && (
        <>
          {/* 화면 밖으로 잘리는 큰 배경 글자 + 그 앞의 누끼 상품 · 왼쪽 위 글 덩어리 */}
          <path
            d="M-2 40h14v30H-2M16 40h14v30M16 55h14M34 40v30h14M52 40h14l-7 30h0M70 40h12v30"
            className={line}
            strokeWidth="1"
          />
          <rect
            x="30"
            y="50"
            width="20"
            height="38"
            rx="3"
            className={line}
            fill="var(--color-subtle)"
          />
          <path d="M10 12h10M10 19h30M10 26h22" className={line} strokeWidth="2" />
        </>
      )}
      {(look === "free" || look === "now" || look === "real") && (
        <path d="M20 30h40M20 38h28" className={line} />
      )}
      {/* 2026-11-22 레퍼런스 기법 (docs/design/reference-techniques.md) */}
      {look === "macro" && (
        <>
          {/* 화면 가득 질감 접사 (물결 결) · 구석에 작은 글 */}
          <path
            d="M2 30c12-6 24 6 38 0s26-6 38 0M2 44c12-6 24 6 38 0s26-6 38 0M2 58c12-6 24 6 38 0s26-6 38 0M2 72c12-6 24 6 38 0s26-6 38 0"
            className={line}
            strokeWidth="0.8"
          />
          <circle cx="46" cy="50" r="6" className={line} />
          <path d="M10 84h22M10 90h14" className={line} strokeWidth="1.6" />
        </>
      )}
      {look === "bodycrop" && (
        <>
          {/* 화면 끝에 잘린 손·어깨 선 · 넓은 여백의 작은 글 */}
          <path d="M78 34c-14 4-24 14-30 30s-6 26-6 34M78 50c-8 4-14 12-16 24" className={line} />
          <path d="M44 60c-6-2-10 0-12 4" className={line} />
          <path d="M10 14h26M10 21h18M10 80h20" className={line} strokeWidth="1.6" />
        </>
      )}
      {look === "triptych" && (
        <>
          {/* 세로 세 칸: 사진 · 색면(글) · 사진 */}
          <path d="M27 2v96M53 2v96" className={line} />
          <circle cx="14" cy="50" r="8" className={line} />
          <rect x="60" y="40" width="12" height="22" rx="2" className={line} />
          <path d="M32 40h16M34 47h12M32 58h16" className={line} strokeWidth="1.6" />
        </>
      )}
      {look === "mono" && (
        <>
          {/* 흑백 사진(빗금) · 색 한 가지 막대 */}
          <rect x="8" y="10" width="64" height="58" className={line} />
          <path
            d="M8 30l20-20M8 50l40-40M18 68l54-54M38 68l34-34"
            className={line}
            strokeWidth="0.6"
          />
          <rect x="8" y="74" width="40" height="7" className={line} strokeWidth="2" />
          <path d="M8 88h26" className={line} />
        </>
      )}
      {look === "serif" && (
        <>
          {/* 위를 가로지르는 큰 세리프 단어 · 아래 사진 · 작은 한글 */}
          <path
            d="M8 12v12M8 12h8M8 18h6M22 12v12h8M34 12v12M34 12c6 0 6 6 0 6M34 18l6 6M44 12v12M52 12v12h8M64 12v12M64 12h8M64 18h6"
            className={line}
            strokeWidth="1"
          />
          <rect x="14" y="32" width="52" height="44" rx="1" className={line} />
          <path d="M28 84h24M32 90h16" className={line} strokeWidth="0.8" />
        </>
      )}
      {look === "glyph" && (
        <>
          {/* 화면 절반이 넘는 한 글자 + 겹친 사진 */}
          <path d="M14 16h30v22H14zM14 50h52M40 50v34M14 84h52" className={line} strokeWidth="4" />
          <circle cx="56" cy="34" r="12" className={line} fill="var(--color-subtle)" />
        </>
      )}
      {look === "brushv" && (
        <>
          {/* 한쪽 세로 붓글씨 기둥 · 45도 그릇 */}
          <path
            d="M14 10c2 6-2 10 0 16M14 32c2 6-2 10 0 16M14 54c2 6-2 10 0 16"
            className={line}
            strokeWidth="3.2"
          />
          <ellipse cx="50" cy="62" rx="22" ry="8" className={line} />
          <path d="M28 62c0 12 44 12 44 0" className={line} />
          <rect x="30" y="80" width="18" height="6" className={line} />
        </>
      )}
      {look === "riso" && (
        <>
          {/* 평면 그림(어긋난 두 판) · 망점 */}
          <circle cx="38" cy="50" r="18" className={line} />
          <circle cx="42" cy="47" r="18" className={line} strokeDasharray="1.5 2" />
          {[18, 24, 30].map((x) => (
            <circle key={x} cx={x} cy="82" r="1.2" className="fill-current text-faint" />
          ))}
          <path d="M12 14h36M12 21h24" className={line} strokeWidth="2.4" />
        </>
      )}
      {look === "diner" && (
        <>
          {/* 굵은 가로 띠 · 체크 띠 · 둥근 굵은 글자 · 누끼 상품 */}
          <path d="M2 30h76M2 40h76M2 70h76" className={line} strokeWidth="1.6" />
          {[2, 14, 26, 38, 50, 62].map((x) => (
            <rect key={x} x={x} y="70" width="6" height="6" className={line} strokeWidth="0.6" />
          ))}
          <path d="M12 16h56" className={line} strokeWidth="5" strokeLinecap="round" />
          <rect
            x="28"
            y="44"
            width="24"
            height="32"
            rx="6"
            className={line}
            fill="var(--color-subtle)"
          />
        </>
      )}
      {look === "popcollage" && (
        <>
          {/* 비틀어 겹친 누끼 여러 장 · 원색 도형 */}
          <rect
            x="14"
            y="36"
            width="22"
            height="28"
            rx="3"
            className={line}
            transform="rotate(-12 25 50)"
          />
          <rect
            x="38"
            y="44"
            width="24"
            height="30"
            rx="3"
            className={line}
            transform="rotate(10 50 59)"
          />
          <rect
            x="30"
            y="58"
            width="18"
            height="22"
            rx="3"
            className={line}
            transform="rotate(-4 39 69)"
          />
          <circle cx="64" cy="26" r="7" className={line} />
          <path d="M8 88c4-4 8 4 12 0s8 4 12 0" className={line} />
          <path d="M12 14h34" className={line} strokeWidth="3" />
        </>
      )}
      {look === "scrapbook" && (
        <>
          {/* 테이프로 붙인 인화 사진 둘 · 좁은 굵은 제목 */}
          <rect
            x="10"
            y="28"
            width="30"
            height="34"
            className={line}
            transform="rotate(-6 25 45)"
          />
          <rect x="40" y="40" width="30" height="34" className={line} transform="rotate(5 55 57)" />
          <path d="M18 26l12 2M48 38l12 -1" className={line} strokeWidth="3" />
          <path d="M12 12h40" className={line} strokeWidth="3" />
          <path d="M14 86h28" className={line} />
        </>
      )}
      {look === "datebig" && (
        <>
          {/* 배경 사진 한 장 · 그 위 가장 큰 날짜 숫자 */}
          <rect x="2" y="2" width="76" height="96" rx="2" className={line} strokeDasharray="3 3" />
          <path d="M14 22h12v40M10 62h20M36 22h18l-14 40" className={line} strokeWidth="3.4" />
          <path d="M14 74h30M14 82h22" className={line} strokeWidth="1.4" />
        </>
      )}
      {look === "promohero" && (
        <>
          {/* 큰 제목 앞에 선 사람 · 가격 블록 · 혜택 칸 넷 · 연락처 띠 */}
          <path d="M8 12h64M8 22h64M8 32h50" className={line} strokeWidth="5" />
          <path d="M40 14a7 7 0 0 1 0 14 7 7 0 0 1 0-14M28 58c2-16 22-16 24 0" className={line} />
          <path d="M10 64h26M10 72h40" className={line} strokeWidth="2.4" />
          {[8, 26, 44, 62].map((x) => (
            <rect key={x} x={x} y="78" width="12" height="8" rx="1.5" className={line} />
          ))}
          <rect x="2" y="90" width="76" height="8" className={line} />
        </>
      )}
      {look === "promolist" && (
        <>
          {/* 모델 · 굵은 제목 + 체크 · 진한 띠 · 알약 가격 줄 · 연락처 띠 */}
          <path d="M18 10a9 9 0 0 1 0 18 9 9 0 0 1 0-18M6 44c3-12 21-12 24 0" className={line} />
          <path d="M38 12h34M38 20h28" className={line} strokeWidth="3" />
          <path
            d="M38 30h3v3h-3zM38 37h3v3h-3zM44 31h22M44 38h18"
            className={line}
            strokeWidth="1"
          />
          <rect x="2" y="48" width="76" height="8" className={line} />
          {[60, 70, 80].map((y) => (
            <rect key={y} x="8" y={y} width="64" height="7" rx="3.5" className={line} />
          ))}
          <rect x="2" y="90" width="76" height="8" className={line} />
        </>
      )}
      {look === "promoband" && (
        <>
          {/* 위 2/3 사진 · 세 줄 큰 제목(가운데 줄 색 상자) · 아래 진한 띠 */}
          <rect x="2" y="2" width="76" height="64" className={line} strokeDasharray="3 3" />
          <path d="M16 36h48M16 56h48" className={line} strokeWidth="4" />
          <rect x="14" y="41" width="52" height="10" className={line} />
          <rect x="2" y="68" width="76" height="30" className={line} />
          <path d="M12 76h44M12 88h56" className={line} strokeWidth="1.6" />
        </>
      )}
      {look === "estcard" && (
        <>
          {/* 위 인물 + 큰 명조 제목 · 아래 가격 줄 셋 */}
          <path
            d="M52 8a11 11 0 0 1 0 22 11 11 0 0 1 0-22M36 48c3-14 29-14 32 0"
            className={line}
          />
          <path d="M8 16h26M8 26h20" className={line} strokeWidth="2.4" />
          <path d="M2 50h76" className={line} />
          {[56, 67, 78].map((y) => (
            <rect key={y} x="8" y={y} width="64" height="8" rx="1" className={line} />
          ))}
          <path d="M24 93h32" className={line} strokeWidth="1.4" />
        </>
      )}
      {look === "estface" && (
        <>
          {/* 화면 가득 얼굴 일부 · 살결 위 큰 제목 */}
          <path d="M2 20c20-14 52-10 62 18 6 18 2 40-14 58" className={line} />
          <path d="M26 40c5 4 13 4 18 0M36 70c5 3 11 3 15 0" className={line} />
          <path d="M8 60h22M8 70h16" className={line} strokeWidth="3" />
          <path d="M8 88h18" className={line} />
        </>
      )}
      {look === "estprice" && (
        <>
          {/* 왼쪽 제목 · 가는 줄 가격표 · 오른쪽 좁은 인물 사진 */}
          <rect x="54" y="2" width="24" height="96" className={line} strokeDasharray="3 3" />
          <path d="M60 30c6 2 12 2 16 0M62 56c5 3 9 3 14 0" className={line} />
          <path d="M8 14h30" className={line} strokeWidth="3" />
          {[32, 44, 56, 68].map((y) => (
            <path
              key={y}
              d={`M8 ${y}h18M38 ${y}h10M8 ${y + 6}h40`}
              className={line}
              strokeWidth="0.9"
            />
          ))}
          <path d="M8 90h16" className={line} />
        </>
      )}
      {look === "eststill" && (
        <>
          {/* 위 넓은 여백과 제목 · 아래 그릇과 꽃 */}
          <path d="M22 16h36M28 26h24" className={line} strokeWidth="2.4" />
          <path d="M18 70c2 18 34 18 36 0zM14 70h44" className={line} />
          <path d="M58 60c0-8 8-8 8 0s-8 8-8 0M62 66v14" className={line} />
          <path d="M2 88h76" className={line} strokeWidth="0.8" />
        </>
      )}
      {look === "estcare" && (
        <>
          {/* 누운 손님과 두 손 · 위 제목 · 아래 얇은 줄 */}
          <path d="M12 14h48M12 24h34" className={line} strokeWidth="2.4" />
          <path
            d="M18 56c2-12 24-14 30-2 6 2 14 4 22 12M44 46c4-6 10-8 16-8M24 46c-4-5-8-6-14-6"
            className={line}
          />
          <path d="M2 68h76" className={line} />
          {[74, 83].map((y) => (
            <rect key={y} x="10" y={y} width="60" height="6" rx="3" className={line} />
          ))}
        </>
      )}
      {look === "estquiet" && (
        <>
          {/* 흐린 꽃잎 · 가운데 제목 하나 · 날짜 알약 */}
          <path
            d="M40 92C20 70 20 34 40 12c20 22 20 58 0 80"
            className={line}
            strokeWidth="0.7"
            strokeDasharray="2 3"
          />
          <path d="M18 46h44" className={line} strokeWidth="3.2" />
          <rect x="28" y="56" width="24" height="7" rx="3.5" className={line} />
          <path d="M32 90h16" className={line} />
        </>
      )}
      {look === "infopanel" && (
        <>
          {/* 오른쪽 주인공 · 왼쪽 큰 제목 · 아래 둥근 정보 패널 둘 · 맨 아래 연락처 띠 */}
          <path
            d="M58 8a12 12 0 0 1 0 24 12 12 0 0 1 0-24M46 52c2-10 22-10 24 0"
            className={line}
          />
          <path d="M8 14h28M8 22h34M8 30h22" className={line} strokeWidth="2.4" />
          <rect x="6" y="58" width="32" height="26" rx="3" className={line} />
          <rect x="42" y="58" width="32" height="26" rx="3" className={line} />
          <path
            d="M10 66h24M10 72h24M10 78h24M46 66h22M46 72h22M46 78h22"
            className={line}
            strokeWidth="1"
          />
          <path d="M8 92h18M50 92h22" className={line} strokeWidth="1.4" />
        </>
      )}
      {/* 의료 디자인 (2026-11-20 P-029): 제목 · 내용 · 아래 기관 띠가 공통 */}
      {look.startsWith("med") && <rect x="2" y="86" width="76" height="12" className={line} />}
      {look.startsWith("med") && <path d="M12 12h16M12 20h44" className={line} strokeWidth="2" />}
      {look === "medgrid" && (
        <>
          {/* 흰 판 위 진료 시간 줄 */}
          <rect x="10" y="32" width="60" height="48" rx="3" className={line} />
          <path
            d="M16 44h14M48 44h16M16 56h14M48 56h16M16 68h14M48 68h16M16 50h48M16 62h48"
            className={line}
          />
        </>
      )}
      {look === "medchart" && (
        <>
          {/* 큰 제목 세 줄 + 가장자리에 걸친 큰 도형 */}
          <path d="M12 30h44M12 38h34" className={line} strokeWidth="4" />
          <circle cx="66" cy="66" r="18" className={line} />
          <path d="M12 56h26M12 64h30M12 72h22" className={line} />
        </>
      )}
      {look === "mednotice" && (
        <>
          {/* 흰 날짜 카드 둘 */}
          {[12, 42].map((x) => (
            <g key={x}>
              <rect x={x} y="32" width="26" height="26" rx="2" className={line} />
              <path d={`M${x + 8} 38h10M${x + 7} 48h12`} className={line} strokeWidth="2.4" />
            </g>
          ))}
          <path d="M12 66h56M20 74h40" className={line} />
        </>
      )}
      {look === "medclean" && (
        <>
          {/* 잎 그림자 벽 + 유리 카드 하나 */}
          <path d="M54 10c8 4 12 12 12 20M60 8c0 8 6 14 12 16" className={line} />
          <rect x="14" y="42" width="52" height="32" rx="4" className={line} />
          <path d="M24 52h32M28 60h24M26 67h28" className={line} />
        </>
      )}
      {look === "medmodel" && (
        <>
          {/* 위 큰 제목 · 오른쪽 아래 큰 인물 사진 · 왼쪽 아래 안내 줄 */}
          <path d="M10 18h44M10 27h30" className={line} strokeWidth="3.4" />
          <circle cx="56" cy="50" r="11" className={line} />
          <path d="M34 92c0-18 9-27 22-27s20 9 22 27" className={line} />
          <path d="M10 70h16M10 78h12" className={line} />
        </>
      )}
      {look === "medface" && (
        <>
          {/* 오른쪽 큰 얼굴 · 왼쪽 부위 줄과 이음선 · 아래 큰 시술 이름 */}
          <path d="M44 20c12-10 28-2 28 16 0 16-8 28-18 28s-16-12-16-24" className={line} />
          <path d="M10 30h12M22 30h22M10 40h12M22 40h20M10 50h12M22 50h24" className={line} />
          <path d="M10 76h58M10 86h40" className={line} strokeWidth="4" />
        </>
      )}
      {look === "medframe" && (
        <>
          {/* 두 색 면 위 세로 사진 · 위 큰 시술 이름 · 아래 안내 줄 */}
          <path d="M48 8v84" className={line} />
          <path d="M10 18h40M10 28h28" className={line} strokeWidth="4" />
          <rect x="24" y="34" width="44" height="36" className={line} />
          <path d="M10 78h26M10 86h20" className={line} />
        </>
      )}
      {look === "medprofile" && (
        <>
          {/* 오른쪽 인물 컷아웃 + 대각선 판 · 왼쪽 체크 목록 */}
          <path d="M44 26l34 0v60H34z" className={line} />
          <circle cx="58" cy="44" r="8" className={line} />
          <path d="M46 86c0-14 6-22 12-22s12 8 12 22" className={line} />
          <path
            d="M12 40l2 2 4-4M20 40h10M12 50l2 2 4-4M20 50h12M12 60l2 2 4-4M20 60h8"
            className={line}
          />
        </>
      )}
    </>
  );
  // 웹배너 틀 (P-027, 16:9 전용): 자기 가로 짜임을 그대로 (왼쪽 글 무리 + 기법 그림 판 대신)
  if (look.startsWith("wb"))
    return (
      <span className="flex aspect-video w-full items-center justify-center bg-subtle" aria-hidden>
        <svg viewBox="0 0 160 90" className="h-[82%] w-auto" fill="none" strokeWidth="1.4">
          <rect x="2" y="2" width="156" height="86" rx="2" className={line} />
          {look === "wbside" && (
            <>
              {/* 왼쪽 글 묶음(알약 머리글 · 큰 제목 · 작은 줄 · 기간 알약) · 제목 옆 원 배지 · 오른쪽 큰 상품이 위 가장자리를 뚫고 나감 */}
              <rect x="12" y="22" width="22" height="6" rx="3" className={line} />
              <path d="M12 38h56M12 48h44" className={line} strokeWidth="4" />
              <path d="M12 58h34" className={line} />
              <rect x="12" y="66" width="28" height="7" rx="3.5" className={line} />
              <circle cx="82" cy="32" r="8" className={line} />
              <path d="M112 0h20v12l7 9v63h-34V21l7-9z" className={line} />
            </>
          )}
          {look === "wbcenter" && (
            <>
              {/* 가운데 글 묶음 · 양옆 물건(선물상자 · 쿠폰 표) · 별 스티커 */}
              <rect x="68" y="16" width="24" height="6" rx="3" className={line} />
              <path d="M46 32h68M54 44h52" className={line} strokeWidth="4" />
              <path d="M60 56h40" className={line} />
              <rect x="14" y="38" width="26" height="26" rx="2" className={line} />
              <path d="M27 38v26M14 50h26" className={line} />
              <path d="M120 36h28v6a3 3 0 0 0 0 6v6h-28v-6a3 3 0 0 0 0-6z" className={line} />
              <path d="M104 62l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" className={line} />
            </>
          )}
          {look === "wbsplit" && (
            <>
              {/* 왼쪽 사진 칸 · 경계 세모 홈 · 오른쪽 단색 글 칸(가운데 정렬) · 쿠폰 카드 둘 */}
              <rect x="2" y="2" width="76" height="86" className={line} strokeDasharray="3 3" />
              <path d="M78 39l-7 6 7 6" className={line} />
              <rect x="108" y="16" width="24" height="6" rx="3" className={line} />
              <path d="M94 32h52M100 43h40" className={line} strokeWidth="3.5" />
              <rect x="92" y="56" width="26" height="16" rx="2" className={line} />
              <rect x="122" y="56" width="26" height="16" rx="2" className={line} />
            </>
          )}
          {look === "wbsale" && (
            <>
              {/* 흰 바탕 · 사선 색면 하나 · 왼쪽 작은 머리글 + 아주 큰 숫자(물결 · % 작게) · 오른쪽 실물 상품 묶음 */}
              <path d="M96 2h62v86H70z" className={line} strokeDasharray="3 3" />
              <path d="M12 22h30" className={line} />
              <path d="M12 34l4-2 4 2" className={line} />
              <path d="M24 30h18v28H24zM46 30h18v28H46z" className={line} strokeWidth="3" />
              <circle cx="72" cy="52" r="4" className={line} />
              <rect x="100" y="34" width="10" height="34" rx="2" className={line} />
              <rect x="114" y="26" width="12" height="42" rx="3" className={line} />
              <rect x="130" y="40" width="14" height="28" rx="2" className={line} />
            </>
          )}
          {look === "wbweek" && (
            <>
              {/* 파스텔 단색 · 왼쪽 머리글 → 굵은 이름 → 판매가 + 정가 줄 · 오른쪽 사진 · 오른쪽 위 원 배지 */}
              <path d="M12 20h24" className={line} />
              <path d="M12 32h50M12 41h38" className={line} strokeWidth="3.5" />
              <path d="M12 54h24" className={line} strokeWidth="2.5" />
              <path d="M40 54h14" className={line} strokeWidth="0.8" />
              <path d="M40 52l14 4" className={line} strokeWidth="0.8" />
              <path d="M104 88c0-26 8-40 22-40s22 14 22 40" className={line} />
              <circle cx="126" cy="34" r="12" className={line} />
              <circle cx="148" cy="14" r="7" className={line} />
            </>
          )}
          {look === "wbdeliver" && (
            <>
              {/* 진한 단색(빗금) · 위 굵은 제목 두 줄(한 낱말 형광 상자) · 아래 가장자리로 잘린 음식 */}
              <path d="M6 14l8-8M146 20l8-8M6 40l6-6" className={line} strokeWidth="0.6" />
              <path d="M48 16h64" className={line} />
              <path d="M44 28h72" className={line} strokeWidth="3.5" />
              <rect x="62" y="34" width="36" height="12" className={line} />
              <path d="M30 88c0-22 22-34 50-34s50 12 50 34" className={line} />
              <path d="M40 70c12-6 28-8 40-8s28 2 40 8" className={line} strokeWidth="0.8" />
            </>
          )}
          {look === "wbmotif" && (
            <>
              {/* 연한 문양 바탕(점선 마름모) · 왼쪽 명조 제목 + 작은 낙관 · 오른쪽 항아리 누끼 둘 + 뒤 작은 색 판 */}
              <path
                d="M10 10l6 6-6 6-6-6zM150 70l6 6-6 6-6-6zM60 76l5 5-5 5-5-5z"
                className={line}
                strokeWidth="0.5"
                strokeDasharray="1.5 2"
              />
              <rect x="14" y="30" width="6" height="6" className={line} />
              <path d="M22 40h46" className={line} strokeWidth="3" />
              <path d="M22 52h34M22 58h28" className={line} strokeWidth="0.8" />
              <rect x="112" y="16" width="26" height="22" className={line} />
              <path d="M104 74c-2-20 2-34 14-34s16 14 14 34z" className={line} />
              <path d="M128 76c-2-14 2-24 10-24s12 10 10 24z" className={line} />
            </>
          )}
          {look === "wbphoto" && (
            <>
              {/* 화면 가득 사진(점선) · 가운데 붓글씨 큰 제목 · 아래 작은 줄 · 작은 선 그림 */}
              <rect x="2" y="2" width="156" height="86" className={line} strokeDasharray="3 3" />
              <path d="M12 72c10-14 20-30 34-30M20 80l18-18" className={line} strokeWidth="0.8" />
              <path d="M70 40c6-6 12 4 18-2s10 2 16-2 10 2 14 0" className={line} strokeWidth="3" />
              <path d="M78 54h40M82 60h32" className={line} strokeWidth="0.8" />
              <path d="M118 24c4-6 12-6 16 0" className={line} strokeWidth="0.8" />
            </>
          )}
          {look === "wbcircle" && (
            <>
              {/* 어두운 질감 바탕(빗금) · 왼쪽 손글씨 한 낱말 + 굵은 제목 · 오른쪽 색 테두리 원 셋 겹침 */}
              <path d="M6 84l10-10M30 84l10-10M54 84l10-10" className={line} strokeWidth="0.5" />
              <path d="M12 28c4-6 10 2 14-2s8 2 12-2" className={line} strokeWidth="1.6" />
              <path d="M12 40h48M12 50h40" className={line} strokeWidth="3.5" />
              <path d="M12 62h30" className={line} strokeWidth="0.8" />
              <circle cx="110" cy="46" r="26" className={line} strokeWidth="3" />
              <circle cx="140" cy="24" r="14" className={line} strokeWidth="2.5" />
              <circle cx="144" cy="68" r="12" className={line} strokeWidth="2.5" />
            </>
          )}
          {look === "wbbridge" && (
            <>
              {/* 진한 단색(빗금) · 가운데 기울인 병 · 양쪽 두 열 큰 글 세 줄 · 가는 선이 병 뒤로 두 열을 이음 */}
              <path d="M6 84l8-8M146 14l8-8" className={line} strokeWidth="0.5" />
              <path d="M10 10h16" className={line} strokeWidth="0.8" />
              <path
                d="M12 30h40M12 46h34M12 62h40M108 30h40M114 46h34M108 62h40"
                className={line}
                strokeWidth="3.5"
              />
              <path d="M54 30h52M50 46h62M54 62h52" className={line} strokeWidth="0.5" />
              <path d="M74 16l14 4-8 56-14-4z" className={line} />
              <path d="M58 82h44" className={line} strokeWidth="0.8" />
            </>
          )}
          {look === "wbglow" && (
            <>
              {/* 연한 바탕 · 왼쪽 아주 큰 광택 숫자 + 작은 % · 빛 번짐 · 오른쪽 가는 글 묶음 */}
              <path d="M20 30h20v38H20zM46 30h20v38H46z" className={line} strokeWidth="3" />
              <path d="M70 50l10-14M72 38a2 2 0 1 0 0.1 0M80 52a2 2 0 1 0 0.1 0" className={line} />
              <path d="M66 26l-4 4 4 4 4-4zM58 30h16M66 22v16" className={line} strokeWidth="0.6" />
              <path
                d="M104 34h40M104 42h34M104 50h38M104 58h28"
                className={line}
                strokeWidth="0.8"
              />
            </>
          )}
        </svg>
      </span>
    );
  if (wide)
    return (
      <span className="flex aspect-video w-full items-center justify-center bg-subtle" aria-hidden>
        <svg viewBox="0 0 160 90" className="h-[82%] w-auto" fill="none" strokeWidth="1.4">
          <rect x="2" y="2" width="156" height="86" rx="2" className={line} />
          <path d="M12 30h44M12 39h52M12 47h36M12 55h26" className={line} strokeWidth="2" />
          <svg x="80" y="6" width="70" height="78" viewBox="0 0 80 100">
            {motif}
          </svg>
        </svg>
      </span>
    );
  return (
    <span className="flex aspect-[4/5] w-full items-center justify-center bg-subtle" aria-hidden>
      <svg viewBox="0 0 80 100" className="h-[82%] w-auto" fill="none" strokeWidth="1.4">
        <rect x="2" y="2" width="76" height="96" rx="2" className={line} />
        {motif}
      </svg>
    </span>
  );
}
