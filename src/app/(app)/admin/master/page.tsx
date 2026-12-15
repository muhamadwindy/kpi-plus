import { redirect } from "next/navigation";
import { ENTITIES } from "@/lib/master/entities";
import { requireRole } from "@/lib/viewer";

export default async function MasterIndexPage() {
  await requireRole("admin");
  redirect(`/admin/master/${ENTITIES[0].key}`);
}
