import * as React from "react";
import { Link } from "react-router-dom";
import {
  IconCalendarWeekFilled,
  IconCreditCardFilled,
} from "@tabler/icons-react";
import { Layers3, UsersRound } from "lucide-react";
import type { GymOwnerAnalyticsDashboard } from "../types";
import { formatNgn } from "@/lib/format-ngn";
import { SummaryMetricCard } from "./summary-metric-card";

type MetricCardTheme = {
  icon: React.ReactNode;
  iconBgVar: string;
  iconColorVar: string;
  title: string;
  value: string;
  valueCaption?: string;
  captionReplacesTrend?: boolean;
  valueColorVar: string;
  hoverShadowClass: string;
  cssVars: React.CSSProperties;
  href: string;
};

function mergeCssVars(vars: Record<string, string>) {
  return vars as React.CSSProperties;
}

function formatInt(n: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(n);
}

type SectionCardsProps = {
  analytics: GymOwnerAnalyticsDashboard | undefined;
  /** True when a complete date range is applied (the figures then cover that range). */
  rangeActive?: boolean;
};

export function SectionCards({
  analytics,
  rangeActive = false,
}: SectionCardsProps) {
  const baseVars = {
    "--success-500": "#22c55e",
    "--error-400": "#dc5959",
    "--grey-800": "#3c3c3c",
    "--grey-500": "#959595",
  } as Record<string, string>;

  const totalRevenue = analytics?.totalRevenue ?? 0;
  const monthlyRevenue = analytics?.monthlyRevenue ?? 0;
  const totalMembers = analytics?.totalMembers ?? 0;
  const activeMembers = analytics?.activeMembers ?? 0;
  const activeSubscriptions = analytics?.activeSubscriptions ?? 0;
  const todaysAttendance = analytics?.todaysAttendance ?? 0;

  const cardThemes: MetricCardTheme[] = [
    {
      title: rangeActive ? "Revenue in range" : "Total revenue",
      value: formatNgn(totalRevenue),
      valueCaption: rangeActive
        ? undefined
        : `This month ${formatNgn(monthlyRevenue)}`,
      captionReplacesTrend: true,
      icon: <IconCreditCardFilled className="size-6" />,
      iconBgVar: "var(--primary-50)",
      iconColorVar: "var(--primary-500)",
      valueColorVar: "var(--primary-500)",
      hoverShadowClass: "hover:shadow-[0_14px_30px_-20px_rgba(255,91,4,0.28)]",
      cssVars: mergeCssVars({
        ...baseVars,
        "--primary-50": "#ffefe6",
        "--primary-500": "#ff5b04",
      }),
      href: "/dashboard/payments/transactions",
    },
    {
      title: rangeActive ? "New members in range" : "Total members",
      value: formatInt(totalMembers),
      valueCaption: `${formatInt(activeMembers)} active`,
      captionReplacesTrend: true,
      icon: <UsersRound className="size-6 fill-current stroke-[1.8]" />,
      iconBgVar: "var(--purple-50)",
      iconColorVar: "var(--purple-500)",
      valueColorVar: "var(--purple-500)",
      hoverShadowClass:
        "hover:shadow-[0_14px_30px_-20px_rgba(126,82,255,0.26)]",
      cssVars: mergeCssVars({
        ...baseVars,
        "--purple-50": "#f2eeff",
        "--purple-500": "#7e52ff",
      }),
      href: "/dashboard/members",
    },
    {
      title: "Active subscriptions",
      value: formatInt(activeSubscriptions),
      icon: <Layers3 className="size-6 fill-current stroke-[1.8]" />,
      iconBgVar: "var(--blue-50)",
      iconColorVar: "var(--blue-500)",
      valueColorVar: "var(--blue-500)",
      hoverShadowClass: "hover:shadow-[0_14px_30px_-20px_rgba(67,66,255,0.26)]",
      cssVars: mergeCssVars({
        ...baseVars,
        "--blue-50": "#ececff",
        "--blue-500": "#4342ff",
      }),
      href: "/dashboard/subscriptions",
    },
    {
      title: "Today's check-ins",
      value: formatInt(todaysAttendance),
      icon: <IconCalendarWeekFilled className="size-6" />,
      iconBgVar: "var(--error-50)",
      iconColorVar: "var(--error-500)",
      valueColorVar: "var(--error-500)",
      hoverShadowClass: "hover:shadow-[0_14px_30px_-20px_rgba(211,47,47,0.22)]",
      cssVars: mergeCssVars({
        ...baseVars,
        "--error-50": "#fbeaea",
        "--error-500": "#d32f2f",
      }),
      href: "/dashboard/check-in",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      {cardThemes.map((card) => {
        return (
          <Link key={card.title} to={card.href} className="block">
            <SummaryMetricCard
              title={card.title}
              value={card.value}
              valueCaption={card.valueCaption}
              captionReplacesTrend={card.captionReplacesTrend}
              icon={card.icon}
              iconBgVar={card.iconBgVar}
              iconColorVar={card.iconColorVar}
              valueColorVar={card.valueColorVar}
              hoverShadowClass={card.hoverShadowClass}
              style={card.cssVars}
            />
          </Link>
        );
      })}
    </div>
  );
}
