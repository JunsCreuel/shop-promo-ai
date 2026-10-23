"use client";

import { useState } from "react";
import { Button, Icon, Spinner } from "@/components/ui";
import {
  BANNER_SIZES,
  BANNER_SIZE_SHORT_LABELS,
  BANNER_SIZE_SPECS,
  bannerFileName,
  bannerImageUrl,
  type BannerSize,
  type BannerType,
} from "@/lib/banner/spec";

/**
 * 4단계: 세 크기 미리보기 + 내려받기.
 * 이미지는 저장된 문구와 지금 가게 정보로 서버가 그때그때 그린다 (/api/banner/...).
 * version(저장 시각)이 바뀌면 새로 받아 온다.
 */
export function BannerPreview({
  shopId,
  shopName,
  bannerType,
  targetId,
  version,
}: {
  shopId: string;
  shopName: string;
  bannerType: BannerType;
  targetId?: string;
  version: string;
}) {
  const [downloading, setDownloading] = useState(false);

  /** 세 장을 차례로 내려받는다 (브라우저가 "여러 파일 내려받기 허용"을 물을 수 있음) */
  async function downloadAll() {
    setDownloading(true);
    for (const size of BANNER_SIZES) {
      const link = document.createElement("a");
      link.href = bannerImageUrl(shopId, bannerType, size, { targetId, version, download: true });
      link.download = bannerFileName(shopName, bannerType, size);
      document.body.appendChild(link);
      link.click();
      link.remove();
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    setDownloading(false);
  }

  return (
    <div className="space-y-4">
      {/* 세 장을 같은 높이로 나란히. 휴대폰에서는 옆으로 밀어서 본다 */}
      <div className="-mx-5 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0">
        {BANNER_SIZES.map((size) => (
          <PreviewCard key={size} shopId={shopId} shopName={shopName} bannerType={bannerType} targetId={targetId} version={version} size={size} />
        ))}
      </div>
      <Button onClick={downloadAll} loading={downloading} variant="secondary" block>
        <Icon name="download" className="h-5 w-5" />세 장 모두 다운로드
      </Button>
      <p className="text-sm leading-relaxed text-muted">휴대폰에서는 미리보기 이미지를 길게 눌러 사진첩에 바로 저장할 수도 있어요.</p>
    </div>
  );
}

function PreviewCard({
  shopId,
  shopName,
  bannerType,
  targetId,
  version,
  size,
}: {
  shopId: string;
  shopName: string;
  bannerType: BannerType;
  targetId?: string;
  version: string;
  size: BannerSize;
}) {
  const spec = BANNER_SIZE_SPECS[size];
  const src = bannerImageUrl(shopId, bannerType, size, { targetId, version });
  // 불러오기에 실패한 주소 (저장 후 주소가 바뀌면 다시 시도)
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  return (
    <figure className="shrink-0 snap-center space-y-2">
      <div
        className="relative h-[300px] overflow-hidden rounded-xl border border-line bg-subtle sm:h-[320px]"
        style={{ aspectRatio: `${spec.width} / ${spec.height}` }}
      >
        {/* 이미지 뒤에 빙글빙글: 이미지가 다 오면 그 위를 덮는다 (화면이 준비되기 전에 다 와도 괜찮게) */}
        <div className="absolute inset-0 flex items-center justify-center p-3 text-center text-sm text-muted">
          {failed ? "미리보기를 불러오지 못했어요" : <Spinner className="h-6 w-6" />}
        </div>
        {!failed && (
          // 로그인한 사람만 받을 수 있는, 그때그때 그린 이미지라서 next/image 대신 img 를 쓴다
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt={`${BANNER_SIZE_SHORT_LABELS[size]} 배너 미리보기`}
            className="relative h-full w-full object-contain"
            onError={() => setFailedSrc(src)}
          />
        )}
      </div>
      <figcaption className="flex flex-col gap-2">
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{BANNER_SIZE_SHORT_LABELS[size]}</span>
          <span className="block text-xs text-muted">
            {spec.width}×{spec.height}
          </span>
        </span>
        <a
          href={bannerImageUrl(shopId, bannerType, size, { targetId, version, download: true })}
          download={bannerFileName(shopName, bannerType, size)}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-subtle"
        >
          <Icon name="download" className="h-4 w-4" />
          다운로드
        </a>
      </figcaption>
    </figure>
  );
}
