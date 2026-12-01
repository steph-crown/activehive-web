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
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import * as yup from "yup";
import {
  useRemoveCoverImageMutation,
  useUploadCoverImageMutation,
} from "../services";

const coverImageSchema = yup.object({
  image: yup
    .mixed<File>()
    .required("Cover image is required")
    .test("fileSize", "Image must be 5MB or less", (value) => {
      if (!value) return false;
      return value.size <= 5 * 1024 * 1024;
    })
    .test("fileType", "Invalid file type", (value) => {
      if (!value) return false;
      const validTypes = [
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
      ];
      return validTypes.includes(value.type);
    }),
});

type CoverImageFormValues = yup.InferType<typeof coverImageSchema>;

interface UpdateCoverImageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locationId: string;
  /** Shows the remove button when the location has a cover. */
  hasCoverImage?: boolean;
  onSuccess: () => void;
}

export function UpdateCoverImageModal({
  open,
  onOpenChange,
  locationId,
  hasCoverImage = false,
  onSuccess,
}: UpdateCoverImageModalProps) {
  const { showSuccess, showError } = useToast();
  const { mutateAsync: uploadCoverImage, isPending } =
    useUploadCoverImageMutation(locationId);
  const { mutateAsync: removeCoverImage, isPending: isRemoving } =
    useRemoveCoverImageMutation(locationId);

  const handleRemove = async () => {
    try {
      await removeCoverImage();
      showSuccess("Success", "Cover image removed.");
      form.reset();
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to remove cover image."));
    }
  };

  const form = useForm<CoverImageFormValues>({
    resolver: yupResolver(coverImageSchema),
    defaultValues: {
      image: undefined,
    },
  });

  const onSubmit = async (data: CoverImageFormValues) => {
    try {
      await uploadCoverImage(data.image);
      showSuccess("Success", "Cover image updated successfully!");
      form.reset();
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to update cover image."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Update Cover Image</DialogTitle>
          <DialogDescription>
            Upload a new cover image for this location. This will be the main
            image shown across the app.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 py-4"
          >
            <FormField
              control={form.control}
              name="image"
              // A file input must not receive `value`, so it is dropped from the spread.
              // eslint-disable-next-line @typescript-eslint/no-unused-vars
              render={({ field: { value: _value, onChange, ...field } }) => (
                <FormItem>
                  <FormLabel>Cover image</FormLabel>
                  <FormControl>
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      {...field}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        onChange(file);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, GIF, or WebP, max 5MB
                  </p>
                </FormItem>
              )}
            />

            <DialogFooter>
              {hasCoverImage ? (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive sm:mr-auto"
                  loading={isRemoving}
                  disabled={isPending}
                  onClick={() => void handleRemove()}
                >
                  Remove cover
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  form.reset();
                }}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Save cover image
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

