import { ComingSoon } from "@/components/coming-soon";
import { requireRole } from "@/lib/viewer";

export default async function Page() {
  await requireRole("approver");
  return <ComingSoon title="Persetujuan Lembar" stage={8} />;
}
