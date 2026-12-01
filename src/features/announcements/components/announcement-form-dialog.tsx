import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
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
  FormDescription,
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import {
  announcementSchema,
  localInputToIso,
  toLocalInputValue,
  type AnnouncementFormValues,
} from "../lib/announcement-schema";
import {
  useCreateAnnouncementMutation,
  useUpdateAnnouncementMutation,
} from "../services";
import type { Announcement } from "../types";

const emptyValues: AnnouncementFormValues = {
  type: "announcement",
  title: "",
  body: "",
  promoCode: "",
  startsAt: "",
  expiresAt: "",
  notify: true,
};

export function AnnouncementFormDialog({
  open,
  onOpenChange,
  announcement,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set the dialog edits this announcement, otherwise it creates one. */
  announcement: Announcement | null;
}) {
  const { showSuccess, showError } = useToast();
  const create = useCreateAnnouncementMutation();
  const update = useUpdateAnnouncementMutation();
  const isEdit = announcement !== null;

  const form = useForm<AnnouncementFormValues>({
    resolver: yupResolver(announcementSchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      announcement
        ? {
            type: announcement.type,
            title: announcement.title,
            body: announcement.body,
            promoCode: announcement.promoCode ?? "",
            startsAt: toLocalInputValue(announcement.startsAt),
            expiresAt: toLocalInputValue(announcement.expiresAt),
            notify: false,
          }
        : emptyValues,
    );
  }, [open, announcement, form]);

  const onSubmit = async (values: AnnouncementFormValues) => {
    try {
      if (announcement) {
        // The API cannot clear an expiry once set, so an empty one is left out.
        await update.mutateAsync({
          id: announcement.id,
          payload: {
            type: values.type,
            title: values.title,
            body: values.body,
            promoCode: values.promoCode ?? "",
            startsAt: localInputToIso(values.startsAt),
            expiresAt: localInputToIso(values.expiresAt),
          },
        });
        showSuccess("Saved", "Announcement updated.");
      } else {
        await create.mutateAsync({
          type: values.type,
          title: values.title,
          body: values.body,
          promoCode: values.promoCode || undefined,
          startsAt: localInputToIso(values.startsAt),
          expiresAt: localInputToIso(values.expiresAt),
          notify: values.notify,
        });
        showSuccess("Published", "Your announcement is now visible to members.");
      }
      onOpenChange(false);
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Could not save the announcement."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit announcement" : "New announcement"}</DialogTitle>
          <DialogDescription>
            Shown to your members on the Discover tab while it is active and
            inside its start and expiry window.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                      <SelectItem value="announcement">Announcement</SelectItem>
                      <SelectItem value="offer">Offer</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input maxLength={120} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Message</FormLabel>
                  <FormControl>
                    <Textarea rows={5} maxLength={2000} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="promoCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Promo code (optional)</FormLabel>
                  <FormControl>
                    <Input maxLength={40} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="startsAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Starts</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormDescription>Blank means now.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expiresAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expires</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormDescription>Blank means no expiry.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {!isEdit ? (
              <FormField
                control={form.control}
                name="notify"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4 rounded-md border p-3">
                    <div>
                      <FormLabel>Notify members</FormLabel>
                      <FormDescription>
                        Sends a push and in-app notification if it goes live now.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={create.isPending || update.isPending}>
                {isEdit ? "Save changes" : "Publish"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
