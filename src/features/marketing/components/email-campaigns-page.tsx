import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { IconMail, IconPlus } from "@tabler/icons-react";
import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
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
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import { formatDisplayDate } from "@/lib/display-datetime";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import {
  useCampaignsQuery,
  useCancelCampaignMutation,
  useCreateCampaignMutation,
  useDeleteCampaignMutation,
  useSendCampaignMutation,
  useSendTestCampaignMutation,
  useUpdateCampaignMutation,
  type Campaign,
  type RecipientType,
} from "../services/campaigns";
import {
  CampaignPreviewDialog,
  CampaignRecipientsDialog,
} from "./campaign-inspect-dialogs";

const AUDIENCES: Record<RecipientType, string> = {
  all_members: "All members",
  active_members: "Active members",
  inactive_members: "Inactive members",
  new_members: "New members",
  expiring_soon: "Memberships expiring soon",
};

const schema = yup.object({
  name: yup.string().trim().required("Campaign name is required"),
  subject: yup.string().trim().required("Subject line is required"),
  recipientType: yup
    .mixed<RecipientType>()
    .oneOf(Object.keys(AUDIENCES) as RecipientType[])
    .required("Choose who receives it"),
  content: yup.string().trim().required("Write the message"),
  expiringWithinDays: yup
    .number()
    .transform((value: number, original: unknown) => (original === "" ? NaN : value))
    .typeError("Enter a number of days")
    .integer("Use whole days")
    .min(1, "At least 1 day")
    .max(365, "At most 365 days")
    .defined(),
});

type Values = yup.InferType<typeof schema>;

const empty: Values = {
  name: "",
  subject: "",
  recipientType: "all_members",
  content: "",
  expiringWithinDays: 7,
};

/** Best-effort reverse of `toHtml` so a saved campaign can be edited as plain text. */
const fromHtml = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

const EDITABLE = ["draft", "scheduled", "paused"];

/** The API expects HTML, so escape the typed text and keep its line breaks. */
const toHtml = (text: string) =>
  text
    .split(/\n{2,}/)
    .map(
      (paragraph) =>
        `<p>${paragraph
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/\n/g, "<br />")}</p>`,
    )
    .join("");

function CampaignCard({
  campaign,
  onEdit,
}: {
  campaign: Campaign;
  onEdit: (campaign: Campaign) => void;
}) {
  const { showSuccess, showError } = useToast();
  const send = useSendCampaignMutation();
  const cancel = useCancelCampaignMutation();
  const remove = useDeleteCampaignMutation();
  const test = useSendTestCampaignMutation();
  const [confirming, setConfirming] = useState<"send" | "cancel" | "delete" | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [viewingRecipients, setViewingRecipients] = useState(false);
  const editable = EDITABLE.includes(campaign.status);
  const canSend = campaign.status === "draft" || campaign.status === "scheduled";
  const sent = campaign.status === "sent";
  const isSending = campaign.status === "sending";
  const openRate =
    sent && campaign.sentCount > 0
      ? `${Math.round((campaign.openedCount / campaign.sentCount) * 100)}%`
      : "—";
  const date = campaign.sentAt ?? campaign.scheduledAt ?? campaign.createdAt;
  const audience = AUDIENCES[campaign.recipientType] ?? campaign.recipientType;

  const run = async (action: () => Promise<unknown>, success: [string, string], failure: string) => {
    try {
      await action();
      showSuccess(success[0], success[1]);
      setConfirming(null);
    } catch (error) {
      showError(failure, getApiErrorMessage(error, "Please try again."));
    }
  };

  return (
    <Card className="bg-card gap-4 rounded-md p-5 shadow-none">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <div className="bg-primary/15 text-primary mt-0.5 flex size-10 items-center justify-center rounded-md">
            <IconMail className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold">{campaign.name}</p>
            <p className="text-muted-foreground text-xs">
              {date ? formatDisplayDate(date) : "—"} · {audience}
            </p>
          </div>
        </div>
        <Badge variant={sent ? "default" : "secondary"} className="capitalize">
          {campaign.status}
        </Badge>
      </div>
      <div className="bg-muted/40 grid grid-cols-2 gap-4 rounded-md p-3 text-sm">
        <div>
          <p className="text-muted-foreground text-xs">Recipients</p>
          <p className="font-bebas text-2xl leading-none">{campaign.totalRecipients}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Open rate</p>
          <p className="font-bebas text-2xl leading-none">{openRate}</p>
        </div>
      </div>
      {isSending && (
        <p className="text-muted-foreground text-xs">
          Emails are going out in the background. Refresh in a moment for the final counts.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setPreviewing(true)}>
          Preview
        </Button>
        {editable && (
          <Button size="sm" variant="outline" onClick={() => onEdit(campaign)}>
            Edit
          </Button>
        )}
        {editable && (
          <Button
            size="sm"
            variant="outline"
            loading={test.isPending}
            onClick={() =>
              test.mutate(campaign.id, {
                onSuccess: (response) => showSuccess("Test email sent", response.message),
                onError: (error) =>
                  showError("Couldn't send the test", getApiErrorMessage(error, "Please try again.")),
              })
            }
          >
            Send test
          </Button>
        )}
        {(sent || isSending || campaign.status === "failed") && (
          <Button size="sm" variant="outline" onClick={() => setViewingRecipients(true)}>
            Recipients
          </Button>
        )}
        {editable && (
          <Button size="sm" variant="outline" onClick={() => setConfirming("cancel")}>
            Cancel campaign
          </Button>
        )}
        {!isSending && (
          <Button size="sm" variant="outline" onClick={() => setConfirming("delete")}>
            Delete
          </Button>
        )}
      </div>
      {canSend ? (
        <Button className="w-full" onClick={() => setConfirming("send")}>
          Send now
        </Button>
      ) : null}

      <ConfirmDialog
        open={confirming === "send"}
        title={`Send "${campaign.name}"?`}
        description={`It goes to ${audience.toLowerCase()} straight away and can't be recalled.`}
        confirmLabel="Send now"
        loading={send.isPending}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          void run(
            () => send.mutateAsync(campaign.id),
            ["Campaign sending", "Your emails are going out in the background."],
            "Could not send",
          )
        }
      />
      <ConfirmDialog
        open={confirming === "cancel"}
        title={`Cancel "${campaign.name}"?`}
        description="It will not be sent. You can't undo this."
        confirmLabel="Cancel campaign"
        cancelLabel="Keep it"
        destructive
        loading={cancel.isPending}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          void run(
            () => cancel.mutateAsync(campaign.id),
            ["Campaign cancelled", "It will not be sent."],
            "Could not cancel",
          )
        }
      />
      <ConfirmDialog
        open={confirming === "delete"}
        title={`Delete "${campaign.name}"?`}
        description="The campaign and its delivery history are removed."
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          void run(
            () => remove.mutateAsync(campaign.id),
            ["Campaign deleted", "It has been removed."],
            "Could not delete",
          )
        }
      />
      <CampaignPreviewDialog
        campaignId={previewing ? campaign.id : null}
        campaignName={campaign.name}
        onClose={() => setPreviewing(false)}
      />
      <CampaignRecipientsDialog
        campaignId={viewingRecipients ? campaign.id : null}
        campaignName={campaign.name}
        onClose={() => setViewingRecipients(false)}
      />
    </Card>
  );
}

