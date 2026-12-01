import { useLocation } from "react-router-dom";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { LocationSelector } from "@/components/location-selector";
import { NotificationsBell } from "@/features/notifications/components";

/** First match wins, so specific paths come before their parents. */
const PAGE_TITLES: Array<[RegExp, string]> = [
  [/^\/dashboard$/, "Dashboard"],
  [/^\/dashboard\/check-in$/, "Check-In"],
  [/^\/dashboard\/members$/, "Members"],
  [/^\/dashboard\/members\/new$/, "Add Member"],
  [/^\/dashboard\/members\/[^/]+$/, "Member Profile"],
  [/^\/dashboard\/members\/[^/]+\/edit$/, "Edit Member"],
  [/^\/dashboard\/membership-plans$/, "Membership Plans"],
  [/^\/dashboard\/subscriptions$/, "Subscriptions"],
  [/^\/dashboard\/subscriptions\/[^/]+$/, "Subscription Details"],
  [/^\/dashboard\/trainers$/, "All Trainers"],
  [/^\/dashboard\/trainers\/assignments$/, "Trainer Assignments"],
  [/^\/dashboard\/classes$/, "Classes"],
  [/^\/dashboard\/classes\/attendance$/, "Attendance"],
  [/^\/dashboard\/classes\/[^/]+$/, "Class Details"],
  [/^\/dashboard\/locations$/, "Locations"],
  [/^\/dashboard\/locations\/new$/, "Add Location"],
  [/^\/dashboard\/locations\/[^/]+\/facilities$/, "Facilities"],
  [/^\/dashboard\/(locations\/[^/]+\/)?operating-hours$/, "Operating Hours"],
  [/^\/dashboard\/locations\/[^/]+$/, "Location Details"],
  [/^\/dashboard\/gym-profile$/, "Gym Profile"],
  [/^\/dashboard\/announcements$/, "Announcements"],
  [/^\/dashboard\/terms$/, "Terms & Documents"],
  [/^\/dashboard\/staff$/, "Staff"],
  [/^\/dashboard\/staff\/roles$/, "Roles"],
  [/^\/dashboard\/payments\/transactions$/, "Transactions"],
  [/^\/dashboard\/payments\/invoices$/, "Invoices"],
  [/^\/dashboard\/payments\/refunds$/, "Refunds"],
  [/^\/dashboard\/marketing\/promo-codes$/, "Promo Codes"],
  [/^\/dashboard\/marketing\/email-campaigns$/, "Email Campaigns"],
];

const getPageTitle = (pathname: string): string =>
  PAGE_TITLES.find(([pattern]) => pattern.test(pathname))?.[1] ?? "Dashboard";

export function SiteHeader() {
  const location = useLocation();
  const title = getPageTitle(location.pathname);

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 data-[orientation=vertical]:h-4"
        />
        <h1 className="text-base font-medium">{title}</h1>

        <div className="ml-auto flex items-center gap-2">
          <NotificationsBell />
          <LocationSelector />
        </div>
      </div>
    </header>
  );
}
