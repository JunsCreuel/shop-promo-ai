"use client";

import { Card } from "@/components/ui/Card";
import type { ShopEditorData } from "@/lib/shop/editorData";
import { SHOP_LIST_LIMITS, SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { basicSectionSchema } from "@/lib/shop/schemas";
import { ChipsField, ChoiceChips, ListRowsField, TextAreaField, TextField } from "../fields";
import { collectTermWarnings, MedicalTermModal } from "../MedicalTermModal";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";

type Basic = ShopEditorData["basic"];

export const CATEGORY_PRESETS = ["피부관리실", "에스테틱", "바디관리실", "왁싱샵"] as const;

/** 저장할 때 쓰는 값 (화면 상태와 같은 모양) */
const toForm = (saved: Basic): Basic => structuredClone(saved);
const toInput = (form: Basic) => form;

export function BasicSection({ shopId, saved, onSaved, onDirtyChange }: SectionProps<"basic">) {
  const f = useSectionForm({
    shopId,
    section: "basic",
    saved,
    toForm,
    toInput,
    schema: basicSectionSchema,
    onSaved,
    onDirtyChange,
    findWarnings: (form) =>
      collectTermWarnings([
        { where: "가게 이름", text: form.name },
        { where: "한 줄 소개", text: form.tagline },
        { where: "가게 소개", text: form.intro },
        ...form.strengths.map((text, i) => ({ where: `장점 ${i + 1}`, text })),
      ]),
  });
  const { form, setForm, errors } = f;
  const set = <K extends keyof Basic>(key: K, value: Basic[K]) => setForm((prev) => ({ ...prev, [key]: value }));
  const setRegion = <K extends keyof Basic["region"]>(key: K, value: Basic["region"][K]) =>
    setForm((prev) => ({ ...prev, region: { ...prev.region, [key]: value } }));

  return (
    <div className="space-y-5">
      <Card title="가게 이름과 소개" description="페이지 맨 위, 배너, SNS 글에 모두 쓰여요.">
        <div className="space-y-5">
          <TextField
            label="가게 이름"
            required
            value={form.name}
            onChange={(v) => set("name", v)}
            max={L.name}
            error={errors.name}
            placeholder="예: 예쁨 피부관리실"
            help="손님이 검색하는 이름 그대로 적어 주세요. 페이지 제목과 배너에 그대로 나가요."
            checkMedical
          />
          <div className="space-y-2">
            <TextField
              label="업종"
              required
              value={form.category}
              onChange={(v) => set("category", v)}
              max={L.category}
              error={errors.category}
              help="AI 가 어떤 가게인지 알고 알맞은 말을 고르는 데 써요."
            />
            <ChoiceChips label="업종 고르기" options={CATEGORY_PRESETS} value={form.category} onPick={(v) => set("category", v)} />
          </div>
          <TextField
            label="한 줄 소개"
            value={form.tagline}
            onChange={(v) => set("tagline", v)}
            max={L.tagline}
            error={errors.tagline}
            placeholder="예: 성수동 골목 안 조용한 관리실"
            help="가게를 한 줄로 말하면? 페이지 제목 아래에 쓰일 수 있어요."
            checkMedical
          />
          <TextAreaField
            label="가게 소개"
            value={form.intro}
            onChange={(v) => set("intro", v)}
            max={L.intro}
            rows={5}
            error={errors.intro}
            placeholder="예: 원장이 상담부터 관리까지 직접 해요. 관리실마다 따로 나뉜 공간이라 조용히 쉬어 가실 수 있어요."
            help="원장님 말투로 편하게 적어 주세요. AI 는 여기 적힌 사실만 문구에 써요. 구체적일수록 우리 가게다운 문구가 나와요."
            checkMedical
          />
          <ListRowsField
            label="가게 장점"
            values={form.strengths}
            onChange={(v) => set("strengths", v)}
            maxItems={SHOP_LIST_LIMITS.strengths}
            maxChars={L.strength}
            error={errors.strengths}
            errorFor={(i) => errors[`strengths.${i}`]}
            placeholder="예: 관리 전 꼼꼼한 상담"
            addLabel="장점 추가"
            help="손님이 이 가게를 고르는 이유를 짧게 하나씩 적어 주세요. 페이지의 '이런 점이 좋아요' 칸에 쓰여요."
            checkMedical
          />
        </div>
      </Card>

      <Card title="위치" description="동네·역 이름은 AI 문구와 검색에 쓰이고, 상세 주소는 페이지의 지도·주소 칸에만 보여요.">
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <TextField label="시·도" value={form.region.city} onChange={(v) => setRegion("city", v)} max={L.regionPart} error={errors["region.city"]} placeholder="서울" />
            <TextField label="시·군·구" value={form.region.district} onChange={(v) => setRegion("district", v)} max={L.regionPart} error={errors["region.district"]} placeholder="성동구" />
            <TextField
              label="동네"
              value={form.region.neighborhood}
              onChange={(v) => setRegion("neighborhood", v)}
              max={L.regionPart}
              error={errors["region.neighborhood"]}
              placeholder="성수동"
              className="col-span-2 sm:col-span-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="가까운 역" value={form.region.station} onChange={(v) => setRegion("station", v)} max={L.regionPart} error={errors["region.station"]} placeholder="성수역" />
            <TextField label="출구" value={form.region.stationExit} onChange={(v) => setRegion("stationExit", v)} max={L.regionPart} error={errors["region.stationExit"]} placeholder="3번 출구" />
          </div>
          <p className="-mt-2 text-sm text-muted">역이 없으면 비워 두세요. 비워 두면 AI 가 역 이름을 지어내지 않아요.</p>
          <TextField
            label="찾아오는 길"
            value={form.region.landmark}
            onChange={(v) => setRegion("landmark", v)}
            max={L.landmark}
            error={errors["region.landmark"]}
            placeholder="예: 성수역에서 가까운 골목 안 건물 2층"
            help="손님이 헷갈리지 않게 눈에 띄는 건물이나 길을 적어 주세요."
          />
          <ChipsField
            label="손님이 검색하는 동네 이름"
            values={form.region.searchNames}
            onChange={(v) => setRegion("searchNames", v)}
            maxItems={SHOP_LIST_LIMITS.searchNames}
            maxChars={L.searchName}
            error={errors["region.searchNames"]}
            placeholder="예: 서울숲"
            help="주소상 동네와 다르게 부르는 이름이 있으면 넣어 주세요. 해시태그·플레이스 키워드에 쓰여요."
          />
          <TextField
            label="상세 주소"
            value={form.address}
            onChange={(v) => set("address", v)}
            max={L.address}
            error={errors.address}
            placeholder="예: 서울 성동구 성수이로 00, 2층"
            help="페이지의 주소 칸에 그대로 보여요. AI 문구에는 넣지 않아요."
            autoComplete="street-address"
          />
        </div>
      </Card>

      <Card title="연락처·영업 안내">
        <div className="space-y-5">
          <TextField
            label="가게 전화번호"
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(v) => set("phone", v)}
            error={errors.phone}
            placeholder="02-123-4567"
            help="페이지의 '전화하기' 버튼에 연결돼요. 문구에는 번호를 넣지 않아요."
            autoComplete="tel"
          />
          <TextAreaField
            label="영업시간"
            value={form.hours.text}
            onChange={(v) => set("hours", { ...form.hours, text: v })}
            max={L.hoursText}
            rows={2}
            error={errors["hours.text"]}
            placeholder="예: 평일 10:00~21:00 · 토요일 10:00~18:00 · 일요일 휴무"
            help="여기 적은 시간은 페이지에 그대로 표시돼요."
          />
          <TextField
            label="영업시간 요약 (숫자 없이)"
            value={form.hours.summary}
            onChange={(v) => set("hours", { ...form.hours, summary: v })}
            max={L.hoursSummary}
            error={errors["hours.summary"]}
            placeholder="예: 평일 저녁까지 운영, 일요일 휴무"
            help="AI 가 문구에 쓰는 요약이에요. AI 문구에는 숫자를 넣지 않아서 숫자 없이 적어 주세요."
          />
          <TextField
            label="주차 안내"
            value={form.parking}
            onChange={(v) => set("parking", v)}
            max={L.parking}
            error={errors.parking}
            placeholder="예: 건물 뒤 주차 가능"
            help="자주 묻는 질문(FAQ)에 쓰여요. 주차가 안 되면 '주차 공간 없음'처럼 적어 주세요."
          />
        </div>
      </Card>

      <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} />
      <MedicalTermModal warnings={f.pendingWarnings} onClose={f.closeWarnings} onConfirm={() => f.save(true)} />
    </div>
  );
}
