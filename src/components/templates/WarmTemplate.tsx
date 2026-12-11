import type { ReactNode } from "react";
import type { LandingView } from "@/lib/templates/view";
import {
  CtaButton,
  EventDetails,
  FaqList,
  Gallery,
  heroPhotoSizes,
  InfoRows,
  InstagramLink,
  MapLink,
  PhoneButton,
  PriceDuration,
  StickyCta,
  TemplateFooter,
  TemplatePhoto,
  TemplateRoot,
} from "./parts";

/**
 * 템플릿 2 · 따뜻한
 * 가운데 정렬 제목, 둥근 카드, 포인트 색을 옅게 깐 바탕으로 다정한 느낌을 낸다.
 */

function Section({
  id,
  title,
  children,
  soft = false,
}: {
  id: string;
  title: string;
  children: ReactNode;
  soft?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={soft ? "bg-(--tpl-accent-soft) px-5 py-12" : "px-5 py-12"}
    >
      <div className="mx-auto max-w-3xl">
        <h2
          id={`${id}-title`}
          className="text-center text-[22px] font-bold text-(--tpl-primary-text) @3xl:text-[26px]"
        >
          {title}
        </h2>
        <div className="mt-7">{children}</div>
      </div>
    </section>
  );
}

export function WarmTemplate({
  view,
  fullPage = false,
}: {
  view: LandingView;
  fullPage?: boolean;
}) {
  const { hero } = view;
  return (
    <TemplateRoot view={view} fullPage={fullPage}>
      {/* 첫 화면 */}
      <header className="px-5 pt-12 pb-10 @3xl:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          {view.eyebrow && (
            <p className="inline-block rounded-full bg-(--tpl-accent-soft) px-4 py-1.5 text-sm font-semibold text-(--tpl-primary-text)">
              {view.eyebrow}
            </p>
          )}
          <h1 className="mt-5 text-[30px] leading-[1.3] font-bold @3xl:text-[42px]">
            {hero.headline}
          </h1>
          {hero.subcopy && (
            <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-(--tpl-muted) @3xl:text-[18px]">
              {hero.subcopy}
            </p>
          )}
          {(view.cta || view.phone) && (
            <div className="mt-7 flex flex-wrap justify-center gap-2">
              {view.cta && <CtaButton cta={view.cta} className="rounded-2xl shadow-sm" />}
              {view.phone && (
                <PhoneButton
                  phone={view.phone}
                  className="rounded-2xl border-(--tpl-line) bg-(--tpl-surface)"
                />
              )}
            </div>
          )}
        </div>
        {hero.photo && (
          <div className="relative mx-auto mt-10 aspect-[4/3] max-w-3xl overflow-hidden rounded-[28px] shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
            <TemplatePhoto
              photo={hero.photo}
              sizes={heroPhotoSizes(fullPage, true)}
              eager={fullPage}
            />
          </div>
        )}
      </header>

      {view.benefits.length > 0 && (
        <Section id="benefits" title="이런 점이 좋아요" soft>
          <ul className="grid gap-4 @2xl:grid-cols-3">
            {view.benefits.map((b, i) => (
              <li
                key={b.title}
                className="rounded-3xl bg-(--tpl-surface) p-6 text-center shadow-sm"
              >
                <span
                  aria-hidden
                  className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-(--tpl-primary) text-[16px] font-bold text-(--tpl-on-primary)"
                >
                  {i + 1}
                </span>
                <h3 className="mt-4 text-[17px] font-bold">{b.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-(--tpl-muted)">{b.desc}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.recommend.length > 0 && (
        <Section id="recommend" title="이런 분께 추천해요">
          <ul className="flex flex-wrap justify-center gap-2">
            {view.recommend.map((r) => (
              <li
                key={r}
                className="rounded-full border border-(--tpl-line) bg-(--tpl-surface) px-4 py-2.5 text-[15px] font-medium"
              >
                {r}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.menus.length > 0 && (
        <Section id="menu" title="관리 메뉴">
          <ul className="grid gap-3 @2xl:grid-cols-2">
            {view.menus.map((m) => (
              <li
                key={m.id}
                className="rounded-3xl border border-(--tpl-line) bg-(--tpl-surface) p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[17px] font-bold">
                    {m.name}
                    {m.isSignature && (
                      <span className="ml-2 inline-block rounded-full bg-(--tpl-accent-soft) px-2 py-0.5 align-middle text-xs font-semibold text-(--tpl-primary-text)">
                        대표
                      </span>
                    )}
                  </h3>
                  <PriceDuration priceText={m.priceText} durationText={m.durationText} />
                </div>
                {m.intro && (
                  <p className="mt-2 text-[15px] leading-relaxed text-(--tpl-muted)">{m.intro}</p>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.events.length > 0 && (
        <Section id="event" title="지금 진행 중인 이벤트" soft>
          <ul className="space-y-4">
            {view.events.map((e) => (
              <li
                key={e.id}
                className="rounded-3xl bg-(--tpl-primary) p-6 text-(--tpl-on-primary) @2xl:p-8"
              >
                <h3 className="text-[19px] font-bold">{e.title}</h3>
                {e.intro && (
                  <p className="mt-2 text-[15px] leading-relaxed opacity-90">{e.intro}</p>
                )}
                {e.benefitText && (
                  <p className="mt-4 inline-block rounded-2xl bg-(--tpl-surface) px-4 py-2 text-[18px] font-bold text-(--tpl-ink)">
                    {e.benefitText}
                  </p>
                )}
                <EventDetails event={e} className="mt-4" />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.gallery.length > 0 && (
        <Section id="photos" title="가게 사진">
          <Gallery photos={view.gallery} fullPage={fullPage} itemClassName="rounded-3xl" />
        </Section>
      )}

      {view.faq.length > 0 && (
        <Section id="faq" title="자주 묻는 질문">
          <FaqList
            items={view.faq}
            className="space-y-3"
            itemClassName="rounded-3xl border border-(--tpl-line) bg-(--tpl-surface) px-5"
          />
        </Section>
      )}

      <Section id="location" title="오시는 길" soft>
        <div className="rounded-3xl bg-(--tpl-surface) p-6">
          {view.location.guide && (
            <p className="text-center text-[16px] leading-relaxed font-medium">
              {view.location.guide}
            </p>
          )}
          <InfoRows view={view} className="mt-3" />
          {view.location.mapUrl && (
            <div className="mt-2 text-center">
              <MapLink href={view.location.mapUrl} className="text-(--tpl-primary-text)" />
            </div>
          )}
        </div>
      </Section>

      <section aria-label="예약 안내" className="px-5 py-14 text-center">
        <div className="mx-auto max-w-xl">
          {view.closing && (
            <p className="text-[20px] leading-relaxed font-bold @3xl:text-[24px]">{view.closing}</p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {view.cta && <CtaButton cta={view.cta} className="rounded-2xl" />}
            {view.phone && (
              <PhoneButton
                phone={view.phone}
                className="rounded-2xl border-(--tpl-line) bg-(--tpl-surface)"
              />
            )}
          </div>
          {view.instagram && (
            <InstagramLink instagram={view.instagram} className="mt-4 text-(--tpl-primary-text)" />
          )}
        </div>
      </section>

      <TemplateFooter view={view} className="border-t border-(--tpl-line)" />
      <StickyCta view={view} />
    </TemplateRoot>
  );
}
