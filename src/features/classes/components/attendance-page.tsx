import { useEffectiveLocationFilter } from "@/hooks/use-selected-location";
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { IconFilter } from "@tabler/icons-react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { downloadBlobFile, getBlobErrorMessage } from "@/lib/download-blob-file";
import { classAttendanceApi } from "../services/api";

import { DataTable } from "@/components/molecules/data-table";
import { MemberSearchDropdown } from "@/components/molecules/member-search-dropdown";
import { TableFilterBar } from "@/components/molecules/table-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DashboardLayout } from "@/features/dashboard/components/dashboard-layout";
import { QueryError } from "@/components/molecules/query-error";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { SessionRosterCard } from "./session-roster-card";
import { isCancelledSession, sortSessions } from "../lib/sessions";
import { useLocationsQuery } from "@/features/locations/services";
import {
  formatClockString12h,
  formatDisplayDate,
  formatDisplayDateTime,
} from "@/lib/display-datetime";
import {
  useClassAttendanceListQuery,
  useClassQuery,
  useClassesQuery,
  useScheduleAttendanceQuery,
} from "../services";
import type { ClassAttendanceTableRow } from "../types";
import {
  formatScheduleDateOnly,
  formatScheduleTimeRange12h,
} from "../utils/format-schedule-display";

/** Booking statuses; only the single-session view can filter by them. */
const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no_show", label: "No Show" },
  { value: "booked", label: "Booked" },
];

function formatAttendanceCellDate(value: string): string {
  if (!value || value === "—") return "—";
  const t = Date.parse(value);
  if (Number.isNaN(t)) return value;
  return value.includes("T")
    ? formatDisplayDateTime(value)
    : formatDisplayDate(value);
}

