import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { RepeatValues } from "../lib/class-schema";
import { WEEKDAY_OPTIONS } from "../lib/sessions";

/** Inputs for a repeat rule, shared by "create class" and "edit pattern". */
export function RepeatFields({
  value,
  onChange,
  error,
  idPrefix,
}: {
  value: RepeatValues;
  onChange: (next: RepeatValues) => void;
  error?: { field: keyof RepeatValues; message: string } | null;
  idPrefix: string;
}) {
  const set = <K extends keyof RepeatValues>(key: K, next: RepeatValues[K]) =>
    onChange({ ...value, [key]: next });
  const id = (name: string) => `${idPrefix}-${name}`;
  const message = (field: keyof RepeatValues) =>
    error?.field === field ? (
      <p role="alert" className="text-destructive text-sm">
        {error.message}
      </p>
    ) : null;

  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <div className="grid gap-2">
        <Label htmlFor={id("frequency")}>Repeats</Label>
        <Select
          value={value.frequency}
          onValueChange={(next) =>
            set("frequency", next as RepeatValues["frequency"])
          }
        >
          <SelectTrigger id={id("frequency")} className="!h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={id("interval")}>
          Every how many {value.frequency === "daily" ? "days" : "weeks"}
        </Label>
        <Input
          id={id("interval")}
          type="number"
          min={1}
          value={Number.isNaN(value.interval) ? "" : value.interval}
          onChange={(event) => set("interval", event.target.valueAsNumber)}
        />
        {message("interval")}
      </div>

      {value.frequency === "weekly" ? (
        <fieldset className="grid gap-2 sm:col-span-2">
          <legend className="text-sm font-medium">Days</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_OPTIONS.map((day) => {
              const selected = value.daysOfWeek.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={selected}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm",
                    selected ? "border-primary bg-primary/10" : "border-border",
                  )}
                  onClick={() =>
                    set(
                      "daysOfWeek",
                      selected
                        ? value.daysOfWeek.filter((d) => d !== day.value)
                        : [...value.daysOfWeek, day.value].sort(),
                    )
                  }
                >
                  {day.label}
                </button>
              );
            })}
          </div>
          {message("daysOfWeek")}
        </fieldset>
      ) : null}

      {(
        [
          ["startDate", "First date", "date"],
          ["startTime", "Start time", "time"],
          ["endDate", "Last date (optional)", "date"],
        ] as const
      ).map(([field, label, type]) => (
        <div key={field} className="grid gap-2">
          <Label htmlFor={id(field)}>{label}</Label>
          <Input
            id={id(field)}
            type={type}
            value={value[field]}
            onChange={(event) => set(field, event.target.value)}
          />
          {message(field)}
        </div>
      ))}
    </div>
  );
}
