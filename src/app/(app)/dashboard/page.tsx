import { requireSession } from "@/lib/session";

export default async function DashboardPage() {
  const { user } = await requireSession();
  return (
    <div>
      <h1 className="text-2xl font-semibold">Halo, {user.name}</h1>
      <p className="mt-1 text-muted-foreground">Dashboard menyusul di tahap 10.</p>
    </div>
  );
}
