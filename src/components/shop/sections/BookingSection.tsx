"use client";

import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import type { ShopEditorData } from "@/lib/shop/editorData";
import { normalizeUrlInput } from "@/lib/shop/fields";
import { bookingSectionSchema, bookingUrlLooksUnusual, URL_REQUIRED_CHANNELS } from "@/lib/shop/schemas";
import { BOOKING_CHANNEL_LABELS, BOOKING_CHANNELS, type BookingChannel } from "@/lib/types";
import { cn } from "@/lib/utils/cn";
import { TextField } from "../fields";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";

type Booking = ShopEditorData["booking"];

const toForm = (saved: Booking): Booking => structuredClone(saved);
const toInput = (form: Booking) => form;

const CHANNEL_HELP: Record<BookingChannel, string> = {
  naverBooking: "네이버 예약 페이지 주소를 넣어 주세요.",
  kakaoChannel: "카카오톡 채널 주소(pf.kakao.com/...)를 넣어 주세요.",
  phone: "손님이 '전화하기'를 누르면 바로 전화가 걸려요.",
  instagramDm: "손님이 인스타그램으로 문의해요. 아래에 인스타그램 아이디를 적어 주세요.",
  website: "예약을 받는 홈페이지 주소를 넣어 주세요.",
  none: "예약 버튼 없이 '예약 문의하기'로 안내해요.",
};

const URL_PLACEHOLDER: Partial<Record<BookingChannel, string>> = {
  naverBooking: "https://naver.me/...",
  kakaoChannel: "https://pf.kakao.com/...",
  website: "https://...",
  instagramDm: "https://ig.me/m/... (비워 두면 인스타그램 주소로)",
};

export function BookingSection({ shopId, saved, shopPhone, onSaved, onDirtyChange }: SectionProps<"booking"> & { shopPhone: string }) {
  const f = useSectionForm({ shopId, section: "booking", saved, toForm, toInput, schema: bookingSectionSchema, onSaved, onDirtyChange });
  const { form, setForm, errors } = f;
  const channel = form.booking.channel;
  const setBooking = (patch: Partial<Booking["booking"]>) => setForm((prev) => ({ ...prev, booking: { ...prev.booking, ...patch } }));
  const setInstagram = (patch: Partial<Booking["instagram"]>) => setForm((prev) => ({ ...prev, instagram: { ...prev.instagram, ...patch } }));
  const showUrl = URL_REQUIRED_CHANNELS.includes(channel) || channel === "instagramDm";
  const unusual = bookingUrlLooksUnusual(channel, normalizeUrlInput(form.booking.url));

  return (
    <div className="space-y-5">
      <Card title="손님이 어떻게 예약하나요?" description="페이지의 예약 버튼이 여기로 연결돼요.">
        <fieldset>
          <legend className="sr-only">예약 경로</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {BOOKING_CHANNELS.map((value) => {
              const selected = value === channel;
              return (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[15px] transition-colors",
                    selected ? "border-brand-600 bg-brand-50 font-semibold text-brand-800" : "border-line bg-surface hover:bg-subtle",
                  )}
                >
                  <input
                    type="radio"
                    name="booking-channel"
                    value={value}
                    checked={selected}
                    onChange={() => setBooking({ channel: value })}
                    className="h-5 w-5 accent-brand-700"
                  />
                  {BOOKING_CHANNEL_LABELS[value]}
                </label>
              );
            })}
          </div>
        </fieldset>
        <p className="mt-3 text-sm text-muted">{CHANNEL_HELP[channel]}</p>

        <div className="mt-4 space-y-4">
          {showUrl && (
            <TextField
              label="예약 주소"
              type="url"
              inputMode="url"
              required={URL_REQUIRED_CHANNELS.includes(channel)}
              value={form.booking.url}
              onChange={(v) => setBooking({ url: v })}
              error={errors["booking.url"]}
              placeholder={URL_PLACEHOLDER[channel]}
              help="https:// 로 시작하는 주소만 쓸 수 있어요. 앞부분을 빼고 적으면 자동으로 붙여요."
            />
          )}
          {unusual && (
            <Notice tone="warning">
              {BOOKING_CHANNEL_LABELS[channel]} 주소가 보통과 달라요. 손님이 누를 주소이니 맞는지 한 번 더 확인해 주세요.
            </Notice>
          )}
          {channel === "phone" && (
            <TextField
              label="예약 전화번호"
              type="tel"
              inputMode="tel"
              value={form.booking.phone}
              onChange={(v) => setBooking({ phone: v })}
              error={errors["booking.phone"]}
              placeholder={shopPhone || "010-1234-5678"}
              help={shopPhone ? `비워 두면 가게 전화(${shopPhone})로 연결돼요.` : "가게 전화번호와 다를 때만 적어 주세요. (기본 정보의 전화번호도 확인해 주세요)"}
            />
          )}
        </div>
      </Card>

      <Card title="인스타그램" description="페이지에 인스타그램 버튼이 생기고, 인스타그램 글을 만들 때 계정이 있다는 것만 AI 에 알려요.">
        <div className="space-y-4">
          <TextField
            label="인스타그램 아이디"
            value={form.instagram.handle}
            onChange={(v) => setInstagram({ handle: v })}
            error={errors["instagram.handle"]}
            placeholder="@yeppeo.skin"
            help="아이디만 적어도 주소를 자동으로 만들어요."
          />
          <TextField
            label="인스타그램 주소"
            type="url"
            inputMode="url"
            value={form.instagram.url}
            onChange={(v) => setInstagram({ url: v })}
            error={errors["instagram.url"]}
            placeholder="https://www.instagram.com/..."
          />
        </div>
      </Card>

      <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} />
    </div>
  );
}
