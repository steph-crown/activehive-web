import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { Badge } from "@/components/ui/badge";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { IconPlus, IconDotsVertical } from "@tabler/icons-react";
import { type ColumnDef } from "@tanstack/react-table";
import { useNavigate, useParams } from "react-router-dom";
import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm, type Resolver } from "react-hook-form";
import * as yup from "yup";
import { Separator } from "@/components/ui/separator";
import { formatDisplayDate } from "@/lib/display-datetime";
import {
  useFacilitiesQuery,
  useCreateFacilityMutation,
  useUpdateFacilityMutation,
  useDeleteFacilityMutation,
  useLocationQuery,
} from "../services";
import type { Facility } from "../types";

const facilitySchema = yup.object({
  name: yup.string().trim().required("Name is required"),
  description: yup.string().optional(),
  image: yup.mixed<File>().optional(),
});

type FacilityFormValues = yup.InferType<typeof facilitySchema>;

const facilitiesColumns = (
  onView: (facility: Facility) => void,
  onEdit: (facility: Facility) => void,
  onDelete: (facilityId: string) => void,
): ColumnDef<Facility>[] => [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="font-medium">{row.getValue("name")}</div>
    ),
  },
  {
    accessorKey: "description",
    header: "Description",
    cell: ({ row }) => {
      const description = row.getValue("description") as string | undefined;
      return (
        <div className="text-sm">
          {description || <span className="text-muted-foreground">N/A</span>}
        </div>
      );
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => {
      const facility = row.original;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="data-[state=open]:bg-muted text-muted-foreground flex size-8"
              size="icon"
            >
              <IconDotsVertical className="h-4 w-4" />
              <span className="sr-only">Open menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-32">
            <DropdownMenuItem onClick={() => onView(facility)}>
              View
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEdit(facility)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(facility.id)}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export function FacilitiesPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const [viewingFacility, setViewingFacility] = React.useState<Facility | null>(
    null,
  );
  const [editingFacility, setEditingFacility] = React.useState<Facility | null>(
    null,
  );

  const { data: location } = useLocationQuery(id || "");
  const {
    data: facilities,
    isLoading,
    error,
    refetch,
  } = useFacilitiesQuery(id || "");
  const [facilityToDelete, setFacilityToDelete] = React.useState<string | null>(
    null,
  );
  const { mutateAsync: createFacility, isPending: isCreating } =
    useCreateFacilityMutation(id || "");
  const { mutateAsync: updateFacility, isPending: isUpdating } =
    useUpdateFacilityMutation(id || "");
  const { mutateAsync: deleteFacility, isPending: isDeleting } =
    useDeleteFacilityMutation(id || "");

  const form = useForm<FacilityFormValues>({
    resolver: yupResolver(facilitySchema) as unknown as Resolver<FacilityFormValues>,
    defaultValues: {
      name: "",
      description: "",
      image: undefined,
    },
  });

  const handleCreate = async (data: FacilityFormValues) => {
    try {
      const formData = new FormData();
      formData.append("name", data.name.trim());
      if (data.description) {
        formData.append("description", data.description);
      }
      if (data.image) {
        formData.append("image", data.image);
      }

      await createFacility(formData);
      showSuccess("Success", "Facility created successfully!");
      form.reset({
        name: "",
        description: "",
        image: undefined,
      });
      setIsCreateModalOpen(false);
      refetch();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to create facility."));
    }
  };

  const handleUpdate = async (data: FacilityFormValues) => {
    if (!editingFacility) return;

    try {
      const formData = new FormData();
      if (data.name) {
        formData.append("name", data.name);
      }
      if (data.description !== undefined) {
        formData.append("description", data.description || "");
      }
      if (data.image) {
        formData.append("image", data.image);
      }

      await updateFacility({
        facilityId: editingFacility.id,
        payload: formData,
      });
      showSuccess("Success", "Facility updated successfully!");
      form.reset({
        name: "",
        description: "",
        image: undefined,
      });
      setEditingFacility(null);
      refetch();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to update facility."));
    }
  };

  const confirmDelete = async () => {
    if (!facilityToDelete) return;
    try {
      await deleteFacility(facilityToDelete);
      showSuccess("Success", "Facility deleted successfully!");
      setFacilityToDelete(null);
      refetch();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to delete facility."));
    }
  };

  const handleView = React.useCallback((facility: Facility) => {
    setViewingFacility(facility);
  }, []);

  const handleEdit = React.useCallback(
    (facility: Facility) => {
      setEditingFacility(facility);
      form.reset({
        name: facility.name,
        description: facility.description || "",
        image: undefined,
      });
    },
    [form],
  );

  const columns = React.useMemo(
    () => facilitiesColumns(handleView, handleEdit, setFacilityToDelete),
    [handleView, handleEdit],
  );

  const isModalOpen = isCreateModalOpen || !!editingFacility;
  const isPending = isCreating || isUpdating;

  const getImageUrl = (imagePath: string | null): string | null => {
    if (!imagePath) return null;
    const baseURL = import.meta.env.VITE_API_BASE_URL;
    return imagePath.startsWith("http") ? imagePath : `${baseURL}/${imagePath}`;
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <Button
              variant="ghost"
              onClick={() => navigate(`/dashboard/locations/${id}`)}
              className="mb-2"
            >
              ← Back to Location
            </Button>
            <h1 className="text-3xl font-medium">Facilities</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Manage facilities for{" "}
              <span className="font-semibold text-foreground">
                {location?.location?.locationName || "this location"}
              </span>
            </p>
          </div>
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <IconPlus className="h-4 w-4 " />
            Create Facility
          </Button>
        </div>

        <div className="px-4 lg:px-6">
          {error ? (
            <QueryError
              title="We couldn't load facilities"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <DataTable
              data={facilities || []}
              columns={columns}
              enableTabs={false}
              getRowId={(row) => row.id}
              emptyMessage="No facilities found."
              isLoading={isLoading}
            />
          )}
        </div>
      </div>

      {/* View Facility Modal */}
      <Dialog
        open={!!viewingFacility}
        onOpenChange={(open) => {
          if (!open) {
            setViewingFacility(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Facility Details</DialogTitle>
            <DialogDescription>
              View facility information and image
            </DialogDescription>
          </DialogHeader>
          {viewingFacility && (
            <div className="space-y-4 py-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">
                  Name
                </p>
                <p className="text-sm">{viewingFacility.name}</p>
              </div>

              <Separator />

              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">
                  Description
                </p>
                <p className="text-sm">
                  {viewingFacility.description || (
                    <span className="text-muted-foreground">
                      No description
                    </span>
                  )}
                </p>
              </div>

              <Separator />

              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">
                  Image
                </p>
                {viewingFacility.image ? (
                  <div className="rounded-lg overflow-hidden border">
                    <img
                      src={getImageUrl(viewingFacility.image) || ""}
                      alt={viewingFacility.name}
                      className="w-full h-64 object-cover"
                    />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No image</p>
                )}
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">
                    Status
                  </p>
                  <Badge
                    variant={viewingFacility.isActive ? "default" : "secondary"}
                  >
                    {viewingFacility.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">
                    Created At
                  </p>
                  <p className="text-sm">
                    {formatDisplayDate(viewingFacility.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingFacility(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={facilityToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setFacilityToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this facility?</DialogTitle>
            <DialogDescription>
              It will be removed from this location.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={isDeleting}
              onClick={() => setFacilityToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={isDeleting}
              onClick={() => void confirmDelete()}
            >
              Delete facility
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create/Edit Facility Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateModalOpen(false);
            setEditingFacility(null);
            form.reset({
              name: "",
              description: "",
              image: undefined,
            });
          }
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingFacility ? "Edit Facility" : "Create Facility"}
            </DialogTitle>
            <DialogDescription>
              {editingFacility
                ? "Update facility information"
                : "Create a new facility for this location"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(
                editingFacility ? handleUpdate : handleCreate,
              )}
              className="grid gap-4 py-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Cardio Zone, Weight Training Area"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Facility description"
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="image"
                // A file input must not receive `value`, so it is dropped from the spread.
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                render={({ field: { value: _value, onChange, ...field } }) => (
                  <FormItem>
                    <FormLabel>Image (Optional)</FormLabel>
                    {editingFacility?.image && (
                      <div className="mb-2">
                        <p className="text-xs text-muted-foreground mb-2">
                          Current image:
                        </p>
                        <div className="rounded-lg overflow-hidden border w-full max-w-xs">
                          <img
                            src={getImageUrl(editingFacility.image) || ""}
                            alt={editingFacility.name}
                            className="w-full h-32 object-cover"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          Upload a new image to replace the current one
                        </p>
                      </div>
                    )}
                    <FormControl>
                      <Input
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        {...field}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file && file.size > 5 * 1024 * 1024) {
                            // Clear both, so what's shown is what's submitted.
                            e.target.value = "";
                            onChange(undefined);
                            showError("Error", "Image must be 5MB or less");
                            return;
                          }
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
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setEditingFacility(null);
                    form.reset({
                      name: "",
                      description: "",
                      image: undefined,
                    });
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending
                    ? editingFacility
                      ? "Updating..."
                      : "Creating..."
                    : editingFacility
                      ? "Update Facility"
                      : "Create Facility"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
