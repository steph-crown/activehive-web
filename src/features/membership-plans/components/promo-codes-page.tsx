import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { IconDotsVertical, IconPlus } from "@tabler/icons-react";
import { DataTable } from "@/components/molecules/data-table";
import { QueryError } from "@/components/molecules/query-error";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { useLocationsQuery } from "@/features/locations/services";
import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import { localCalendarDateKey } from "@/lib/display-datetime";
import {
  useMembershipPlansQuery,
  usePromoCodesCatalogQuery,
  type PromoCodeCatalogRow,
} from "../services";
import type { MembershipPlanWithPromoCodes, PromoCode } from "../types";
import {
  AddPromoCodeModal,
  RemovePromoCodeModal,
  TogglePromoCodeModal,
} from "./membership-plan-action-modals";
import {
  EditPromoCodeModal,
  PromoRedemptionsModal,
} from "./promo-code-extra-modals";

export function PromoCodesPage() {
  const [addOpen, setAddOpen] = useState(false);
  const [toggleCtx, setToggleCtx] = useState<{
    plan: MembershipPlanWithPromoCodes;
    code: string;
    currentStatus: boolean;
  } | null>(null);
  const [removeCtx, setRemoveCtx] = useState<{
    plan: MembershipPlanWithPromoCodes;
    code: string;
  } | null>(null);
  const [editCtx, setEditCtx] = useState<{
    plan: MembershipPlanWithPromoCodes;
    promo: PromoCode;
  } | null>(null);
  const [redemptionsCtx, setRedemptionsCtx] = useState<{
    plan: MembershipPlanWithPromoCodes;
    code: string;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [localLocation, setLocalLocation] = useState("all");
  const location = useEffectiveLocationFilter(localLocation);
  const [expiresOn, setExpiresOn] = useState("");

  const { data: plans } = useMembershipPlansQuery();
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery();
  const planList = plans ?? [];
  const { rows, isLoading, error, refetch } = usePromoCodesCatalogQuery();

  const filteredRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (location !== "all" && row.locationId !== location) return false;
      if (
        expiresOn &&
        localCalendarDateKey(row.promo.validUntil) !== expiresOn
      ) {
        return false;
      }
      return (
        !needle ||
        `${row.code} ${row.planName} ${row.location}`
          .toLowerCase()
          .includes(needle)
      );
    });
  }, [rows, search, location, expiresOn]);

  const columns = useMemo<ColumnDef<PromoCodeCatalogRow>[]>(
    () => [
      { accessorKey: "code", header: "Code" },
      { accessorKey: "planName", header: "Plan" },
      { accessorKey: "location", header: "Location" },
      { accessorKey: "typeLabel", header: "Type" },
      { accessorKey: "valueDisplay", header: "Value" },
      { accessorKey: "usesDisplay", header: "Uses" },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.original.status;
          let variant: "default" | "secondary" | "destructive" = "secondary";
          if (status === "active") variant = "default";
          if (status === "expired" || status === "used up") {
            variant = "destructive";
          }
          return (
            <Badge variant={variant} className="capitalize">
              {status}
            </Badge>
          );
        },
      },
      { accessorKey: "expiresDisplay", header: "Expires" },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const { plan, promo } = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label="Open actions"
                >
                  <IconDotsVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setEditCtx({ plan, promo })}>
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setRedemptionsCtx({ plan, code: promo.code })}
                >
                  Redemption history
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    setToggleCtx({
                      plan,
                      code: promo.code,
                      currentStatus: promo.isActive,
                    })
                  }
                >
                  {promo.isActive ? "Deactivate" : "Activate"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setRemoveCtx({ plan, code: promo.code })}
                >
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [],
  );

  let table = (
    <DataTable
      data={filteredRows}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage="No promo codes found."
      enableColumnVisibility={false}
    />
  );
  if (isLoading) table = <Skeleton className="h-64 w-full" />;
  if (error) {
    table = (
      <QueryError
        title="We couldn't load promo codes"
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="flex items-center justify-between gap-4 px-4 lg:px-6">
          <div>
            <h1 className="text-3xl font-medium">Promo Codes</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Manage promotional discount codes.
            </p>
          </div>
          <Button
            disabled={planList.length === 0}
            title={
              plans && planList.length === 0
                ? "Create a membership plan first"
                : undefined
            }
            onClick={() => setAddOpen(true)}
          >
            <IconPlus className="h-4 w-4" />
            Add Promo Code
          </Button>
        </div>

        <div className="px-4 lg:px-6">
          <TableFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search code, plan or location..."
            locationValue={location}
            onLocationChange={setLocalLocation}
            locations={(locations ?? []).map((item) => ({
              value: item.id,
              label: item.locationName,
            }))}
            locationDisabled={locationsLoading}
            dateValue={expiresOn}
            onDateChange={setExpiresOn}
            dateLabel="Expires on"
          />
          {table}
        </div>
      </div>

      <AddPromoCodeModal
        open={addOpen}
        onOpenChange={setAddOpen}
        plan={null}
        plansForPicker={planList}
        onSuccess={() => setAddOpen(false)}
      />
      <TogglePromoCodeModal
        open={toggleCtx !== null}
        onOpenChange={(open) => {
          if (!open) setToggleCtx(null);
        }}
        plan={toggleCtx?.plan ?? null}
        promoCode={toggleCtx?.code ?? ""}
        currentStatus={toggleCtx?.currentStatus ?? false}
        onSuccess={() => setToggleCtx(null)}
      />
      <EditPromoCodeModal
        open={editCtx !== null}
        plan={editCtx?.plan ?? null}
        promo={editCtx?.promo ?? null}
        onClose={() => setEditCtx(null)}
      />
      <PromoRedemptionsModal
        plan={redemptionsCtx?.plan ?? null}
        code={redemptionsCtx?.code ?? ""}
        onClose={() => setRedemptionsCtx(null)}
      />
      <RemovePromoCodeModal
        open={removeCtx !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveCtx(null);
        }}
        plan={removeCtx?.plan ?? null}
        promoCode={removeCtx?.code ?? ""}
        onSuccess={() => setRemoveCtx(null)}
      />
    </DashboardLayout>
  );
}