function patchAttendanceSearchParams(
  setSearchParams: ReturnType<typeof useSearchParams>[1],
  patch: { classId?: string | null; classScheduleId?: string | null },
) {
  setSearchParams(
    (prev) => {
      const next = new URLSearchParams(prev);
      if (patch.classId !== undefined) {
        if (patch.classId) next.set("classId", patch.classId);
        else next.delete("classId");
      }
      if (patch.classScheduleId !== undefined) {
        if (patch.classScheduleId)
          next.set("classScheduleId", patch.classScheduleId);
        else next.delete("classScheduleId");
      }
      return next;
    },
    { replace: true },
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  disabled,
  options,
  widthClass = "w-[200px]",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  options: { value: string; label: string }[];
  widthClass?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-muted-foreground text-xs">{label}</Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          className={`h-10 border-[#F4F4F4] bg-white ${widthClass}`}
        >
          <div className="flex items-center gap-2">
            <IconFilter className="size-4 shrink-0" />
            <SelectValue />
          </div>
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export type AttendancePageProps = {
  /** Lock the table to one class (e.g. class detail tab). */
  fixedClassId?: string;
  /** Omit dashboard chrome and page title (embed under another screen). */
  embedded?: boolean;
};

export function AttendancePage({
  fixedClassId,
  embedded = false,
}: AttendancePageProps = {}) {
  const isClassLocked = Boolean(fixedClassId);
  const simplifiedEmbed = Boolean(embedded && isClassLocked);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: locations, isLoading: locationsLoading } = useLocationsQuery({
    enabled: !simplifiedEmbed,
  });

  const [localLocationFilter, setLocationFilter] = useState("all");
  const locationFilter = useEffectiveLocationFilter(
    localLocationFilter,
  );
  const [classFilter, setClassFilter] = useState(
    () =>
      (isClassLocked ? fixedClassId : searchParams.get("classId")) ?? "all",
  );
  const [scheduleFilter, setScheduleFilter] = useState(() => {
    const sid = searchParams.get("classScheduleId");
    return sid && sid.length > 0 ? sid : "all";
  });

  const [memberFilter, setMemberFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [checkedInOnly, setCheckedInOnly] = useState(false);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const isRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const [memberSearch, setMemberSearch] = useState("");
  const debouncedMemberSearch = useDebouncedValue(memberSearch.trim());

  const [limit, setLimit] = useState(20);
  const { showError } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const exportAttendance = async () => {
    setIsExporting(true);
    try {
      const blob = await classAttendanceApi.exportAttendance(scheduleFilter, {
        status: statusFilter === "all" ? undefined : statusFilter,
        hasCheckedIn: checkedInOnly ? true : undefined,
      });
      downloadBlobFile(blob, `class-attendance-${scheduleFilter}.csv`);
    } catch (error) {
      showError(
        "Export failed",
        await getBlobErrorMessage(error, "Could not export attendance."),
      );
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (isClassLocked) {
      const sid = searchParams.get("classScheduleId");
      setScheduleFilter(sid && sid.length > 0 ? sid : "all");
      return;
    }
    const cid = searchParams.get("classId");
    const sid = searchParams.get("classScheduleId");
    if (sid && sid.length > 0 && (!cid || cid.length === 0)) {
      patchAttendanceSearchParams(setSearchParams, { classScheduleId: null });
      setClassFilter("all");
      setScheduleFilter("all");
      return;
    }
    setClassFilter(cid && cid.length > 0 ? cid : "all");
    setScheduleFilter(sid && sid.length > 0 ? sid : "all");
  }, [searchParams, setSearchParams, isClassLocked]);

  const effectiveLocationId =
    locationFilter === "all" ? undefined : locationFilter;

  const { data: classes = [], isLoading: classesLoading } = useClassesQuery(
    effectiveLocationId,
    { enabled: !isClassLocked },
  );

  const resolvedClassKey =
    fixedClassId ?? (classFilter !== "all" ? classFilter : "");
  const {
    data: classDetail,
    isLoading: classDetailLoading,
    isFetching: isClassFetching,
  } = useClassQuery(resolvedClassKey);

  const scheduleView = scheduleFilter !== "all";

  const classOptions = useMemo(
    () => [
      { value: "all", label: "All classes" },
      ...classes.map((c) => ({ value: c.id, label: c.name })),
    ],
    [classes],
  );

  const scheduleOptions = useMemo(() => {
    if (!resolvedClassKey) {
      return [{ value: "all", label: "Select a class first" }];
    }
    const schedules = sortSessions(classDetail?.schedules ?? []);
    return [
      { value: "all", label: "All sessions (this class)" },
      ...schedules.map((s) => ({
        value: s.id,
        label: `${formatScheduleDateOnly(s.date)} · ${formatScheduleTimeRange12h(s.startTime, s.endTime)}${isCancelledSession(s) ? " (cancelled)" : ""}`,
      })),
    ];
  }, [classDetail?.schedules, resolvedClassKey]);

  useEffect(() => {
    // Wait for fresh data before deciding a session no longer exists.
    if (!scheduleView || !classDetail || isClassFetching) return;
    const exists = (classDetail.schedules ?? []).some(
      (s) => s.id === scheduleFilter,
    );
    if (!exists) {
      setScheduleFilter("all");
      if (isClassLocked) {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete("classScheduleId");
            return next;
          },
          { replace: true },
        );
      } else {
        patchAttendanceSearchParams(setSearchParams, {
          classScheduleId: null,
        });
      }
    }
  }, [
    classDetail,
    isClassFetching,
    scheduleFilter,
    scheduleView,
    setSearchParams,
    isClassLocked,
  ]);

  // The page number belongs to one set of filters: changing any of them starts
  // again at page 1 in the same render, without a stale request.
  const filterKey = JSON.stringify([
    locationFilter,
    resolvedClassKey,
    scheduleFilter,
    memberFilter,
    statusFilter,
    checkedInOnly,
    dateFrom,
    dateTo,
    debouncedMemberSearch,
  ]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: filterKey, page: next });

  const listParams = {
    page,
    limit,
    classId: resolvedClassKey || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    ...(simplifiedEmbed
      ? {}
      : {
          locationId: locationFilter === "all" ? undefined : locationFilter,
          memberId: memberFilter || undefined,
        }),
  };

  const scheduleParams = {
    page,
    limit,
    ...(simplifiedEmbed
      ? {}
      : {
          status: statusFilter === "all" ? undefined : statusFilter,
          // The API misreads `false`, so only "checked in" can be requested.
          hasCheckedIn: checkedInOnly ? true : undefined,
          memberSearch: debouncedMemberSearch || undefined,
        }),
  };

  const classNameFallback = classDetail?.name ?? "";

  const listQuery = useClassAttendanceListQuery(listParams, {
    enabled: !scheduleView && !isRangeInvalid,
  });

  const scheduleQuery = useScheduleAttendanceQuery(
    scheduleView ? scheduleFilter : "",
    scheduleParams,
    classNameFallback,
    { enabled: scheduleView },
  );

  const activeQuery = scheduleView ? scheduleQuery : listQuery;
  const rows = activeQuery.data?.rows ?? [];
  const totalItems = activeQuery.data?.total ?? 0;
  const totalPages = activeQuery.data?.totalPages ?? 1;
  const isLoading = activeQuery.isLoading;
  const selectedSchedule = useMemo(() => {
    if (scheduleFilter === "all" || !classDetail) return null;
    return (
      (classDetail.schedules ?? []).find((s) => s.id === scheduleFilter) ?? null
    );
  }, [classDetail, scheduleFilter]);

  const handleClassChange = (value: string) => {
    if (isClassLocked) return;
    setClassFilter(value);
    setScheduleFilter("all");
    patchAttendanceSearchParams(setSearchParams, {
      classId: value !== "all" ? value : null,
      classScheduleId: null,
    });
  };

  const handleScheduleChange = (value: string) => {
    setScheduleFilter(value);
    if (isClassLocked) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value !== "all") next.set("classScheduleId", value);
          else next.delete("classScheduleId");
          return next;
        },
        { replace: true },
      );
    } else {
      patchAttendanceSearchParams(setSearchParams, {
        classScheduleId: value !== "all" ? value : null,
      });
    }
  };

  const columns = useMemo<ColumnDef<ClassAttendanceTableRow>[]>(() => {
    const base: ColumnDef<ClassAttendanceTableRow>[] = [
      ...(!simplifiedEmbed
        ? [
            {
              accessorKey: "className",
              header: "Class",
              cell: ({ row }) => (
                <div className="text-sm font-medium">
                  {row.original.className}
                </div>
              ),
            } satisfies ColumnDef<ClassAttendanceTableRow>,
          ]
        : []),
      {
        accessorKey: "member",
        header: "Member",
        cell: ({ row }) => <div className="text-sm">{row.original.member}</div>,
      },
      {
        accessorKey: "date",
        header: "Date",
        cell: ({ row }) => {
          const dateStr = formatAttendanceCellDate(row.original.date);
          const timeStr = row.original.time
            ? formatClockString12h(row.original.time)
            : null;
          return (
            <div className="text-sm">
              <span>{dateStr}</span>
              {timeStr && (
                <span className="text-muted-foreground ml-1.5">[{timeStr}]</span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.original.status.toLowerCase();
          let variant: "default" | "secondary" | "destructive" = "secondary";
          if (status === "completed") variant = "default";
          else if (status === "cancelled" || status === "no_show") variant = "destructive";
          const label = row.original.status.replace(/_/g, " ");
          return (
            <Badge variant={variant} className="capitalize">
              {label}
            </Badge>
          );
        },
      },
      ...(!simplifiedEmbed
        ? [
            {
              accessorKey: "location",
              header: "Location",
              cell: ({ row }) => (
                <div className="text-sm">{row.original.location}</div>
              ),
            } satisfies ColumnDef<ClassAttendanceTableRow>,
          ]
        : []),
    ];

    if (scheduleView) {
      const checkedInCol: ColumnDef<ClassAttendanceTableRow> = {
        id: "checkedIn",
        header: "Checked in",
        cell: ({ row }) => (
          <div className="text-sm">{row.original.checkedIn ?? "—"}</div>
        ),
      };
      base.splice(simplifiedEmbed ? 2 : 3, 0, checkedInCol);
    }

    return base;
  }, [scheduleView, simplifiedEmbed]);

  const contextBanner: ReactNode =
    simplifiedEmbed ? null : scheduleView && classDetail && selectedSchedule ? (
      <Card className="rounded-md border-[#F4F4F4] bg-white shadow-none">
        <CardContent className="p-4">
          <p className="text-muted-foreground text-xs font-medium">
            Attendance for session
          </p>
          <p className="text-lg font-semibold">{classDetail.name}</p>
          <p className="text-muted-foreground text-sm">
            {formatScheduleDateOnly(selectedSchedule.date)} ·{" "}
            {formatScheduleTimeRange12h(
              selectedSchedule.startTime,
              selectedSchedule.endTime,
            )}
          </p>
        </CardContent>
      </Card>
    ) : resolvedClassKey && classDetail && !scheduleView ? (
      <Card className="rounded-md border-[#F4F4F4] bg-white shadow-none">
        <CardContent className="p-4">
          <p className="text-muted-foreground text-xs font-medium">
            Filtered by class
          </p>
          <p className="text-lg font-semibold">{classDetail.name}</p>
          <p className="text-muted-foreground text-sm">
            Showing all sessions for this class. Pick a session to search
            members and filter by status.
          </p>
        </CardContent>
      </Card>
    ) : null;

  const body = (
    <div
      className={
        embedded
          ? "flex flex-col gap-4"
          : "flex flex-col gap-4 py-4 md:gap-6 md:py-6"
      }
    >
      {!embedded ? (
        <div className="px-4 lg:px-6">
          <h1 className="text-3xl font-medium">Attendance</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Class attendance across your gym or for a single scheduled session.
          </p>
        </div>
      ) : null}

      <div className={embedded ? "space-y-4" : "space-y-4 px-4 lg:px-6"}>
        {contextBanner}

        <div className="flex flex-wrap items-end gap-3">
          {!isClassLocked ? (
            <FilterSelect
              label="Class"
              value={classFilter}
              onChange={handleClassChange}
              disabled={classesLoading}
              options={classOptions}
              widthClass="min-w-[220px]"
            />
          ) : null}
          <FilterSelect
            label="Schedule"
            value={scheduleFilter}
            onChange={handleScheduleChange}
            disabled={!resolvedClassKey || classDetailLoading || !classDetail}
            options={scheduleOptions}
            widthClass="min-w-[280px]"
          />
          {simplifiedEmbed && !scheduleView ? (
            <>
              {(
                [
                  ["From", dateFrom, setDateFrom],
                  ["To", dateTo, setDateTo],
                ] as const
              ).map(([label, value, setValue]) => (
                <div key={label} className="flex flex-col gap-1">
                  <Label
                    htmlFor={`attendance-${label}`}
                    className="text-muted-foreground text-xs"
                  >
                    {label}
                  </Label>
                  <Input
                    id={`attendance-${label}`}
                    type="date"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="h-10 w-[160px] bg-card"
                  />
                </div>
              ))}
            </>
          ) : null}
          {!simplifiedEmbed && scheduleView ? (
            <>
              <FilterSelect
                label="Status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_OPTIONS}
              />
              <FilterSelect
                label="Checked in"
                value={checkedInOnly ? "yes" : "all"}
                onChange={(v) => setCheckedInOnly(v === "yes")}
                options={[
                  { value: "all", label: "All" },
                  { value: "yes", label: "Checked in only" },
                ]}
              />
              <div className="flex flex-col gap-1">
                <Label
                  htmlFor="attendance-search"
                  className="text-muted-foreground text-xs"
                >
                  Member
                </Label>
                <Input
                  id="attendance-search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="h-10 w-[240px] bg-card"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                loading={isExporting}
                onClick={() => void exportAttendance()}
              >
                Export CSV
              </Button>
            </>
          ) : null}
        </div>

        {!simplifiedEmbed && !scheduleView ? (
          <TableFilterBar
            showSearch={false}
            locationValue={locationFilter}
            onLocationChange={setLocationFilter}
            locations={(locations ?? []).map((loc) => ({
              value: loc.id,
              label: loc.locationName,
            }))}
            locationDisabled={locationsLoading}
            dateValue={dateFrom}
            onDateChange={setDateFrom}
            dateToValue={dateTo}
            onDateToChange={setDateTo}
            actionNode={
              <MemberSearchDropdown
                value={memberFilter}
                onValueChange={setMemberFilter}
                placeholder="All members"
                locationId={effectiveLocationId}
                className="h-10 w-[180px] bg-card"
              />
            }
          />
        ) : null}

        {scheduleView ? <SessionRosterCard sessionId={scheduleFilter} locationId={locationFilter === "all" ? undefined : locationFilter} /> : null}

        {isRangeInvalid && !scheduleView ? (
          <p role="alert" className="text-destructive text-sm">
            The "From" date is after the "To" date.
          </p>
        ) : activeQuery.isError ? (
          <QueryError
            title="Could not load attendance"
            error={activeQuery.error}
            onRetry={() => void activeQuery.refetch()}
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(row) => row.id}
            emptyMessage="No attendance records found."
            enableDragAndDrop={false}
            enableColumnVisibility={false}
            enableRowSelection={false}
            defaultPageSize={limit}
            isLoading={isLoading}
            serverPagination={{
              totalItems,
              pageIndex: page - 1,
              pageSize: limit,
              pageCount: Math.max(1, totalPages),
              onPageChange: (pageIndex) => setPage(pageIndex + 1),
              onPageSizeChange: (next) => {
                setLimit(next);
                setPageState({ key: filterKey, page: 1 });
              },
            }}
          />
        )}
      </div>
    </div>
  );

  if (embedded) return body;
  return <DashboardLayout>{body}</DashboardLayout>;
}
