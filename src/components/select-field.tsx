import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

type Props = Omit<React.ComponentProps<typeof NativeSelect>, "children"> & {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  /** Teks opsi kosong; tanpa ini tidak ada opsi kosong. */
  emptyLabel?: string;
  errors?: string[];
};

export function SelectField({ name, label, options, emptyLabel, errors, ...props }: Props) {
  const id = props.id ?? `field-${name}`;
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        name={name}
        aria-invalid={errors ? true : undefined}
        aria-describedby={errors ? errorId : undefined}
        {...props}
      >
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
      {errors && (
        <p id={errorId} className="text-sm text-destructive">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
