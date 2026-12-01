import { useEffect } from "react";
import { useLocationsQuery } from "@/features/locations/services";
import { useLocationStore } from "@/store/location.store";

/**
 * The branch picked in the header, or null for "Global". An id that isn't one of
 * this account's locations is never applied, and is forgotten.
 */
export function useSelectedLocationId(): string | null {
  const selectedLocationId = useLocationStore((s) => s.selectedLocationId);
  const clear = useLocationStore((s) => s.clearSelectedLocation);
  const { data: locations } = useLocationsQuery();

  const isKnown = Boolean(
    locations?.some((location) => location.id === selectedLocationId),
  );

  useEffect(() => {
    if (locations && selectedLocationId && !isKnown) clear();
  }, [locations, selectedLocationId, isKnown, clear]);

  return isKnown ? selectedLocationId : null;
}

/** A page's own location filter, overridden by the header selection. */
export function useEffectiveLocationFilter(localValue: string): string {
  return useSelectedLocationId() ?? localValue;
}
