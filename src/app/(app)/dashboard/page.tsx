import { ArrowRight, CalendarRange, FileText, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HorizontalBars, TrendLine } from "@/components/charts";
import { EmptyState } from "@/components/empty-state";
import { GradeBadge } from "@/components/grade-badge";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { defaultPeriod, listPeriods } from "@/lib/db/queries/periods";
import { adminDashboard, appreciationBoard, employeeDashboard } from "@/lib/dashboard/queries";
import { ScoreRing } from "@/components/score-ring";
import { CelebrateOnMount } from "@/components/celebrate-on-mount";
import { STATUS_LABEL } from "@/lib/domain/workflow";
import { formatRelative } from "@/lib/format";
import { PERSPECTIVE_LABEL } from "@/lib/master/entities";
import { listApprovals } from "@/lib/sheets/queries";
import { getViewer } from "@/lib/viewer";
import { AdminDashboard } from "./admin-dashboard";

export const metadata: Metadata = { title: "Dashboard · KPI Plus" };

async function AdminSection() {
  const [period, periods] = await Promise.all([defaultPeriod(db), listPeriods(db)]);
  if (!period) {
    return <EmptyState icon={CalendarRange} title="Belum ada periode" description="Buat periode di halaman Periode untuk mulai." />;
  }
  const entries = await Promise.all(
    periods.map(async (p) => ({ period: { id: p.id, name: p.name }, data: await adminDashboard(db, p.id) })),
  );
  return <AdminDashboard entries={entries} initialId={period.id} periods={periods.map((p) => ({ value: String(p.id), label: p.name }))} />;
}

async function ApproverSection({ employeeId }: { employeeId: number }) {
  const { waiting, team } = await listApprovals(db, employeeId);
  const counts = new Map<string, number>();
  for (const s of team) counts.set(s.status, (counts.get(s.status) ?? 0) + 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tim Anda</CardTitle>
        <CardDescription>
          {team.length} lembar bawahan di periode berjalan
          {counts.size > 0 && ": " + [...counts].map(([s, n]) => `${n} ${STATUS_LABEL[s as keyof typeof STATUS_LABEL].toLowerCase()}`).join(", ")}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            <span className="text-2xl font-semibold tabular-nums">{waiting.length}</span> menunggu keputusan Anda
          </p>
          <Button asChild variant="outline" size="sm" className="sm:ml-auto">
            <Link href="/approvals">
              Buka antrean <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
        {waiting.length > 0 && (
          <ul className="grid divide-y rounded-lg border">
            {waiting.slice(0, 5).map((s) => (
              <li key={s.id}>
                <Link href={`/approvals/${s.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted/50">
                  <span className="min-w-0 flex-1 font-medium">{s.name}</span>
                  {s.onBehalf && <Badge variant="warning">Delegasi</Badge>}
                  <StatusBadge status={s.status} />
                  {s.submittedAt && <span className="text-xs text-muted-foreground">{formatRelative(s.submittedAt)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

async function EmployeeSection({ employeeId }: { employeeId: number }) {
  const { trend, current } = await employeeDashboard(db, employeeId);
  if (!current) {
    return <EmptyState icon={FileText} title="Belum ada lembar KPI" description="Lembar Anda akan muncul di sini setelah admin mengirimkannya." />;
  }
  const scored = trend.filter((t) => t.score !== null);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Lembar {current.period}</CardTitle>
          <CardDescription>Skor sementara dihitung dari realisasi yang sudah diisi</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {current.status === "DONE" && (current.score ?? 0) >= 100 && <CelebrateOnMount id={`sheet-${current.id}`} />}
          <div data-tour="score" className="grid gap-3">
            <StatusBadge status={current.status} />
            <ScoreRing score={current.score} />
          </div>
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href={`/sheets/${current.id}`}>
              Buka lembar <ArrowRight aria-hidden />
            </Link>
          </Button>
          {scored.length > 1 && (
            <div className="grid gap-2">
              <p className="text-sm font-medium">Tren skor</p>
              <TrendLine label="Skor per periode" reference={100} data={trend.map((t) => ({ label: String(t.year), value: t.score }))} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Capaian per indikator</CardTitle>
          <CardDescription>Garis putus-putus = target 100%. Capaian di atas 120% dihitung 120%.</CardDescription>
        </CardHeader>
        <CardContent>
          {current.items.every((i) => i.achievement === null) ? (
            <p className="text-sm text-muted-foreground">Isi realisasi di lembar untuk melihat capaian.</p>
          ) : (
            <HorizontalBars
              label="Capaian per indikator"
              reference={100}
              domain={[0, 150]}
              format={(v) => `${v.toFixed(1)}%`}
              data={current.items.map((i) => ({
                label: i.name,
                value: i.achievement,
                hint: `${PERSPECTIVE_LABEL[i.perspective]} · bobot ${i.weight}`,
              }))}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

async function AppreciationSection() {
  const board = await appreciationBoard(db);
  if (!board) return null;
  return (
    <Card data-tour="board" className="overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="size-5 text-highlight" aria-hidden /> Papan apresiasi {board.period}
        </CardTitle>
        <CardDescription>Skor tertinggi dari {board.total} lembar yang sudah selesai</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-label="Top 5 pegawai">
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">Top 5 pegawai</h3>
          <ol className="grid gap-1.5">
            {board.people.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 odd:bg-muted/40">
                <span
                  className={
                    i === 0
                      ? "grid size-7 shrink-0 place-items-center rounded-full bg-highlight text-sm font-semibold text-black"
                      : "grid size-7 shrink-0 place-items-center rounded-full border text-sm font-medium text-muted-foreground"
                  }
                >
                  {i + 1}
                </span>
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{p.position}</span>
                </span>
                <GradeBadge score={p.score} showScore />
              </li>
            ))}
          </ol>
        </section>
        <section aria-label="Top 3 unit">
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">Top 3 unit (rata-rata skor)</h3>
          <ol className="grid gap-2">
            {board.units.map((u, i) => (
              <li key={u.name} className="grid gap-1 rounded-lg border p-3">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">
                    {i + 1}. {u.name}
                  </span>
                  <span className="font-semibold tabular-nums">{u.average.toFixed(2)}</span>
                </span>
                <span className="text-xs text-muted-foreground">{u.count} pegawai</span>
              </li>
            ))}
          </ol>
        </section>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const { user, employee, roles } = await getViewer();
  const sections = [
    roles.isAdmin && { title: "Ringkasan organisasi", node: <AdminSection /> },
    roles.isApprover && employee && { title: "Persetujuan", node: <ApproverSection employeeId={employee.id} /> },
    roles.isEmployee && employee && { title: "Kinerja saya", node: <EmployeeSection employeeId={employee.id} /> },
  ].filter((s) => s !== false && s !== null && s !== undefined);

  return (
    <>
      <PageHeader title={`Halo, ${user.name.split(" ")[0]}`} description="Ringkasan kinerja periode berjalan." />
      <div className="grid gap-10">
        <AppreciationSection />
        {sections.map((s) => (
          <section key={s.title} className="grid gap-4">
            {sections.length > 1 && <h2 className="text-lg font-semibold">{s.title}</h2>}
            {s.node}
          </section>
        ))}
      </div>
    </>
  );
}
