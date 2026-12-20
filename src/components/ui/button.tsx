import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[6px] text-sm font-medium whitespace-nowrap ledger-motion cursor-pointer ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground border border-transparent hover:bg-primary/90",
        destructive:
          "bg-status-absent text-destructive-foreground border border-transparent hover:bg-status-absent/90",
        outline:
          "border border-border-strong bg-surface text-foreground hover:bg-surface-muted hover:border-muted-foreground",
        secondary:
          "border border-secondary/30 bg-secondary-soft text-secondary hover:bg-secondary/15",
        ghost:
          "border border-transparent bg-transparent text-foreground hover:bg-surface-muted",
        link:
          "text-primary underline-offset-4 hover:underline px-0 min-h-0 h-auto",
      },
      size: {
        default: "min-h-[44px] sm:min-h-[40px] px-4 py-2",
        sm: "min-h-[44px] sm:min-h-[38px] rounded-[6px] px-3 text-xs",
        lg: "min-h-[48px] rounded-[6px] px-6 text-sm",
        icon: "h-11 w-11 min-h-[44px] min-w-[44px] sm:h-10 sm:w-10 sm:min-h-[40px] sm:min-w-[40px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
