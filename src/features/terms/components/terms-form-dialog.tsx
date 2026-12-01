import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { QueryError } from "@/components/molecules/query-error";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import {
  ACCEPTANCE_OPTIONS,
  TERMS_STATUS_OPTIONS,
  TERMS_TYPE_OPTIONS,
  termsSchema,
  type TermsFormValues,
} from "../lib/terms-schema";
import { useCreateTermsMutation, useTermsDetailQuery } from "../services";
import type {
  CreateTermsPayload,
  TermsAcceptanceType,
  TermsStatus,
  TermsType,
} from "../types";

const emptyValues: TermsFormValues = {
  title: "",
  type: "general",
  status: "active",
  acceptanceType: "required",
  summary: "",
  content: "",
  effectiveDate: "",
  expiryDate: "",
};

const dateOnly = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");
const toIso = (value: string) => (value ? new Date(`${value}T00:00:00`).toISOString() : undefined);

/**
 * The API has no update endpoint for terms: saving always creates a new
 * version. `basedOnId` pre-fills the form from an existing document.
 */
export function TermsFormDialog({
  open,
  onOpenChange,
  basedOnId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  basedOnId: string | null;
}) {
  const { showSuccess, showError } = useToast();
  const create = useCreateTermsMutation();
  const detail = useTermsDetailQuery(open ? basedOnId : null);

  const form = useForm<TermsFormValues>({
    resolver: yupResolver(termsSchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (!open) return;
    if (!basedOnId) {
      form.reset(emptyValues);
    } else if (detail.data) {
      const d = detail.data;
      form.reset({
        title: d.title,
        type: d.type,
        status: d.status === "superseded" ? "active" : d.status,
        acceptanceType: d.acceptanceType,
        summary: d.summary ?? "",
        content: d.content,
        effectiveDate: dateOnly(d.effectiveDate),
        expiryDate: dateOnly(d.expiryDate),
      });
    }
  }, [open, basedOnId, detail.data, form]);

  const onSubmit = async (values: TermsFormValues) => {
    const payload: CreateTermsPayload = {
      title: values.title,
      content: values.content,
      summary: values.summary || undefined,
      type: values.type as TermsType,
      status: values.status as TermsStatus,
      acceptanceType: values.acceptanceType as TermsAcceptanceType,
      effectiveDate: toIso(values.effectiveDate ?? ""),
      expiryDate: toIso(values.expiryDate ?? ""),
    };
    try {
      await create.mutateAsync(payload);
      showSuccess("Saved", "Document saved as a new version.");
      onOpenChange(false);
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Could not save the document."));
    }
  };

  const loadingBase = Boolean(basedOnId) && detail.isLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{basedOnId ? "New version" : "New document"}</DialogTitle>
          <DialogDescription>
            Documents are versioned: saving creates a new version and keeps
            earlier ones for your records.
          </DialogDescription>
        </DialogHeader>
        {loadingBase ? (
          <div className="space-y-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : detail.error ? (
          <QueryError
            title="We couldn't load this document"
            error={detail.error}
            onRetry={() => void detail.refetch()}
          />
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TERMS_TYPE_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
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
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TERMS_STATUS_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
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
                  name="acceptanceType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Acceptance</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ACCEPTANCE_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Summary (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content</FormLabel>
                    <FormControl>
                      <Textarea rows={10} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="effectiveDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Effective from (optional)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="expiryDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expires (optional)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={create.isPending}>
                  Save new version
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
