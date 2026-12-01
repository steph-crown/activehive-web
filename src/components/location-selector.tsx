import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSelectedLocationId } from "@/hooks/use-selected-location";
import { useAuthStore, useLocationStore } from "@/store";
import { useLocationsQuery } from "@/features/locations/services";
import { IconMapPin, IconChevronDown } from "@tabler/icons-react";

export function LocationSelector() {
  const setSelectedLocation = useLocationStore((s) => s.setSelectedLocation);
  const selectedLocationId = useSelectedLocationId();
  const isOwner = useAuthStore((s) => s.user?.role === "gym_owner");
  const {
    data: locations,
    isLoading: locationsLoading,
    isError,
    refetch,
  } = useLocationsQuery();

  const selectedLocation = locations?.find(
    (loc) => loc.id === selectedLocationId
  );

  if (!isOwner) return null;

  if (isError) {
    return (
      <button
        type="button"
        onClick={() => void refetch()}
        className="text-destructive text-sm"
      >
        Locations failed to load. Retry
      </button>
    );
  }

  let label = selectedLocation ? selectedLocation.locationName : "Global";
  if (locationsLoading) label = "Loading…";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          disabled={locationsLoading}
        >
          <IconMapPin className="h-4 w-4" />
          <span>{label}</span>
          <IconChevronDown className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          onClick={() => setSelectedLocation(null)}
          className={!selectedLocationId ? "bg-accent" : ""}
        >
          Global
        </DropdownMenuItem>
        {locations?.map((location) => (
          <DropdownMenuItem
            key={location.id}
            onClick={() => setSelectedLocation(location.id)}
            className={
              selectedLocationId === location.id ? "bg-accent" : ""
            }
          >
            {location.locationName}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
