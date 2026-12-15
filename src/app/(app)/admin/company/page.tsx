import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { getCompany } from "@/lib/company";
import { requireRole } from "@/lib/viewer";
import { CompanyForm } from "./company-form";
import { ResetDemoCard } from "./reset-demo";

export const metadata: Metadata = { title: "Profil Perusahaan · KPI Plus" };

export default async function CompanyPage() {
  await requireRole("admin");
  const company = await getCompany();
  return (
    <>
      <PageHeader title="Profil Perusahaan" description="Identitas, warna, kontak, dan isi halaman Tentang Proyek." />
      <div className="grid gap-6">
        <CompanyForm company={company} />
        <ResetDemoCard />
      </div>
    </>
  );
}
