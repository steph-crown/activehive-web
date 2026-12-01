import type { Control, FieldValues, Path } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTrainersQuery } from "@/features/trainers/services";
import { CLASS_CATEGORIES, CLASS_DIFFICULTIES } from "../constants";

/** Name, size, category and trainer fields shared by create and update. */
export function ClassDetailsFields<T extends FieldValues>({
  control,
  locationId,
  currentTrainer,
}: {
  control: Control<T>;
  /** Limits the trainer list to this branch. */
  locationId?: string | null;
  /** Kept selectable even if they're no longer listed for the branch. */
  currentTrainer?: { id: string; firstName: string; lastName: string } | null;
}) {
  const trainers = useTrainersQuery(locationId ? { locationId } : {});
  const options = (trainers.data ?? []).map((trainer) => ({
    id: trainer.id,
    label: `${trainer.firstName} ${trainer.lastName}`.trim() || trainer.email,
  }));
  if (currentTrainer && !options.some((o) => o.id === currentTrainer.id)) {
    options.unshift({
      id: currentTrainer.id,
      label: `${currentTrainer.firstName} ${currentTrainer.lastName}`.trim(),
    });
  }

  const name = (field: string) => field as Path<T>;

  return (
    <>
      <FormField
        control={control}
        name={name("name")}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Name *</FormLabel>
            <FormControl>
              <Input placeholder="Morning Yoga" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={name("description")}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description (Optional)</FormLabel>
            <FormControl>
              <Textarea rows={3} placeholder="A relaxing morning session" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {(
          [
            ["capacity", "Capacity *"],
            ["duration", "Duration (minutes) *"],
          ] as const
        ).map(([key, label]) => (
          <FormField
            key={key}
            control={control}
            name={name(key)}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    onFocus={(event) => event.target.select()}
                    {...field}
                    value={field.value ?? ""}
                    onChange={(event) =>
                      field.onChange(
                        event.target.value === ""
                          ? ""
                          : event.target.valueAsNumber,
                      )
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        {(
          [
            ["category", "Category *", CLASS_CATEGORIES],
            ["difficulty", "Difficulty *", CLASS_DIFFICULTIES],
          ] as const
        ).map(([key, label, values]) => (
          <FormField
            key={key}
            control={control}
            name={name(key)}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{label}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="!h-10 w-full">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {/* Keep a stored value that isn't in the standard list. */}
                    {[...new Set([...values, field.value].filter(Boolean))].map(
                      (value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        <FormField
          control={control}
          name={name("trainerId")}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Trainer (Optional)</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={field.value}
                disabled={trainers.isLoading}
              >
                <FormControl>
                  <SelectTrigger className="!h-10 w-full">
                    <SelectValue placeholder="No trainer assigned" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="none">No Trainer</SelectItem>
                  {options.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {trainers.isError ? (
                <p className="text-destructive text-sm">Trainers couldn't be loaded.</p>
              ) : trainers.isSuccess && options.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No trainers at this location yet.
                </p>
              ) : null}
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </>
  );
}