export function EmailCampaignsPage() {
  const { showSuccess, showError } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const { data, isLoading, error, refetch } = useCampaignsQuery();
  const create = useCreateCampaignMutation();
  const update = useUpdateCampaignMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: empty,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      editing
        ? {
            name: editing.name,
            subject: editing.subject,
            recipientType: editing.recipientType,
            content: fromHtml(editing.content ?? ""),
            expiringWithinDays: editing.recipientFilters?.expiringWithinDays ?? 7,
          }
        : empty,
    );
  }, [open, editing, form]);

  const recipientType = form.watch("recipientType");

  const closeForm = () => {
    setOpen(false);
    setEditing(null);
  };

  const onSubmit = async (values: Values) => {
    const recipientFilters =
      values.recipientType === "expiring_soon"
        ? { expiringWithinDays: values.expiringWithinDays }
        : undefined;
    try {
      if (editing) {
        const textChanged = values.content !== fromHtml(editing.content ?? "");
        await update.mutateAsync({
          id: editing.id,
          payload: {
            name: values.name,
            subject: values.subject,
            recipientType: values.recipientType,
            recipientFilters,
            // Untouched text keeps the original HTML, formatting included.
            ...(textChanged ? { content: toHtml(values.content) } : {}),
          },
        });
        showSuccess("Campaign updated", "Your changes are saved.");
      } else {
        await create.mutateAsync({
          name: values.name,
          subject: values.subject,
          recipientType: values.recipientType,
          recipientFilters,
          content: toHtml(values.content),
        });
        showSuccess(
          "Draft saved",
          "Send it from the campaign card when you're ready.",
        );
      }
      closeForm();
    } catch (err) {
      showError("Could not save", getApiErrorMessage(err, "Please try again."));
    }
  };

  const campaigns = data?.data ?? [];

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Email Campaigns</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Send email campaigns to members
            </p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <IconPlus className="h-4 w-4" />
            New Campaign
          </Button>
        </div>

        <div className="px-4 lg:px-6">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-44 w-full" />
              ))}
            </div>
          ) : error ? (
            <QueryError
              title="We couldn't load campaigns"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : campaigns.length === 0 ? (
            <p className="text-muted-foreground text-sm">No campaigns yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {campaigns.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  onEdit={(item) => {
                    setEditing(item);
                    setOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={(next) => !next && closeForm()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit email campaign" : "New email campaign"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              noValidate
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Campaign Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. April Newsletter" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subject Line *</FormLabel>
                    <FormControl>
                      <Input placeholder="Your email subject" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="recipientType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Recipients</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(AUDIENCES).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {recipientType === "expiring_soon" && (
                <FormField
                  control={form.control}
                  name="expiringWithinDays"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expiring within (days)</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} max={365} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message *</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={6}
                        placeholder="Write your email content..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeForm}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={create.isPending || update.isPending}>
                  {editing ? "Save Changes" : "Save Draft"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
