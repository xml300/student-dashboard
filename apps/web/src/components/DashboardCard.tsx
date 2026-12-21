import * as React from "react";
import { cn } from "@/lib/utils";

interface DashboardCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  className?: string;
}

const DashboardCard = ({ title, value, icon, className }: DashboardCardProps) => (
  <div
    className={cn(
      "rounded-[8px] border border-border bg-surface text-foreground p-4 sm:p-5 flex items-center gap-4",
      className
    )}
  >
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface-muted text-primary [&>svg]:h-5 [&>svg]:w-5">
      {icon}
    </div>
    <div className="min-w-0">
      <h3 className="font-sans text-[11px] font-medium text-muted-foreground uppercase tracking-[0.06em] truncate">
        {title}
      </h3>
      <p className="font-mono-tabular text-2xl font-medium text-foreground tracking-tight leading-tight mt-1">
        {value}
      </p>
    </div>
  </div>
);

export default DashboardCard;
