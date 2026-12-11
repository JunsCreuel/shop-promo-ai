import "server-only";
import { getClient } from "./analyze";
import { meterClaude } from "./costMeter";
import { RESULT_TALK_MODEL, type DraftImage } from "./resultTalk";
import { REF_PARTS, checkRefLook, type RefLook } from "@/components/auto-banner/refLook";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: REF_PARTS.map(([k]) => k),
  properties: Object.fromEntries(REF_PARTS.map(([k]) => [k, { type: "string" }])),
};

const ASK = `사장님이 홍보물 디자인 참고로 올린 그림입니다. 이 그림의 디자인 느낌만 짧은 한국어 명사구로 적습니다 (항목마다 25자 안).
- background: 바탕 (예: 어두운 단색 바탕 · 사진이 화면 가득 · 밝은 종이 질감)
- colors: 주된 색과 포인트 색 (예: 검정에 금색 포인트 · 연분홍 한 가지 톤)
- lettering: 글씨 모양과 크기 차이 (예: 굵은 고딕 큰 제목 · 가는 명조 · 손글씨)
- layout: 짜임과 눈이 가는 순서 (예: 위 큰 제목 · 아래 사진 · 가운데 정렬 · 여백 넓게)
- mood: 분위기 (예: 고급스럽고 차분함 · 발랄하고 활기참)
그림 속 글자 · 숫자 · 가게나 상품 이름 · 로고 · 상표 · 캐릭터 · 사람은 적지 않습니다. 영어 낱말과 따옴표를 쓰지 않습니다. 알 수 없는 항목은 빈 글.`;

/** 참고 그림 → 디자인 느낌 (한 번 약 1~2원). 읽지 못하면 null */
export async function readRefLook(image: DraftImage): Promise<RefLook | null> {
  const res = await getClient().messages.create({
    model: RESULT_TALK_MODEL,
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.type, data: image.data } },
          { type: "text", text: ASK },
        ],
      },
    ],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
  });
  meterClaude(RESULT_TALK_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") console.warn("[ref-look] max_tokens");
  const out = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return checkRefLook(JSON.parse(out));
}
