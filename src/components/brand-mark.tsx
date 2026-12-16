import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getCompany } from "@/lib/company";
import { companyAsset } from "@/lib/validation/company";
import { cn } from "@/lib/utils";

function Mark({ name, logo, className }: { name: string; logo: string | null; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo dari route API sendiri
        <img src={logo} alt="" className="size-9 rounded-lg object-contain" />
      ) : (
        <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          {name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase()}
        </span>
      )}
      <span className="grid leading-tight">
        <span className="font-semibold">KPI Plus</span>
        <span className="text-xs text-muted-foreground">{name}</span>
      </span>
    </span>
  );
}

/** Selagi profil perusahaan dimuat: jangan tampilkan nama bawaan yang nanti berganti. */
function MarkSkeleton({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} role="status" aria-label="Memuat profil perusahaan">
      <Skeleton className="size-9 rounded-lg" />
      <span className="grid gap-1 leading-tight">
        <span className="font-semibold">KPI Plus</span>
        <Skeleton className="h-3 w-24" />
      </span>
    </span>
  );
}

async function CompanyMark({ className }: { className?: string }) {
  const c = await getCompany();
  return <Mark name={c.name} logo={c.hasLogo ? companyAsset("logo", c.version) : null} className={className} />;
}

/** Logo + nama aplikasi dan perusahaan, dari Profil Perusahaan. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <Suspense fallback={<MarkSkeleton className={className} />}>
      <CompanyMark className={className} />
    </Suspense>
  );
}
