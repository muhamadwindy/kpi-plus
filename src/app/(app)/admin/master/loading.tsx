import { TableSkeleton } from "@/components/page-skeleton";

// Di dalam layout Data Master, jadi judul dan tab tetap tampil selagi tabel dimuat.
export default function Loading() {
  return <TableSkeleton />;
}
