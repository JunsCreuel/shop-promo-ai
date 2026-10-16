import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import type { IconName } from "@/components/ui/Icon";

/**
 * 아직 만들지 않은 화면 자리 ("준비 중").
 * 각 모듈이 자기 page.tsx 를 만들면서 이 컴포넌트를 지운다.
 */
export function ComingSoon({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <div>
      <PageHeader title={title} description={description} />
      <EmptyState
        icon={icon}
        title="준비 중이에요"
        description="이 화면은 곧 열려요. 조금만 기다려 주세요."
      />
      {children}
    </div>
  );
}
