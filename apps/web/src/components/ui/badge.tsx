import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-xs font-medium leading-none whitespace-nowrap ledger-motion focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background",
  {
    variants: {
      variant: {
        default:
          "border-primary/25 bg-primary-soft text-primary",
        solid:
          "border-transparent bg-primary text-primary-foreground",
        secondary:
          "border-secondary/30 bg-secondary-soft text-secondary",
        destructive:
          "border-status-absent/25 bg-status-absent-soft text-status-absent",
        outline:
          "border-border-strong bg-surface text-foreground",
        muted:
          "border-border bg-surface-muted text-muted-foreground",
        success:
          "border-status-present/25 bg-status-present-soft text-status-present",
        warning:
          "border-status-late/25 bg-status-late-soft text-status-late",
        verified:
          "border-status-verified/25 bg-status-verified-soft text-status-verified",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
