import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm, useFieldArray, type Resolver } from "react-hook-form";
import * as yup from "yup";
import { useUseTemplateMutation, useTemplatesQuery } from "../services";
import { useLocationsQuery } from "@/features/locations/services";
import { trainerDisplayName } from "@/features/trainers/lib/trainer-display";
import { useTrainersQuery } from "@/features/trainers/services";
import { toApiTime } from "../lib/sessions";
import { gymNow } from "@/lib/gym-time";
import type { ClassTemplate } from "../types";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { TimeSelect } from "@/components/ui/time-select";
import * as React from "react";

const useTemplateSchema = yup.object({
  templateClassId: yup.string().required("Template is required"),
  locationId: yup.string().required("Location is required"),
  trainerId: yup.string().optional(),
  schedules: yup
    .array()
    .of(
      yup.object({
        date: yup
          .string()
          .required("Date is required")
          .test(
            "not-past",
            "Date cannot be in the past",
            (value) => !value || value >= gymNow().date,
          ),
        startTime: yup.string().required("Start time is required"),
        endTime: yup
          .string()
          .required("End time is required")
          .test(
            "after-start",
            "End must be after the start",
            function (value) {
              const start = this.parent.startTime as string | undefined;
              return !value || !start || value > start;
            },
          ),
        notes: yup.string().optional(),
      }),
    )
    .defined(),
});

type UseTemplateFormValues = yup.InferType<typeof useTemplateSchema>;

interface UseTemplateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedTemplate: ClassTemplate | null;
  onSuccess: () => void;
}

export function UseTemplateModal({
  open,
  onOpenChange,
  selectedTemplate,
  onSuccess,
}: UseTemplateModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: createFromTemplate, isPending } = useUseTemplateMutation();
  const { data: templates } = useTemplatesQuery();
  const { data: locations } = useLocationsQuery();

  const form = useForm<UseTemplateFormValues>({
    resolver: yupResolver(useTemplateSchema) as unknown as Resolver<UseTemplateFormValues>,
    defaultValues: {
      templateClassId: selectedTemplate?.id || "",
      locationId: "",
      trainerId: "",
      schedules: [],
    },
  });

  const selectedLocationId = form.watch("locationId");
  const trainers = useTrainersQuery(
    selectedLocationId ? { locationId: selectedLocationId } : {},
    { enabled: Boolean(selectedLocationId) },
  );

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "schedules",
  });

  React.useEffect(() => {
    if (selectedTemplate) {
      form.setValue("templateClassId", selectedTemplate.id);
    }
  }, [selectedTemplate, form]);

  const onSubmit = async (data: UseTemplateFormValues) => {
    try {
      const payload = {
        templateClassId: data.templateClassId,
        locationId: data.locationId,
        trainerId:
          data.trainerId === "none" ? undefined : data.trainerId || undefined,
        // Without sessions, the API uses the template's upcoming ones.
        schedules: data.schedules.length
          ? data.schedules.map((s) => ({
              date: s.date,
              startTime: toApiTime(s.startTime),
              endTime: toApiTime(s.endTime),
              notes: s.notes || undefined,
            }))
          : undefined,
      };
      await createFromTemplate(payload);
      showSuccess("Success", "Class created from template successfully!");
      form.reset({
        templateClassId: "",
        locationId: "",
        trainerId: "",
        schedules: [],
      });
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to use template."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Use Template</DialogTitle>
          <DialogDescription>
            Create a class from a template for your location
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 py-4"
          >
            <FormField
              control={form.control}
              name="templateClassId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Template *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a template" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {templates?.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid items-start grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="locationId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a location" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {locations?.map((location) => (
                          <SelectItem key={location.id} value={location.id}>
                            {location.locationName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="trainerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Trainer (Optional)</FormLabel>
                    <Select
                      disabled={!selectedLocationId || trainers.isLoading}
                      onValueChange={(value) =>
                        field.onChange(value === "none" ? undefined : value)
                      }
                      value={field.value || "none"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="No trainer assigned" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">No Trainer</SelectItem>
                        {(trainers.data ?? []).map((member) => (
                          <SelectItem key={member.id} value={member.id}>
                            {trainerDisplayName(member)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <FormLabel>Sessions (optional)</FormLabel>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    append({
                      date: "",
                      startTime: "",
                      endTime: "",
                      notes: "",
                    })
                  }
                >
                  <IconPlus className="h-4 w-4 " />
                  Add Session
                </Button>
              </div>
              {fields.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Leave empty to use the template's upcoming sessions, or add
                  your own dates.
                </p>
              ) : null}
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="grid items-start grid-cols-4 gap-2 mb-2 items-end"
                >
                  <FormField
                    control={form.control}
                    name={`schedules.${index}.date`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">Date *</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`schedules.${index}.startTime`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">Start Time *</FormLabel>
                        <FormControl>
                          <TimeSelect
                            value={field.value ?? ""}
                            onChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`schedules.${index}.endTime`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">End Time *</FormLabel>
                        <FormControl>
                          <TimeSelect
                            value={field.value ?? ""}
                            onChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(index)}
                    aria-label="Remove session"
                  >
                    <IconTrash className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  form.reset({
                    templateClassId: "",
                    locationId: "",
                    trainerId: "",
                    schedules: [],
                  });
                }}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Create Class
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
