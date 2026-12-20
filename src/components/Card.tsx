import * as React from "react";
import { cn } from "@/lib/utils";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

const Card: React.FC<CardProps> = ({ children, className = "", onClick }) => {
  return (
    <div
      className={cn(
        "rounded-[8px] border border-border bg-surface text-foreground p-5",
        onClick &&
          "cursor-pointer hover:bg-surface-muted/60 hover:border-border-strong ledger-motion",
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
};

export default Card;
