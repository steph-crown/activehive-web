import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { Input } from "@/components/ui/input";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

/** A number input that stores `null` when empty and never hides a typed 0. */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  step = "1",
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  step?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              type="number"
              min={0}
              step={step}
              placeholder={placeholder}
              onFocus={(event) => event.target.select()}
              {...field}
              value={field.value ?? ""}
              onChange={(event) => {
                const parsed = event.target.valueAsNumber;
                field.onChange(Number.isNaN(parsed) ? null : parsed);
              }}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
