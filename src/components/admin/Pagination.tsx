import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  className,
}) => {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-wrap items-center justify-center gap-2 mt-6",
        className
      )}
    >
      <button
        type="button"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-surface-muted hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-45 disabled:pointer-events-none ledger-motion cursor-pointer"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        aria-label="Go to previous page"
      >
        <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Previous</span>
      </button>

      <span className="px-3 font-mono-tabular text-xs sm:text-sm text-muted-foreground">
        Page{" "}
        <span className="font-medium text-foreground">{currentPage}</span> of{" "}
        <span className="font-medium text-foreground">{totalPages}</span>
      </span>

      <button
        type="button"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-surface-muted hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-45 disabled:pointer-events-none ledger-motion cursor-pointer"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        aria-label="Go to next page"
      >
        <span>Next</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </nav>
  );
};

export default Pagination;
