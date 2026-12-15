import { LayoutDashboard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { getViewer } from "@/lib/viewer";

export default async function DashboardPage() {
  const { user } = await getViewer();
  return (
    <>
      <PageHeader title={`Halo, ${user.name.split(" ")[0]}`} description="Ringkasan kinerja periode berjalan." />
      <EmptyState icon={LayoutDashboard} title="Dashboard sedang dibangun" description="Kartu ringkasan dan grafik dikerjakan di tahap 10." />
    </>
  );
}
