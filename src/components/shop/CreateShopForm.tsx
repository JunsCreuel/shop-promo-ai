"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { createShopSchema, fieldErrorsOf } from "@/lib/shop/schemas";
import { createShopRequest } from "./api";
import { ChoiceChips, TextField } from "./fields";
import { CATEGORY_PRESETS } from "./sections/BasicSection";
import { SlugField } from "./SlugField";
import { useSlugCheck, useSlugSuggestions } from "./useSlugCheck";

/**
 * 가게가 아직 없는 원장님의 "가게 만들기" (이름, 업종, 동네, 가게 주소).
 * 만들고 나면 화면을 새로 그려 가게 정보 입력(메뉴·사진 등)으로 이어진다.
 */
export function CreateShopForm({ appUrl }: { appUrl: string }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("피부관리실");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const suggestions = useSlugSuggestions(name, neighborhood);
  // 직접 적기 전에는 첫 추천 주소를 넣어 둔다
  const slug = slugTouched ? slugInput : (suggestions[0] ?? "");
  const slugStatus = useSlugCheck(slug);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = { name, category, region: { city, district, neighborhood }, slug };
    const check = createShopSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrorsOf(check.error));
      return;
    }
    if (slugStatus.state === "bad") {
      setErrors({ slug: slugStatus.message });
      return;
    }
    setSubmitting(true);
    const res = await createShopRequest(input);
    if (!res.ok) {
      setSubmitting(false);
      setErrors(res.fieldErrors ?? {});
      toast.show(res.message, "error");
      return;
    }
    toast.show(res.slugSaved ? "가게를 만들었어요" : "가게를 만들었어요. 주소는 다른 가게가 먼저 써서 다시 골라 주세요.", "success");
    window.scrollTo({ top: 0 });
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card title="가게부터 만들어요" description="이름과 동네, 가게 주소만 정하면 돼요. 메뉴와 사진은 다음 화면에서 넣어요.">
        <div className="space-y-5">
          <TextField
            label="가게 이름"
            required
            value={name}
            onChange={(v) => {
              setName(v);
              setErrors((prev) => ({ ...prev, name: "" }));
            }}
            max={L.name}
            error={errors.name || undefined}
            placeholder="예: 예쁨 피부관리실"
            help="손님이 검색하는 이름 그대로 적어 주세요."
            checkMedical
          />
          <div className="space-y-2">
            <TextField
              label="업종"
              required
              value={category}
              onChange={setCategory}
              max={L.category}
              error={errors.category || undefined}
            />
            <ChoiceChips label="업종 고르기" options={CATEGORY_PRESETS} value={category} onPick={setCategory} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <TextField label="시·도" value={city} onChange={setCity} max={L.regionPart} error={errors["region.city"] || undefined} placeholder="서울" />
            <TextField label="시·군·구" value={district} onChange={setDistrict} max={L.regionPart} error={errors["region.district"] || undefined} placeholder="성동구" />
            <TextField
              label="동네"
              value={neighborhood}
              onChange={setNeighborhood}
              max={L.regionPart}
              error={errors["region.neighborhood"] || undefined}
              placeholder="성수동"
              className="col-span-2 sm:col-span-1"
            />
          </div>
          <p className="-mt-2 text-sm text-muted">동네 이름은 AI 문구와 검색 키워드에 쓰여요. 나중에 바꿀 수 있어요.</p>
          <SlugField
            value={slug}
            onChange={(v) => {
              setSlugTouched(true);
              setSlugInput(v);
              setErrors((prev) => ({ ...prev, slug: "" }));
            }}
            status={slugStatus}
            suggestions={suggestions}
            appUrl={appUrl}
            error={errors.slug || undefined}
          />
        </div>
      </Card>
      <Button type="submit" block size="lg" loading={submitting} disabled={slugStatus.state === "checking"}>
        가게 만들기
      </Button>
    </form>
  );
}
