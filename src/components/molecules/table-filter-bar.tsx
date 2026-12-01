import type { ReactNode } from "react";
import { IconCalendar, IconDownload, IconFilter, IconSearch } from "@tabler/icons-react";
import { InlineLabeledDateField } from "@/components/molecules/inline-labeled-date-field";
import { useSelectedLocationId } from "@/hooks/use-selected-location";
import { useAuthStore } from "@/store/auth.store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = {
  value: string;
  label: string;
};

type TableFilterBarProps = {
  /** When false, hides the search field (other props may be omitted). */
  showSearch?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  locationValue: string;
  onLocationChange: (value: string) => void;
  locations: Option[];
  locationDisabled?: boolean;
  showMethodFilter?: boolean;
  methodValue?: string;
  onMethodChange?: (value: string) => void;
  methodOptions?: Option[];
  showTrainerFilter?: boolean;
  trainerValue?: string;
  onTrainerChange?: (value: string) => void;
  trainerOptions?: Option[];
  trainerDisabled?: boolean;
  showMemberFilter?: boolean;
  memberValue?: string;
  onMemberChange?: (value: string) => void;
  memberOptions?: Option[];
  memberDisabled?: boolean;
  dateValue?: string;
  onDateChange?: (value: string) => void;
  /** Visible label saying what the single date filters by. */
  dateLabel?: string;
  /** When set with `onDateToChange`, shows a second date field for the end of the range. */
  dateToValue?: string;
  onDateToChange?: (value: string) => void;
  /** Defaults to showing the button only when `onActionClick` is provided. */
  showExportButton?: boolean;
  actionLabel?: string;
  onActionClick?: () => void;
  actionNode?: ReactNode;
};

export function TableFilterBar({
  showSearch = true,
  searchValue = "",
  onSearchChange = () => {},
  searchPlaceholder = "Search...",
  locationValue,
  onLocationChange,
  locations,
  locationDisabled = false,
  showMethodFilter = false,
  methodValue = "all",
  onMethodChange = () => {},
  methodOptions = [],
  showTrainerFilter = false,
  trainerValue = "all",
  onTrainerChange = () => {},
  trainerOptions = [],
  trainerDisabled = false,
  showMemberFilter = false,
  memberValue = "all",
  onMemberChange = () => {},
  memberOptions = [],
  memberDisabled = false,
  dateValue,
  onDateChange,
  dateLabel,
  dateToValue,
  onDateToChange,
  showExportButton,
  actionLabel = "Export",
  onActionClick,
  actionNode,
}: Readonly<TableFilterBarProps>) {
  // With a branch picked in the header, pages filter by it and this is hidden.
  const selectedLocationId = useSelectedLocationId();
  const isOwner = useAuthStore((state) => state.user?.role === "gym_owner");
  const showLocationDropdown = isOwner && selectedLocationId === null;
  const showExport = showExportButton ?? Boolean(onActionClick);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      {showSearch ? (
        <div className="relative min-w-[260px] flex-1">
          <IconSearch className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-10 border-[#F4F4F4] bg-white pl-9"
          />
        </div>
      ) : null}

      {showLocationDropdown ? (
        <Select
          value={locationValue}
          onValueChange={onLocationChange}
          disabled={locationDisabled}
        >
          <SelectTrigger className="h-10 w-[180px] border-[#F4F4F4] bg-white">
            <div className="flex items-center gap-2">
              <IconFilter className="size-4" />
              <SelectValue placeholder="All Locations" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {locations.map((location) => (
              <SelectItem key={location.value} value={location.value}>
                {location.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {showTrainerFilter ? (
        <Select
          value={trainerValue}
          onValueChange={onTrainerChange}
          disabled={trainerDisabled}
        >
          <SelectTrigger className="h-10 w-[180px] border-[#F4F4F4] bg-white">
            <div className="flex items-center gap-2">
              <IconFilter className="size-4" />
              <SelectValue placeholder="All Trainers" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Trainers</SelectItem>
            {trainerOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {showMemberFilter ? (
        <Select
          value={memberValue}
          onValueChange={onMemberChange}
          disabled={memberDisabled}
        >
          <SelectTrigger className="h-10 w-[180px] border-[#F4F4F4] bg-white">
            <div className="flex items-center gap-2">
              <IconFilter className="size-4" />
              <SelectValue placeholder="All Members" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Members</SelectItem>
            {memberOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {showMethodFilter ? (
        <Select value={methodValue} onValueChange={onMethodChange}>
          <SelectTrigger className="h-10 w-[180px] border-[#F4F4F4] bg-white">
            <div className="flex items-center gap-2">
              <IconFilter className="size-4" />
              <SelectValue placeholder="All Methods" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Methods</SelectItem>
            {methodOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {onDateToChange != null ? (
        <>
          <InlineLabeledDateField
            id="filter-date-from"
            label="From"
            value={dateValue ?? ""}
            onChange={(value) => onDateChange?.(value)}
            className="border-[#F4F4F4] bg-white shadow-none"
          />
          <InlineLabeledDateField
            id="filter-date-to"
            label="To"
            value={dateToValue ?? ""}
            onChange={onDateToChange}
            className="border-[#F4F4F4] bg-white shadow-none"
          />
        </>
      ) : onDateChange != null ? (
        <div className="relative flex items-center gap-2">
          <Label
            htmlFor="filter-date"
            className={dateLabel ? "text-muted-foreground text-xs" : "sr-only"}
          >
            {dateLabel ?? "Date"}
          </Label>
          <Input
            id="filter-date"
            type="date"
            value={dateValue ?? ""}
            onChange={(event) => onDateChange(event.target.value)}
            className="h-10 w-[145px] border-[#F4F4F4] bg-white pr-9"
          />
          <IconCalendar className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
        </div>
      ) : null}

      {actionNode !== undefined ? (
        actionNode
      ) : showExport ? (
        <Button
          variant="outline"
          className="h-10 border-[#F4F4F4]"
          onClick={onActionClick}
        >
          <IconDownload className="mr-1 h-4 w-4" />
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
