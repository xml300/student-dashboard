"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

export interface FilterType {
  dateRange: string;
  student: string;
  statuses: string[];
}

interface FilterPanelProps {
  filters: FilterType;
  onChange: (filters: FilterType) => void;
}

const STATUS_OPTIONS = [
  { id: "present", label: "Present" },
  { id: "absent-unexcused", label: "Absent (Unexcused)" },
  { id: "absent-excused", label: "Absent (Excused)" },
  { id: "late", label: "Late" },
];

export default function FilterPanel({ filters, onChange }: FilterPanelProps) {
  const handleDateRangeChange = (value: string) => {
    onChange({ ...filters, dateRange: value });
  };

  const handleStudentSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...filters, student: e.target.value });
  };

  const handleStatusChange = (status: string, checked: boolean) => {
    const nextStatuses = new Set(filters.statuses || []);
    if (checked) {
      nextStatuses.add(status);
    } else {
      nextStatuses.delete(status);
    }
    onChange({ ...filters, statuses: Array.from(nextStatuses) });
  };

  const handleClear = () => {
    onChange({ dateRange: "this-semester", student: "", statuses: [] });
  };

  return (
    <div className="ledger-surface p-4 space-y-5">
      <div className="flex justify-between items-center border-b border-border pb-3">
        <h2 className="font-display text-base font-medium text-foreground">
          Filters
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleClear}
          className="min-h-[44px] sm:min-h-[36px] text-xs text-muted-foreground hover:text-foreground gap-1"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="date-range"
          className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground"
        >
          Date Range
        </Label>
        <Select
          value={filters.dateRange || "this-semester"}
          onValueChange={handleDateRangeChange}
        >
          <SelectTrigger id="date-range" className="min-h-[44px]">
            <SelectValue placeholder="Select a range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="this-semester">This Semester</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="yesterday">Yesterday</SelectItem>
            <SelectItem value="this-week">This Week</SelectItem>
            <SelectItem value="last-week">Last Week</SelectItem>
            <SelectItem value="this-month">This Month</SelectItem>
            <SelectItem value="last-month">Last Month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="student-search"
          className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground"
        >
          Search Student
        </Label>
        <Input
          id="student-search"
          placeholder="Name or matric no..."
          value={filters.student || ""}
          onChange={handleStudentSearch}
          className="min-h-[44px]"
        />
      </div>

      <div className="space-y-2">
        <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Attendance Status
        </span>
        <div className="space-y-1">
          {STATUS_OPTIONS.map((item) => (
            <label
              key={item.id}
              htmlFor={item.id}
              className="flex items-center gap-2.5 min-h-[44px] px-2 -mx-2 rounded-[6px] hover:bg-surface-muted/60 cursor-pointer ledger-motion"
            >
              <Checkbox
                id={item.id}
                checked={filters.statuses?.includes(item.label) || false}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  handleStatusChange(item.label, e.target.checked)
                }
              />
              <span className="text-sm text-foreground">{item.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
