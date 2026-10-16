"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { setSlugRequest } from "./api";
import { SlugField } from "./SlugField";
import { useSlugCheck, useSlugSuggestions } from "./useSlugCheck";

/**
 * 가게 주소(/s/주소) 정하기·바꾸기.
 * - 주소가 없으면 바로 입력 칸이 보인다.
 * - 있으면 주소와 "바꾸기" 버튼. 공개 중인 가게는 바꾸면 예전 링크가 안 열린다고 알려 준다.
 */
export function SlugCard({
  shopId,
  slug,
  shopName,
  neighborhood,
  published,
  appUrl,
  onSaved,
}: {
  shopId: string;
  slug: string | null;
  shopName: string;
  neighborhood: string;
  published: boolean;
  appUrl: string;
  onSaved: (slug: string) => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(!slug);
  const [value, setValue] = useState(slug ?? "");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const suggestions = useSlugSuggestions(editing ? shopName : "", neighborhood, shopId);
  // 아직 직접 적지 않았으면 첫 추천 주소를 넣어 둔다
  const effective = touched || slug ? value : value || suggestions[0] || "";
  const status = useSlugCheck(editing ? effective : "", shopId, slug);
  const publicUrl = slug ? `${appUrl}/s/${slug}` : null;

  async function save() {
    if (status.state !== "ok" || effective === slug) return;
    setSaving(true);
    const res = await setSlugRequest(shopId, effective);
    setSaving(false);
    if (!res.ok) {
      setError(res.fieldErrors?.slug ?? res.message);
      toast.show(res.message, "error");
      return;
    }
    setError(undefined);
    setEditing(false);
    setValue(res.slug);
    onSaved(res.slug);
    toast.show("가게 주소를 정했어요", "success");
  }

  return (
    <Card
      title="가게 주소"
      description={slug ? "손님이 보는 가게 페이지 주소예요." : "가게 페이지가 열릴 주소를 정해 주세요. 공개 전까지는 손님에게 보이지 않아요."}
    >
      {!editing && publicUrl ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-subtle px-3 py-2 text-sm text-ink" data-testid="shop-public-url">
            {publicUrl}
          </code>
          <div className="flex gap-2">
            <CopyButton text={publicUrl} label="주소 복사" />
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              바꾸기
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <SlugField
            value={effective}
            onChange={(v) => {
              setTouched(true);
              setValue(v);
              setError(undefined);
            }}
            status={status}
            suggestions={suggestions}
            appUrl={appUrl}
            error={error}
          />
          {slug && published && (
            <Notice tone="warning">공개 중인 가게예요. 주소를 바꾸면 예전 주소로 공유한 링크(플레이스·인스타그램)가 더는 열리지 않아요.</Notice>
          )}
          <div className="flex justify-end gap-2">
            {slug && (
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setValue(slug);
                  setError(undefined);
                }}
              >
                취소
              </Button>
            )}
            <Button onClick={save} loading={saving} disabled={status.state !== "ok" || effective === slug}>
              {slug ? "주소 바꾸기" : "이 주소로 정하기"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
