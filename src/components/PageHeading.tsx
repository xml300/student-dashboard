import * as React from "react";
import { cn } from "@/lib/utils";

interface PageHeadingProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}

const PageHeading = ({
  title,
  description,
  eyebrow,
  actions,
  className,
}: PageHeadingProps) => (
  <div
    className={cn(
      "mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-4",
      className
    )}
  >
    <div className="min-w-0 space-y-1">
      {eyebrow ? (
        <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground leading-[1.15]">
        {title}
      </h1>
      {description ? (
        <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
          {description}
        </p>
      ) : null}
    </div>
    {actions ? (
      <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
    ) : null}
  </div>
);

export default PageHeading;
