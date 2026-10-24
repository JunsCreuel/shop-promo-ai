/**
 * AI 사진 느낌 (2026-10-24 사용자 지시 "실사에 가까운지 애니틱한지 같은 세분화 선택").
 * 조건 설정·비서 질문·카드뉴스에서 고르고, 서버(imageGen)가 그림 프롬프트 맨 앞에 붙인다.
 * auto = 스타일 프리셋 그대로 (대부분 실사 사진).
 */

export const PHOTO_LOOKS = [
  { id: "auto", label: "AI 추천" },
  { id: "photo", label: "실사" },
  { id: "illust", label: "일러스트" },
  { id: "anime", label: "애니" },
  { id: "3d", label: "3D" },
  { id: "watercolor", label: "수채화" },
] as const;
export type PhotoLook = (typeof PHOTO_LOOKS)[number]["id"];
export const PHOTO_LOOK_IDS = PHOTO_LOOKS.map((l) => l.id) as [PhotoLook, ...PhotoLook[]];

/** 그림 모델에 넘기는 말 (프리셋의 사진·카메라 말보다 앞에 둬서 매체를 바꾼다) */
export const LOOK_PROMPT: Record<PhotoLook, string> = {
  auto: "",
  photo: "Photorealistic, true-to-life commercial photograph with natural textures, real materials and realistic lighting.",
  illust:
    "Render the entire image as a modern flat illustration with clean vector-like shapes, soft grain shading and a limited palette. It must not look like a photograph; translate any camera or photography wording into the same composition as an illustration.",
  anime:
    "Render the entire image as a polished Japanese anime-style illustration with cel shading, clean line art and vivid colors. It must not look like a photograph; translate any camera or photography wording into the same composition in anime style.",
  "3d":
    "Render the entire image as a cute stylized 3D render with soft clay-like materials, rounded shapes and gentle studio lighting. It must not look like a photograph; translate any camera or photography wording into the same composition as a 3D render.",
  watercolor:
    "Render the entire image as a hand-painted watercolor illustration with soft washes, visible paper texture and gentle color bleeding. It must not look like a photograph; translate any camera or photography wording into the same composition as a watercolor painting.",
};

/** 사장님 글·비서 질문 답에서 사진 느낌 찾기 (없으면 null) */
export function lookFromText(t: string): PhotoLook | null {
  if (/수채/.test(t)) return "watercolor";
  if (/애니|만화|웹툰/.test(t)) return "anime";
  if (/3D|3d|입체|클레이/.test(t)) return "3d";
  if (/일러스트|그림체|일러/.test(t)) return "illust";
  if (/실사|사진처럼|리얼/.test(t)) return "photo";
  return null;
}
