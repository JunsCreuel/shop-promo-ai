import type { ReactNode } from "react";
import type { LandingView } from "@/lib/templates/view";
import { Icon } from "@/components/ui/Icon";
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
 * 템플릿 1 · 차분한 스파
 * 큰 사진 위에 제목을 올리고, 넉넉한 여백과 얇은 선으로 조용한 느낌을 낸다.
 */

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="px-5 py-12 @3xl:py-16">
      <div className="mx-auto max-w-3xl">
        <span aria-hidden className="block h-px w-10 bg-(--tpl-accent)" />
        <h2
          id={`${id}-title`}
          className="mt-4 text-[22px] font-semibold tracking-tight text-(--tpl-primary-text) @3xl:text-[26px]"
        >
          {title}
        </h2>
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}

export function CalmTemplate({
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
      <header className="relative">
        <div
          className={
            hero.photo ? "relative aspect-[4/5] w-full @2xl:aspect-[16/8]" : "bg-(--tpl-primary)"
          }
        >
          {hero.photo && (
            <>
              <TemplatePhoto photo={hero.photo} sizes={heroPhotoSizes(fullPage)} eager={fullPage} />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10"
              />
            </>
          )}
          <div
            className={
              hero.photo
                ? "absolute inset-x-0 bottom-0 px-5 pb-8 text-white @3xl:px-12 @3xl:pb-14"
                : "px-5 pt-16 pb-12 text-(--tpl-on-primary) @3xl:px-12 @3xl:pt-24"
            }
          >
            <div className="mx-auto max-w-3xl">
              {view.eyebrow && (
                <p className="text-sm font-medium tracking-[0.08em] opacity-90">{view.eyebrow}</p>
              )}
              <h1 className="mt-3 text-[30px] leading-[1.25] font-semibold tracking-tight @3xl:text-[44px]">
                {hero.headline}
              </h1>
              {hero.subcopy && (
                <p className="mt-3 max-w-xl text-[16px] leading-relaxed opacity-90 @3xl:text-[18px]">
                  {hero.subcopy}
                </p>
              )}
              {(view.cta || view.phone) && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {view.cta && (
                    <CtaButton
                      cta={view.cta}
                      tone={hero.photo ? "primary" : "inverse"}
                      className="rounded-full"
                    />
                  )}
                  {view.phone && (
                    <PhoneButton
                      phone={view.phone}
                      className="rounded-full border-current/50 text-current"
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {view.benefits.length > 0 && (
        <Section id="benefits" title="이런 점을 챙겨요">
          <ul className="grid gap-3 @2xl:grid-cols-3">
            {view.benefits.map((b) => (
              <li
                key={b.title}
                className="rounded-2xl border border-(--tpl-line) bg-(--tpl-surface) p-5"
              >
                <h3 className="text-[17px] font-semibold">{b.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-(--tpl-muted)">{b.desc}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.recommend.length > 0 && (
        <Section id="recommend" title="이런 분께 추천해요">
          <ul className="space-y-3">
            {view.recommend.map((r) => (
              <li key={r} className="flex items-center gap-3 text-[16px]">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--tpl-accent-soft) text-(--tpl-primary-text)">
                  <Icon name="check" className="h-4 w-4" />
                </span>
                {r}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.menus.length > 0 && (
        <Section id="menu" title="관리 메뉴">
          <ul className="divide-y divide-(--tpl-line) border-y border-(--tpl-line)">
            {view.menus.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-4 py-5">
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2 text-[17px] font-semibold">
                    {m.name}
                    {m.isSignature && (
                      <span className="rounded-full bg-(--tpl-accent-soft) px-2 py-0.5 text-xs font-semibold text-(--tpl-primary-text)">
                        대표
                      </span>
                    )}
                  </h3>
                  {m.intro && (
                    <p className="mt-1.5 text-[15px] leading-relaxed text-(--tpl-muted)">
                      {m.intro}
                    </p>
                  )}
                </div>
                <PriceDuration priceText={m.priceText} durationText={m.durationText} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.events.length > 0 && (
        <Section id="event" title="진행 중인 이벤트">
          <ul className="space-y-4">
            {view.events.map((e) => (
              <li
                key={e.id}
                className="rounded-2xl border border-(--tpl-accent) bg-(--tpl-accent-soft) p-5 @2xl:p-7"
              >
                <h3 className="text-[18px] font-semibold">{e.title}</h3>
                {e.intro && <p className="mt-1.5 text-[15px] leading-relaxed">{e.intro}</p>}
                {e.benefitText && (
                  <p className="mt-4 text-[20px] font-bold text-(--tpl-primary-text)">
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
        <Section id="photos" title="공간 둘러보기">
          <Gallery photos={view.gallery} fullPage={fullPage} itemClassName="rounded-xl" />
        </Section>
      )}

      {view.faq.length > 0 && (
        <Section id="faq" title="처음 오시는 분들이 많이 물어보세요">
          <FaqList
            items={view.faq}
            className="divide-y divide-(--tpl-line) border-y border-(--tpl-line)"
          />
        </Section>
      )}

      <Section id="location" title="오시는 길">
        {view.location.guide && (
          <p className="text-[16px] leading-relaxed">{view.location.guide}</p>
        )}
        <InfoRows view={view} className="mt-3 divide-y divide-(--tpl-line)" />
        {view.location.mapUrl && (
          <MapLink href={view.location.mapUrl} className="mt-2 text-(--tpl-primary-text)" />
        )}
      </Section>

      <section aria-label="예약 안내" className="bg-(--tpl-surface) px-5 py-14 text-center">
        <div className="mx-auto max-w-xl">
          {view.closing && (
            <p className="text-[20px] leading-relaxed font-semibold @3xl:text-[24px]">
              {view.closing}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {view.cta && <CtaButton cta={view.cta} className="rounded-full" />}
            {view.phone && (
              <PhoneButton phone={view.phone} className="rounded-full border-(--tpl-line)" />
            )}
          </div>
          {view.instagram && (
            <InstagramLink instagram={view.instagram} className="mt-4 text-(--tpl-primary-text)" />
          )}
        </div>
      </section>

      <TemplateFooter view={view} />
      <StickyCta view={view} />
    </TemplateRoot>
  );
}
