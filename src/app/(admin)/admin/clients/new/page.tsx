import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ClientForm } from "@/components/admin/ClientForm";

export const metadata: Metadata = { title: "가게 추가" };

export default async function NewClientPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="가게 추가" />
      <ClientForm />
    </div>
  );
}
