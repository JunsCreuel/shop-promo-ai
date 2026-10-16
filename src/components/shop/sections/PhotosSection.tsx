"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import type { EditorPhoto, ShopEditorData } from "@/lib/shop/editorData";
import { PHOTO_MAX_BYTES, PHOTO_MAX_COUNT, SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { photosSectionSchema } from "@/lib/shop/schemas";
import { PHOTO_KIND_LABELS, PHOTO_KINDS, PHOTO_ROLES, type PhotoKind, type PhotoRole } from "@/lib/types";
import { deletePhotoRequest, uploadPhotoRequest } from "../api";
import { TextField } from "../fields";
import { MoveButtons } from "../MoveButtons";
import { prepareImage } from "../prepareImage";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";
import { moveItem } from "./formUtils";

type Saved = ShopEditorData["photos"];

export const PHOTO_ROLE_LABELS: Record<PhotoRole, string> = {
  hero: "대표 사진",
  space: "공간 소개",
  menu: "메뉴 소개",
  other: "기타",
};

const toForm = (saved: Saved): EditorPhoto[] => saved.photos.map((p) => ({ ...p }));
const toInput = (form: EditorPhoto[]) => ({ photos: form.map((p) => ({ id: p.id, kind: p.kind, role: p.role, note: p.note })) });

const ACCEPT = "image/jpeg,image/png,image/webp";

export function PhotosSection({ shopId, saved, onSaved, onDirtyChange }: SectionProps<"photos">) {
  const toast = useToast();
  const f = useSectionForm({ shopId, section: "photos", saved, toForm, toInput, schema: photosSectionSchema, onSaved, onDirtyChange });
  const { form: photos, setForm, errors } = f;
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadKind, setUploadKind] = useState<PhotoKind>("interior");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [toDelete, setToDelete] = useState<EditorPhoto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const update = (index: number, patch: Partial<EditorPhoto>) =>
    setForm((prev) =>
      prev.map((p, i) => {
        if (i === index) return { ...p, ...patch };
        // 대표 사진은 한 장: 다른 사진을 대표로 고르면 예전 대표는 "기타"로
        if (patch.role === "hero" && p.role === "hero") return { ...p, role: "other" };
        return p;
      }),
    );

  const remaining = PHOTO_MAX_COUNT - saved.photos.length;

  async function uploadFiles(files: File[]) {
    if (files.length === 0) return;
    const list = files.slice(0, Math.max(0, remaining));
    if (list.length < files.length) toast.show(`사진은 ${PHOTO_MAX_COUNT}장까지라서 ${list.length}장만 올려요.`);
    let latest: ShopEditorData | null = null;
    let hasHero = saved.photos.some((p) => p.role === "hero") || photos.some((p) => p.role === "hero");
    setProgress({ done: 0, total: list.length });

    // 한 장씩 차례로 올린다 (동시에 올리면 장 수 확인이 어긋날 수 있어서)
    for (const [i, file] of list.entries()) {
      const { blob, name } = await prepareImage(file);
      if (blob.size > PHOTO_MAX_BYTES) {
        toast.show(`${file.name}: 사진이 너무 커요. 10MB 이하로 올려 주세요.`, "error");
        continue;
      }
      const role: PhotoRole = hasHero ? "other" : "hero";
      const res = await uploadPhotoRequest(shopId, blob, name, { kind: uploadKind, role, note: "" });
      setProgress({ done: i + 1, total: list.length });
      if (!res.ok) {
        toast.show(res.message, "error");
        if (res.code === "conflict") break;
        continue;
      }
      hasHero = true;
      latest = res.shop;
      const added = res.shop.photos.photos.find((p) => p.id === res.photoId);
      onSaved(res.shop);
      // 고치던 설명이 있으면 지키고, 새 사진만 뒤에 붙인다.
      if (f.dirty && added) setForm((prev) => [...prev, added]);
      else setForm(toForm(res.shop.photos));
    }
    setProgress(null);
    if (fileInput.current) fileInput.current.value = "";
    if (latest) toast.show("사진을 올렸어요. 사진 설명을 적고 저장해 주세요.", "success");
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    const res = await deletePhotoRequest(shopId, toDelete.id);
    setDeleting(false);
    if (!res.ok) {
      toast.show(res.message, "error");
      return;
    }
    const id = toDelete.id;
    setToDelete(null);
    onSaved(res.shop);
    if (f.dirty) setForm((prev) => prev.filter((p) => p.id !== id));
    else setForm(toForm(res.shop.photos));
    toast.show("사진을 지웠어요", "success");
  }

  return (
    <div className="space-y-5">
      <Notice title="실제 가게 사진을 올려 주세요">
        사진 종류와 짧은 설명을 적으면 AI 가 사진에 맞는 문구를 고르고, 배너 배경으로도 쓸 수 있어요. 사진 속 촬영 위치 같은 숨은 정보는 지우고 저장해요.
      </Notice>

      <Card title="사진 올리기" description={`jpg, png, webp · 한 장 10MB 이하 · ${PHOTO_MAX_COUNT}장까지 (지금 ${saved.photos.length}장)`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <FormField label="올릴 사진 종류" htmlFor="upload-kind" className="sm:w-56">
            <Select
              id="upload-kind"
              value={uploadKind}
              onChange={(e) => setUploadKind(e.target.value as PhotoKind)}
              options={PHOTO_KINDS.map((k) => ({ value: k, label: PHOTO_KIND_LABELS[k] }))}
            />
          </FormField>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            id="photo-file"
            data-testid="photo-file-input"
            onChange={(e) => uploadFiles(Array.from(e.target.files ?? []))}
          />
          <Button onClick={() => fileInput.current?.click()} disabled={Boolean(progress) || remaining <= 0} className="sm:flex-1">
            {progress ? <Spinner className="h-4 w-4" /> : <Icon name="upload" className="h-5 w-5" />}
            {progress ? `올리는 중 ${progress.done}/${progress.total}` : "사진 고르기"}
          </Button>
        </div>
        {remaining <= 0 && <p className="mt-3 text-sm text-amber-800">사진이 꽉 찼어요. 안 쓰는 사진을 지운 뒤 올려 주세요.</p>}
      </Card>

      {errors.photos && <Notice tone="danger">{errors.photos}</Notice>}

      {photos.length === 0 ? (
        <EmptyState icon="image" title="아직 사진이 없어요" description="가게 안, 관리하는 모습, 외관 사진이 있으면 손님이 더 믿고 찾아와요." />
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <Card flush className="overflow-hidden">
                <div className="relative aspect-[4/3] bg-subtle">
                  {/* 저장소의 공개 주소를 그대로 보여 준다 (미리보기용 작은 그림이라 next/image 최적화는 쓰지 않음) */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.note || PHOTO_KIND_LABELS[photo.kind]} className="h-full w-full object-cover" loading="lazy" />
                  {photo.role === "hero" && (
                    <span className="absolute left-3 top-3 rounded-full bg-brand-700 px-2.5 py-1 text-xs font-semibold text-white">대표 사진</span>
                  )}
                </div>
                <div className="space-y-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-muted">{index + 1}번째 사진</span>
                    <MoveButtons
                      label={`${index + 1}번째 사진`}
                      onUp={index > 0 ? () => setForm((prev) => moveItem(prev, index, -1)) : undefined}
                      onDown={index < photos.length - 1 ? () => setForm((prev) => moveItem(prev, index, 1)) : undefined}
                      onDelete={() => setToDelete(photo)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="종류" htmlFor={`kind-${photo.id}`}>
                      <Select
                        id={`kind-${photo.id}`}
                        value={photo.kind}
                        onChange={(e) => update(index, { kind: e.target.value as PhotoKind })}
                        options={PHOTO_KINDS.map((k) => ({ value: k, label: PHOTO_KIND_LABELS[k] }))}
                      />
                    </FormField>
                    <FormField label="어디에 쓸까요" htmlFor={`role-${photo.id}`} help={photo.role === "hero" ? "페이지 맨 위에 크게 보여요" : undefined}>
                      <Select
                        id={`role-${photo.id}`}
                        value={photo.role}
                        onChange={(e) => update(index, { role: e.target.value as PhotoRole })}
                        options={PHOTO_ROLES.map((r) => ({ value: r, label: PHOTO_ROLE_LABELS[r] }))}
                      />
                    </FormField>
                  </div>
                  <TextField
                    label="사진 설명"
                    value={photo.note}
                    onChange={(v) => update(index, { note: v })}
                    max={L.photoNote}
                    error={errors[`photos.${index}.note`]}
                    placeholder="예: 창가 쪽 관리 베드"
                    help="AI 가 읽는 설명이에요. 사진에 보이는 것만 적어 주세요."
                  />
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}

      {photos.length > 0 && <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} saveLabel="설명 저장" />}

      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="이 사진을 지울까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>
              취소
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>
              지우기
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">지우면 가게 페이지와 배너에서도 빠지고, 되돌릴 수 없어요.</p>
      </Modal>
    </div>
  );
}
