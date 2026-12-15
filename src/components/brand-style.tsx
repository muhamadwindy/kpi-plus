import { brandCss, getCompany } from "@/lib/company";

/** Warna brand dari Profil Perusahaan, menimpa default di globals.css. */
export async function BrandStyle() {
  const company = await getCompany();
  return (
    <style href="brand" precedence="high">
      {brandCss(company)}
    </style>
  );
}
