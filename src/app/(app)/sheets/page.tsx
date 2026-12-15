import { ComingSoon } from "@/components/coming-soon";
import { requireRole } from "@/lib/viewer";

export default async function Page() {
  await requireRole("employee");
  return <ComingSoon title="Lembar KPI Saya" stage={7} />;
}
