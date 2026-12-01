import { Navigate } from "react-router-dom";

import type { OperatingHoursLocationState } from "@/features/locations/constants/operating-hours-nav";
import { BlockLoader } from "@/components/loader/block-loader";
import { useLocationsQuery } from "@/features/locations/services";
import { useSelectedLocationId } from "@/hooks/use-selected-location";

/**
 * Legacy route: operating hours are per location. Prefer
 * `/dashboard/locations/:id/operating-hours`.
 */
export default function OperatingHoursRedirectPage() {
  const selectedLocationId = useSelectedLocationId();
  const { isLoading } = useLocationsQuery();
  // The stored selection is only trusted once the location list confirms it.
  if (isLoading) return <BlockLoader />;
  if (selectedLocationId) {
    return (
      <Navigate
        to={`/dashboard/locations/${selectedLocationId}/operating-hours`}
        replace
        state={
          {
            operatingHoursFrom: "location-detail",
          } satisfies OperatingHoursLocationState
        }
      />
    );
  }
  return <Navigate to="/dashboard/locations" replace />;
}
