import { ComingSoon } from "@/components/coming-soon";
import { requireRole } from "@/lib/viewer";

export default async function Page() {
  await requireRole("admin");
  return <ComingSoon title="Audit Log" stage={11} />;
}
