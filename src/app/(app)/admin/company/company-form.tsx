"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Company } from "@/lib/company";
import { companyAsset } from "@/lib/validation/company";
import { saveCompanyAction } from "./actions";

function TextArea({ name, label, defaultValue, errors, rows = 3 }: { name: string; label: string; defaultValue: string | null; errors?: string[]; rows?: number }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Textarea id={name} name={name} rows={rows} defaultValue={defaultValue ?? ""} aria-invalid={errors ? true : undefined} />
      {errors && <p className="text-sm text-destructive">{errors[0]}</p>}
    </div>
  );
}

function ColorField({ name, label, defaultValue, errors }: { name: string; label: string; defaultValue: string; errors?: string[] }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`Pilih ${label.toLowerCase()}`}
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
          onChange={(e) => setValue(e.target.value)}
          className="h-9 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
        />
        <Input id={name} name={name} value={value} onChange={(e) => setValue(e.target.value)} className="font-mono" maxLength={7} />
      </div>
      {errors && <p className="text-sm text-destructive">{errors[0]}</p>}
    </div>
  );
}

function ImageField({ name, removeName, label, current, errors }: { name: string; removeName: string; label: string; current: string | null; errors?: string[] }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex items-center gap-3">
        {current && (
          // eslint-disable-next-line @next/next/no-img-element -- gambar dari route API sendiri
          <img src={current} alt="" className="size-14 shrink-0 rounded-lg border object-contain p-1" />
        )}
        <Input id={name} name={name} type="file" accept="image/png,image/jpeg,image/webp" />
      </div>
      {current && (
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name={removeName} value="1" className="size-4" /> Hapus gambar saat ini
        </label>
      )}
      <p className="text-xs text-muted-foreground">PNG, JPG, atau WebP, maksimal 1 MB.</p>
      {errors && <p className="text-sm text-destructive">{errors[0]}</p>}
    </div>
  );
}

export function CompanyForm({ company }: { company: Company }) {
  const [state, dispatch] = useActionState(saveCompanyAction, {});
  const [pending, startTransition] = useTransition();
  const e = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.success) toast.success(state.success);
  }, [state]);

  const asset = (kind: "logo" | "owner-photo", has: boolean) => (has ? companyAsset(kind, company.version) : null);

  return (
    <form
      // onSubmit (bukan prop action) supaya isian tidak dikosongkan ulang saat validasi gagal.
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className="grid max-w-3xl gap-6"
    >
      <Card>
        <CardHeader>
          <CardTitle>Identitas</CardTitle>
          <CardDescription>Tampil di landing page, halaman masuk, dan sidebar.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormField name="name" label="Nama perusahaan" defaultValue={company.name} required errors={e.name} />
          <FormField name="tagline" label="Tagline" defaultValue={company.tagline ?? ""} errors={e.tagline} />
          <TextArea name="description" label="Deskripsi singkat" defaultValue={company.description} errors={e.description} />
          <ImageField name="logo" removeName="removeLogo" label="Logo" current={asset("logo", company.hasLogo)} errors={e.logo} />
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField name="primaryColor" label="Warna utama" defaultValue={company.primaryColor} errors={e.primaryColor} />
            <ColorField name="accentColor" label="Warna aksen" defaultValue={company.accentColor} errors={e.accentColor} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kontak</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField name="address" label="Alamat" defaultValue={company.address ?? ""} errors={e.address} />
          </div>
          <FormField name="email" label="Email" type="email" defaultValue={company.email ?? ""} errors={e.email} />
          <FormField name="phone" label="Telepon" defaultValue={company.phone ?? ""} errors={e.phone} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Halaman Tentang Proyek</CardTitle>
          <CardDescription>Profil pembuat aplikasi yang tampil di /about.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormField name="ownerName" label="Nama pemilik" defaultValue={company.ownerName ?? ""} errors={e.ownerName} />
          <ImageField name="ownerPhoto" removeName="removeOwnerPhoto" label="Foto" current={asset("owner-photo", company.hasOwnerPhoto)} errors={e.ownerPhoto} />
          <TextArea name="ownerBio" label="Bio" rows={4} defaultValue={company.ownerBio} errors={e.ownerBio} />
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField name="githubUrl" label="GitHub" placeholder="https://github.com/…" defaultValue={company.githubUrl ?? ""} errors={e.githubUrl} />
            <FormField name="linkedinUrl" label="LinkedIn" placeholder="https://linkedin.com/in/…" defaultValue={company.linkedinUrl ?? ""} errors={e.linkedinUrl} />
            <FormField name="portfolioUrl" label="Portofolio" placeholder="https://…" defaultValue={company.portfolioUrl ?? ""} errors={e.portfolioUrl} />
          </div>
        </CardContent>
      </Card>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Menyimpan…" : "Simpan profil"}
      </Button>
    </form>
  );
}
