import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ENTITIES, getEntity, isEntityKey } from "@/lib/master/entities";
import { getHandler, listOptions } from "@/lib/master/server";
import { requireRole } from "@/lib/viewer";
import { MasterView } from "../_components/master-view";

export function generateStaticParams() {
  return ENTITIES.map((e) => ({ entity: e.key }));
}

export async function generateMetadata({ params }: PageProps<"/admin/master/[entity]">): Promise<Metadata> {
  const def = getEntity((await params).entity);
  return { title: `${def?.label ?? "Data Master"} · KPI Plus` };
}

export default async function MasterEntityPage({ params }: PageProps<"/admin/master/[entity]">) {
  await requireRole("admin");
  const { entity } = await params;
  const def = getEntity(entity);
  if (!def || !isEntityKey(entity)) notFound();

  const [rows, options] = await Promise.all([getHandler(entity).list(db), listOptions(db)]);
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">{def.description}</p>
      <MasterView def={def} rows={rows} options={options} />
    </>
  );
}
