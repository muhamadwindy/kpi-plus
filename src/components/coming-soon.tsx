import { Hammer } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

/** Placeholder halaman yang menunya sudah ada tapi fiturnya dikerjakan di tahap berikutnya. */
export function ComingSoon({ title, stage }: { title: string; stage: number }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={Hammer} title="Sedang dibangun" description={`Halaman ini dikerjakan di tahap ${stage}.`} />
    </>
  );
}
