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
