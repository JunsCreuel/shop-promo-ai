import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      <EmptyState
        icon="info"
        title="페이지를 찾을 수 없어요"
        description="주소가 바뀌었거나 없어진 페이지예요."
        action={<ButtonLink href="/">처음으로</ButtonLink>}
      />
    </div>
  );
}
