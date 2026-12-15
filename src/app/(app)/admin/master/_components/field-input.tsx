"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FieldDef, OptionMap } from "@/lib/master/entities";

type Props = { field: FieldDef; options: OptionMap; defaultValue: string; errors?: string[] };

export function resolveOptions(field: FieldDef, options: OptionMap) {
  if (!field.options) return [];
  return typeof field.options === "string" ? (options[field.options] ?? []) : field.options;
}

export function FieldInput({ field, options, defaultValue, errors }: Props) {
  const id = `field-${field.name}`;
  const errorId = `${id}-error`;
  const invalid = errors ? { "aria-invalid": true, "aria-describedby": errorId } : {};

  if (field.type === "boolean") {
    return (
      <div className="flex items-center gap-2">
        {/* Nilai "false" terkirim saat checkbox tidak dicentang; jika dicentang, "on" menimpanya. */}
        <input type="hidden" name={field.name} value="false" />
        <input
          id={id}
          type="checkbox"
          name={field.name}
          defaultChecked={defaultValue !== "false"}
          className="size-4 accent-[var(--primary)]"
        />
        <Label htmlFor={id}>{field.label}</Label>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>
        {field.label}
        {!field.required && <span className="font-normal text-muted-foreground">(opsional)</span>}
      </Label>
      {field.type === "select" ? (
        <NativeSelect id={id} name={field.name} defaultValue={defaultValue} required={field.required} {...invalid}>
          <option value="">{field.required ? "Pilih…" : "Tidak ada"}</option>
          {resolveOptions(field, options).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      ) : (
        <Input
          id={id}
          name={field.name}
          type={field.type === "date" ? "date" : "text"}
          inputMode={field.type === "number" ? "decimal" : undefined}
          defaultValue={defaultValue}
          required={field.required}
          placeholder={field.placeholder}
          autoComplete="off"
          {...invalid}
        />
      )}
      {errors && (
        <p id={errorId} className="text-sm text-destructive">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
