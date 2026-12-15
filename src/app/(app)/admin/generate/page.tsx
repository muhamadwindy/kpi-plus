import { ComingSoon } from "@/components/coming-soon";
import { requireRole } from "@/lib/viewer";

export default async function Page() {
  await requireRole("admin");
  return <ComingSoon title="Generate & Blast" stage={6} />;
}
