import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka halaman selagi data dimuat (navigasi menu dan render pertama). */
export function PageSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Memuat halaman">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

/** Kerangka tabel: toolbar lalu beberapa baris. */
export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="grid gap-3" role="status" aria-label="Memuat data">
      <div className="flex gap-2">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="ml-auto h-9 w-28" />
      </div>
      <div className="grid gap-2 rounded-xl border p-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-8" />
        ))}
      </div>
    </div>
  );
}

/** Garis progres di atas layar selama navigasi berjalan. */
export function NavProgress() {
  return (
    <span aria-hidden className="fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden bg-primary/20">
      <span className="block h-full w-1/3 animate-[nav-progress_1s_ease-in-out_infinite] bg-primary" />
    </span>
  );
}
