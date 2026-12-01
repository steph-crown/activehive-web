import { useRef } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { IconCircleCheckFilled, IconFileText, IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useAccess } from "@/features/access/hooks/use-access";
import { PERMISSIONS } from "@/features/access/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { formatDisplayDate } from "@/lib/display-datetime";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import {
  useDeleteMemberDocumentMutation,
  useUploadMemberDocumentMutation,
} from "../services";
import type { MemberDocumentEntry } from "../types";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT =
  ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.gif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*";

const schema = yup.object({
  label: yup.string().trim().required("Give the document a label").max(200, "Keep the label under 200 characters"),
  file: yup
    .mixed<File>()
    .required("Choose a file")
    .test("size", "The file is larger than 10MB", (file) => !file || file.size <= MAX_BYTES),
});
type Values = yup.InferType<typeof schema>;

type Props = { memberId: string; documents: MemberDocumentEntry[] };

/** Documents tab: list, upload and delete. */
export function MemberDocumentsPanel({ memberId, documents }: Props) {
  const { can } = useAccess();
  const canManage = can(PERMISSIONS.membersDocumentsManage);
  const { showSuccess, showError } = useToast();
  const upload = useUploadMemberDocumentMutation();
  const remove = useDeleteMemberDocumentMutation();
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { label: "" },
  });

  const onSubmit = (values: Values) => {
    upload.mutate(
      { memberId, file: values.file, label: values.label.trim() },
      {
        onSuccess: () => {
          showSuccess("Document uploaded", `${values.label.trim()} was added.`);
          form.reset({ label: "" });
          if (fileInput.current) fileInput.current.value = "";
        },
        onError: (error) =>
          showError("Couldn't upload", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  const onDelete = (doc: MemberDocumentEntry) => {
    if (!window.confirm(`Delete "${doc.label}"? This can't be undone.`)) return;
    remove.mutate(
      { memberId, documentId: doc.id },
      {
        onSuccess: () => showSuccess("Document deleted", `${doc.label} was removed.`),
        onError: (error) =>
          showError("Couldn't delete", getApiErrorMessage(error, "Please try again.")),
      },
    );
  };

  return (
    <Card className="rounded-md border-[#F4F4F4] bg-white p-6 shadow-none">
      <h3 className="text-lg font-semibold">Member documents</h3>
      <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
        Waivers, ID copies and medical clearances. Only your gym sees these.
      </p>

      {canManage ? (
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-4 grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]"
          >
            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Label</FormLabel>
                  <FormControl>
                    <Input placeholder="Signed liability waiver" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="file"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>File (PDF, Word or image, up to 10MB)</FormLabel>
                  <FormControl>
                    <Input
                      name={field.name}
                      onBlur={field.onBlur}
                      disabled={field.disabled}
                      ref={fileInput}
                      type="file"
                      accept={ACCEPT}
                      onChange={(event) => field.onChange(event.target.files?.[0])}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="sm:mt-6" loading={upload.isPending}>
              Upload
            </Button>
          </form>
        </Form>
      ) : null}

      {documents.length === 0 ? (
        <p className="text-muted-foreground mt-6 text-sm">No documents uploaded yet.</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-3 rounded-md border border-[#F4F4F4] p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <IconFileText className="text-muted-foreground size-8 shrink-0" />
                <div className="min-w-0">
                  {doc.url ? (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-sm font-medium underline-offset-2 hover:underline"
                    >
                      {doc.label}
                    </a>
                  ) : (
                    <span className="block truncate text-sm font-medium">{doc.label}</span>
                  )}
                  {doc.uploadedAt ? (
                    <span className="text-muted-foreground text-xs">
                      Uploaded {formatDisplayDate(doc.uploadedAt)}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <IconCircleCheckFilled className="size-4 text-emerald-600" aria-label="Uploaded" />
                {canManage ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label={`Delete ${doc.label}`}
                    disabled={remove.isPending}
                    onClick={() => onDelete(doc)}
                  >
                    <IconTrash className="size-4" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
