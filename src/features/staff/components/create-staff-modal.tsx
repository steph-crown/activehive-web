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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocationsQuery } from "@/features/locations/services";
import { useToast } from "@/hooks/use-toast";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import * as yup from "yup";
import { useCreateStaffMutation, useAvailableRolesQuery } from "../services";
import * as React from "react";
import { toDateKey } from "@/lib/display-datetime";
import { CreateRoleModal } from "./create-role-modal";

const createStaffSchema = yup.object({
  firstName: yup.string().required("First name is required"),
  lastName: yup.string().required("Last name is required"),
  email: yup.string().email("Invalid email").required("Email is required"),
  phone: yup.string().required("Phone number is required"),
  roleId: yup.string().required("Role is required"),
  department: yup.string().required("Department is required"),
  locationIds: yup
    .array()
    .of(yup.string().required())
    .min(1, "At least one location is required")
    .required(),
  hireDate: yup.string().required("Hire date is required"),
});

type CreateStaffFormValues = yup.InferType<typeof createStaffSchema>;

const emptyStaffForm = (): CreateStaffFormValues => ({
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  roleId: "",
  department: "",
  locationIds: [],
  hireDate: toDateKey(new Date()),
});

interface CreateStaffModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreateStaffModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateStaffModalProps) {
  const [isCreateRoleModalOpen, setIsCreateRoleModalOpen] =
    React.useState(false);

  const { showSuccess, showError } = useToast();
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const {
    data: roles,
    isLoading: rolesLoading,
    isError: rolesFailed,
    refetch: refetchRoles,
  } = useAvailableRolesQuery();
  const { mutateAsync: createStaff, isPending } = useCreateStaffMutation();

  const form = useForm<CreateStaffFormValues>({
    resolver: yupResolver(createStaffSchema),
    defaultValues: emptyStaffForm(),
  });

  React.useEffect(() => {
    if (open) form.reset(emptyStaffForm());
  }, [open, form]);

  const selectedLocationIds = form.watch("locationIds");

  const onSubmit = async (data: CreateStaffFormValues) => {
    try {
      // The role grants its own permissions. Copying them onto the staff record
      // would keep them after the role changes.
      await createStaff({ ...data, status: "active", permissionCodes: [] });
      showSuccess("Success", "Staff member created successfully!");
      onSuccess();
    } catch (error) {
      showError("Error", getApiErrorMessage(error, "Failed to create staff member."));
    }
  };

  const handleLocationToggle = (locationId: string) => {
    const currentIds = form.getValues("locationIds");
    const newIds = currentIds.includes(locationId)
      ? currentIds.filter((id) => id !== locationId)
      : [...currentIds, locationId];
    form.setValue("locationIds", newIds, { shouldValidate: true });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Staff Member</DialogTitle>
          <DialogDescription>
            Fill in the details to add a new staff member to your gym.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 py-4"
          >
            <div className="grid items-start grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="John" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid items-start grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email *</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="john@gym.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone *</FormLabel>
                    <FormControl>
                      <Input type="tel" placeholder="+234 801 234 5678" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid items-start grid-cols-1 gap-4">
              <FormField
                control={form.control}
                name="roleId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={rolesLoading}
                    >
                      <FormControl>
                        <SelectTrigger className="!h-10 w-full">
                          <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {rolesLoading ? (
                          <SelectItem value="loading" disabled>
                            Loading roles...
                          </SelectItem>
                        ) : (
                          roles?.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              {role.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    {rolesFailed ? (
                      <p className="text-destructive text-sm">
                        Roles couldn't be loaded.{" "}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void refetchRoles()}
                        >
                          Try again
                        </button>
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto justify-start p-0"
                      onClick={() => setIsCreateRoleModalOpen(true)}
                    >
                      Create a new role
                    </Button>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="department"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Front Desk"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="locationIds"
              render={() => (
                <FormItem>
                  <FormLabel>Locations *</FormLabel>
                  <FormControl>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          className="!h-10 w-full justify-between font-normal"
                        >
                          <span className="truncate">
                            {selectedLocationIds.length > 0
                              ? `${selectedLocationIds.length} location(s) selected`
                              : "Select locations"}
                          </span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
                        {locationsLoading ? (
                          <div className="px-2 py-1.5 text-sm text-muted-foreground">
                            Loading locations...
                          </div>
                        ) : locations && locations.length > 0 ? (
                          locations.map((location) => (
                            <DropdownMenuCheckboxItem
                              key={location.id}
                              checked={selectedLocationIds.includes(location.id)}
                              onCheckedChange={() => handleLocationToggle(location.id)}
                            >
                              {location.locationName}
                            </DropdownMenuCheckboxItem>
                          ))
                        ) : (
                          <div className="px-2 py-1.5 text-sm text-muted-foreground">
                            No locations available
                          </div>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="hireDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hire Date *</FormLabel>
                  <FormControl>
                    <Input type="date" className="w-full" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Create Staff
              </Button>
            </DialogFooter>
          </form>
        </Form>
        </DialogContent>
      </Dialog>

      <CreateRoleModal
        open={isCreateRoleModalOpen}
        onOpenChange={setIsCreateRoleModalOpen}
        onSuccess={async (role) => {
          await refetchRoles();
          form.setValue("roleId", role.id, { shouldValidate: true });
        }}
      />
    </>
  );
}
