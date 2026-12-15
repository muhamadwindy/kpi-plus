"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { z } from "zod";
import { COMPANY_TAG } from "@/lib/company";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/db/queries/audit";
import { deleteFile, saveFile } from "@/lib/storage";
import { checkImage, companySchema, IMAGE_TYPES } from "@/lib/validation/company";
import type { FormState } from "@/lib/validation/auth";
import { requireRole } from "@/lib/viewer";

const TEXT_FIELDS = Object.keys(companySchema.shape);

export async function saveCompanyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole("admin");
  const parsed = companySchema.safeParse(Object.fromEntries(TEXT_FIELDS.map((f) => [f, formData.get(f) ?? ""])));
  const logo = checkImage(formData.get("logo"));
  const photo = checkImage(formData.get("ownerPhoto"));
  const fieldErrors = {
    ...(parsed.success ? {} : z.flattenError(parsed.error).fieldErrors),
    ...(logo.error ? { logo: [logo.error] } : {}),
    ...(photo.error ? { ownerPhoto: [photo.error] } : {}),
  };
  if (!parsed.success || logo.error || photo.error) return { fieldErrors };

  const existing = await db.companyProfile.findFirst({ orderBy: { id: "asc" } });
  // Nama file diacak; ekstensi dari tipe MIME yang sudah divalidasi.
  const upload = async (file: File | null, kind: string) =>
    file ? saveFile(`company/${kind}-${randomUUID()}.${IMAGE_TYPES[file.type as keyof typeof IMAGE_TYPES]}`, file) : null;

  try {
    const [logoUrl, ownerPhotoUrl] = await Promise.all([upload(logo.file, "logo"), upload(photo.file, "owner")]);
    const data = {
      ...parsed.data,
      ...(logoUrl ? { logoUrl } : {}),
      ...(ownerPhotoUrl ? { ownerPhotoUrl } : {}),
      ...(formData.get("removeLogo") === "1" && !logoUrl ? { logoUrl: null } : {}),
      ...(formData.get("removeOwnerPhoto") === "1" && !ownerPhotoUrl ? { ownerPhotoUrl: null } : {}),
    };
    const saved = existing
      ? await db.companyProfile.update({ where: { id: existing.id }, data })
      : await db.companyProfile.create({ data });
    await writeAudit(db, { actorId: user.id, entity: "company-profile", entityId: saved.id, before: existing, after: saved });

    if (existing?.logoUrl && existing.logoUrl !== saved.logoUrl) await deleteFile(existing.logoUrl);
    if (existing?.ownerPhotoUrl && existing.ownerPhotoUrl !== saved.ownerPhotoUrl) await deleteFile(existing.ownerPhotoUrl);
  } catch (err) {
    console.error("saveCompanyAction", err);
    return { error: "Profil gagal disimpan. Coba lagi." };
  }

  updateTag(COMPANY_TAG);
  return { success: "Profil perusahaan tersimpan." };
}
