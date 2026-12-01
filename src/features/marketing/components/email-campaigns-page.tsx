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
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useToast } from "@/hooks/use-toast";
import { formatDisplayDate } from "@/lib/display-datetime";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import {
  useCampaignsQuery,
  useCreateCampaignMutation,
  useSendCampaignMutation,
  type Campaign,
  type RecipientType,
} from "../services/campaigns";

const AUDIENCES: Record<RecipientType, string> = {
  all_members: "All members",
  active_members: "Active members",
  inactive_members: "Inactive members",
  new_members: "New members",
};

const schema = yup.object({
  name: yup.string().trim().required("Campaign name is required"),
  subject: yup.string().trim().required("Subject line is required"),
  recipientType: yup
    .mixed<RecipientType>()
    .oneOf(Object.keys(AUDIENCES) as RecipientType[])
    .required("Choose who receives it"),
  content: yup.string().trim().required("Write the message"),
});

type Values = yup.InferType<typeof schema>;

const empty: Values = {
  name: "",
  subject: "",
  recipientType: "all_members",
  content: "",
};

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

function CampaignCard({ campaign }: { campaign: Campaign }) {
  const { showSuccess, showError } = useToast();
  const send = useSendCampaignMutation();
  const [confirming, setConfirming] = useState(false);
  const canSend = campaign.status === "draft" || campaign.status === "scheduled";
  const sent = campaign.status === "sent";
  const openRate =
    sent && campaign.sentCount > 0
      ? `${Math.round((campaign.openedCount / campaign.sentCount) * 100)}%`
      : "—";
  const date = campaign.sentAt ?? campaign.scheduledAt ?? campaign.createdAt;

  const submit = async () => {
    try {
      await send.mutateAsync(campaign.id);
      showSuccess("Campaign sending", "Your emails are on their way.");
      setConfirming(false);
    } catch (error) {
      showError("Could not send", getApiErrorMessage(error, "Please try again."));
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
              {date ? formatDisplayDate(date) : "—"} ·{" "}
              {AUDIENCES[campaign.recipientType] ?? campaign.recipientType}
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
          <p className="font-bebas text-2xl leading-none">
            {campaign.totalRecipients}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Open rate</p>
          <p className="font-bebas text-2xl leading-none">{openRate}</p>
        </div>
      </div>
      {canSend ? (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setConfirming(true)}
        >
          Send now
        </Button>
      ) : null}

      <Dialog
        open={confirming}
        onOpenChange={(open) => !send.isPending && setConfirming(open)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send "{campaign.name}"?</DialogTitle>
            <DialogDescription>
              It goes to {AUDIENCES[campaign.recipientType]?.toLowerCase()}{" "}
              straight away and can't be recalled.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={send.isPending}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
            <Button loading={send.isPending} onClick={() => void submit()}>
              Send now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function EmailCampaignsPage() {
  const { showSuccess, showError } = useToast();
  const [open, setOpen] = useState(false);
  const { data, isLoading, error, refetch } = useCampaignsQuery();
  const create = useCreateCampaignMutation();
  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: empty,
  });

  useEffect(() => {
    if (open) form.reset(empty);
  }, [open, form]);

  const onSubmit = async (values: Values) => {
    try {
      await create.mutateAsync({
        name: values.name,
        subject: values.subject,
        recipientType: values.recipientType,
        content: toHtml(values.content),
      });
      showSuccess(
        "Draft saved",
        "Send it from the campaign card when you're ready.",
      );
      setOpen(false);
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
                <CampaignCard key={campaign.id} campaign={campaign} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New email campaign</DialogTitle>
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
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={create.isPending}>
                  Save Draft
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
