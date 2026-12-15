import { PageHeader } from "@/components/page-header";
import { ENTITIES } from "@/lib/master/entities";
import { MasterTabs } from "./_components/master-tabs";

export default function MasterLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Data Master" description="Struktur organisasi, pegawai, dan KPI yang menjadi dasar lembar penilaian." />
      <MasterTabs tabs={ENTITIES.map((e) => ({ href: `/admin/master/${e.key}`, label: e.label }))} />
      {children}
    </>
  );
}
