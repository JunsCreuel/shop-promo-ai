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
  StickyCta,
  TemplateFooter,
  TemplatePhoto,
  TemplateRoot,
} from "./parts";

/**
 * 템플릿 3 · 깔끔한 미니멀
 * 흰 바탕, 굵은 글자, 얇은 선. 메뉴판은 "이름 ······ 가격" 줄로 한눈에 보이게 한다.
 */

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border-t border-(--tpl-line) px-5 py-12"
    >
      <div className="mx-auto grid max-w-4xl gap-6 @3xl:grid-cols-[200px_1fr]">
        <div>
          <span aria-hidden className="block h-1 w-6 bg-(--tpl-primary)" />
          <h2 id={`${id}-title`} className="mt-3 text-[22px] font-bold tracking-tight">
            {title}
          </h2>
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

export function MinimalTemplate({
  view,
  fullPage = false,
}: {
  view: LandingView;
  fullPage?: boolean;
}) {
  const { hero } = view;
  return (
    <TemplateRoot view={view} fullPage={fullPage}>
      {/* 맨 위 줄 */}
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-4 @4xl:px-0">
        <p className="truncate text-[16px] font-bold tracking-tight">{view.shopName}</p>
        {view.cta && (
          <a
            href={view.cta.href}
            {...(view.cta.kind === "link" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="hidden min-h-11 shrink-0 items-center rounded-md border border-(--tpl-ink) px-4 text-sm font-semibold @2xl:inline-flex"
          >
            {view.cta.label}
          </a>
        )}
      </div>

      {/* 첫 화면 */}
      <header className="px-5 pt-8 pb-10 @3xl:pt-16">
        <div className="mx-auto max-w-4xl">
          {view.eyebrow && (
            <p className="text-sm font-semibold text-(--tpl-muted)">{view.eyebrow}</p>
          )}
          <h1 className="mt-3 text-[34px] leading-[1.2] font-extrabold tracking-tight @3xl:text-[52px]">
            {hero.headline}
          </h1>
          {hero.subcopy && (
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-(--tpl-muted)">
              {hero.subcopy}
            </p>
          )}
          {(view.cta || view.phone) && (
            <div className="mt-7 flex flex-wrap gap-2">
              {view.cta && <CtaButton cta={view.cta} className="rounded-md" />}
              {view.phone && (
                <PhoneButton phone={view.phone} className="rounded-md border-(--tpl-ink)" />
              )}
            </div>
          )}
        </div>
      </header>
      {hero.photo && (
        <div className="relative aspect-[3/2] w-full @3xl:aspect-[21/9]">
          <TemplatePhoto photo={hero.photo} sizes={heroPhotoSizes(fullPage)} eager={fullPage} />
        </div>
      )}

      {view.benefits.length > 0 && (
        <Section id="benefits" title="이 가게의 장점">
          <ol className="divide-y divide-(--tpl-line)">
            {view.benefits.map((b, i) => (
              <li key={b.title} className="flex gap-4 py-4 first:pt-0">
                <span
                  aria-hidden
                  className="w-6 shrink-0 text-[15px] font-bold text-(--tpl-primary-text)"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-[17px] font-bold">{b.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-(--tpl-muted)">{b.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {view.recommend.length > 0 && (
        <Section id="recommend" title="이런 분께 추천해요">
          <ul className="space-y-2.5">
            {view.recommend.map((r) => (
              <li key={r} className="flex gap-3 text-[16px]">
                <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 bg-(--tpl-ink)" />
                {r}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.menus.length > 0 && (
        <Section id="menu" title="메뉴와 가격">
          <ul className="space-y-6">
            {view.menus.map((m) => (
              <li key={m.id}>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-[17px] font-bold">
                    {m.name}
                    {m.isSignature && (
                      <span className="ml-2 text-xs font-semibold text-(--tpl-primary-text)">
                        대표
                      </span>
                    )}
                  </h3>
                  <span
                    aria-hidden
                    className="min-w-4 flex-1 border-b border-dotted border-(--tpl-muted)/60"
                  />
                  {m.priceText && (
                    <span className="text-[17px] font-bold whitespace-nowrap">{m.priceText}</span>
                  )}
                </div>
                {(m.durationText || m.intro) && (
                  <p className="mt-1 text-[15px] leading-relaxed text-(--tpl-muted)">
                    {m.durationText && (
                      <span className="mr-2 font-semibold whitespace-nowrap">{m.durationText}</span>
                    )}
                    {m.intro}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.events.length > 0 && (
        <Section id="event" title="진행 중인 이벤트">
          <ul className="space-y-4">
            {view.events.map((e) => (
              <li key={e.id} className="border border-(--tpl-ink) p-5">
                <h3 className="text-[18px] font-bold">{e.title}</h3>
                {e.intro && (
                  <p className="mt-1.5 text-[15px] leading-relaxed text-(--tpl-muted)">{e.intro}</p>
                )}
                {e.benefitText && (
                  <p className="mt-4 text-[20px] font-extrabold text-(--tpl-primary-text)">
                    {e.benefitText}
                  </p>
                )}
                <EventDetails event={e} className="mt-4" labelClassName="text-(--tpl-muted)" />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.gallery.length > 0 && (
        <Section id="photos" title="공간">
          <Gallery photos={view.gallery} fullPage={fullPage} />
        </Section>
      )}

      {view.faq.length > 0 && (
        <Section id="faq" title="자주 묻는 질문">
          <FaqList
            items={view.faq}
            className="divide-y divide-(--tpl-line) border-y border-(--tpl-line)"
          />
        </Section>
      )}

      <Section id="location" title="오시는 길">
        {view.location.guide && (
          <p className="text-[16px] leading-relaxed font-medium">{view.location.guide}</p>
        )}
        <InfoRows view={view} className="mt-2 divide-y divide-(--tpl-line)" />
        {view.location.mapUrl && <MapLink href={view.location.mapUrl} className="mt-2" />}
      </Section>

      <section
        aria-label="예약 안내"
        className="border-t border-(--tpl-line) bg-(--tpl-surface) px-5 py-14"
      >
        <div className="mx-auto max-w-4xl">
          {view.closing && (
            <p className="text-[22px] leading-snug font-bold @3xl:text-[28px]">{view.closing}</p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            {view.cta && <CtaButton cta={view.cta} className="rounded-md" />}
            {view.phone && (
              <PhoneButton phone={view.phone} className="rounded-md border-(--tpl-ink)" />
            )}
          </div>
          {view.instagram && <InstagramLink instagram={view.instagram} className="mt-4" />}
        </div>
      </section>

      <TemplateFooter view={view} className="text-left @3xl:text-center" />
      <StickyCta view={view} />
    </TemplateRoot>
  );
}
