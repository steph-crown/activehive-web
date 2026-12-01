import { useState } from "react";
import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocationsQuery, useGymProfileQuery } from "@/features/locations/services";
import { QueryError } from "@/components/molecules/query-error";
import { useSelectedLocationId } from "@/hooks/use-selected-location";
import { useToast } from "@/hooks/use-toast";
import { printCheckInQr } from "../lib/print-qr";
import { useCheckInQrQuery } from "../services";

type GenerateQrDialogProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
};

export function GenerateQrDialog({ open, onOpenChange }: GenerateQrDialogProps) {
  const headerLocationId = useSelectedLocationId();
  const { showError } = useToast();
  const [pickedLocationId, setPickedLocationId] = useState<string | null>(null);
  const selectedLocationId = pickedLocationId ?? headerLocationId;

  const {
    data: locations,
    isLoading: locationsLoading,
    error: locationsError,
    refetch: refetchLocations,
  } = useLocationsQuery();
  const { data: gymProfile } = useGymProfileQuery();

  const {
    data: qrData,
    isLoading: qrLoading,
    error: qrError,
    refetch: refetchQr,
  } = useCheckInQrQuery(open ? selectedLocationId : null);

  const handleOpenChange = (next: boolean) => {
    if (!next) setPickedLocationId(null);
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generate Check-in QR</DialogTitle>
          <DialogDescription>
            Select a location to generate its check-in QR code. Print and place
            it at the entrance — members scan it from the app to check in.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {locationsError ? (
            <QueryError
              title="We couldn't load your locations"
              error={locationsError}
              onRetry={() => void refetchLocations()}
            />
          ) : null}
          <Select
            value={selectedLocationId ?? ""}
            onValueChange={(v) => setPickedLocationId(v || null)}
            disabled={locationsLoading}
          >
            <SelectTrigger className="w-full">
              <SelectValue
                placeholder={
                  locationsLoading ? "Loading locations…" : "Select a location"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {(locations ?? []).map((loc) => (
                <SelectItem key={loc.id} value={loc.id}>
                  {loc.locationName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedLocationId && (
            <div className="flex flex-col items-center gap-4">
              {qrLoading && <Skeleton className="size-52 rounded-lg" />}

              {qrError && !qrLoading && (
                <QueryError
                  title="Couldn't generate the QR code"
                  error={qrError}
                  onRetry={() => void refetchQr()}
                />
              )}

              {qrData && !qrLoading && (
                <>
                  {!qrData.isActive && (
                    <p role="alert" className="text-destructive text-center text-sm">
                      This location is inactive, so members can't check in with
                      this code.
                    </p>
                  )}
                  <div className="rounded-lg border border-[#F4F4F4] p-3">
                    <img
                      src={qrData.qrCode}
                      alt={`Check-in QR for ${qrData.locationName}`}
                      className="size-52"
                    />
                  </div>

                  <div className="text-center">
                    <p className="text-sm font-medium">{qrData.locationName}</p>
                    <p className="text-muted-foreground text-xs">
                      {qrData.gymName}
                    </p>
                  </div>

                  <Button
                    className="w-full"
                    onClick={() => {
                      const opened = printCheckInQr({
                        qrCode: qrData.qrCode,
                        locationName: qrData.locationName,
                        gymName: qrData.gymName,
                        logoUrl: gymProfile?.logoUrl,
                      });
                      if (!opened) {
                        showError(
                          "Couldn't open the print window",
                          "Allow pop-ups for this site, or download the image instead.",
                        );
                      }
                    }}
                  >
                    <Printer className="mr-2 size-4" />
                    Print QR code
                  </Button>
                  <Button variant="outline" className="w-full" asChild>
                    <a href={qrData.qrCode} download={`check-in-qr-${qrData.locationId}.png`}>
                      Download image
                    </a>
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
