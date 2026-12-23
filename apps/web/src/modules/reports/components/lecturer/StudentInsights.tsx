"use client";

import React, { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AvatarMonogram, StatusBadge, EmptyState } from "@/components/CivicPrimitives";
import type { AttendanceData } from "./LecturerReportContainer";

interface StudentSummary {
  id: string;
  name: string;
  matricNo: string;
  ratePct: number;
  absences: number;
  lates: number;
  total: number;
}

export default function StudentInsights({
  attendanceData,
}: {
  attendanceData: AttendanceData[];
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("name");

  const studentData = useMemo<StudentSummary[]>(() => {
    const summary: Record<string, StudentSummary & { present: number }> = {};
    for (const r of attendanceData) {
      const id = String(r.studentId);
      if (!summary[id]) {
        summary[id] = {
          id,
          name: r.studentName,
          matricNo: r.matricNo,
          ratePct: 0,
          absences: 0,
          lates: 0,
          total: 0,
          present: 0,
        };
      }
      summary[id].total += 1;
      const norm = (r.status || "").toLowerCase();
      if (norm === "present") summary[id].present += 1;
      if (norm === "late") {
        summary[id].lates += 1;
        summary[id].present += 1;
      }
      if (norm.includes("absent")) {
        summary[id].absences += 1;
      }
    }

    return Object.values(summary).map((st) => ({
      id: st.id,
      name: st.name,
      matricNo: st.matricNo,
      ratePct: st.total > 0 ? Math.round((st.present / st.total) * 100) : 0,
      absences: st.absences,
      lates: st.lates,
      total: st.total,
    }));
  }, [attendanceData]);

  const filteredAndSortedStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return studentData
      .filter(
        (st) =>
          !q ||
          st.name.toLowerCase().includes(q) ||
          st.matricNo.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === "attendance") return b.ratePct - a.ratePct;
        if (sortBy === "absences") return b.absences - a.absences;
        return a.name.localeCompare(b.name);
      });
  }, [studentData, searchTerm, sortBy]);

  const renderRate = (pct: number) => {
    if (pct >= 75) return <StatusBadge status="present" label={`${pct}%`} size="sm" />;
    if (pct >= 50) return <StatusBadge status="late" label={`${pct}%`} size="sm" />;
    return <StatusBadge status="absent" label={`${pct}%`} size="sm" />;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            aria-label="Search students by name or matric number"
            placeholder="Search name or matric no..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 min-h-[44px]"
          />
        </div>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger aria-label="Sort students by" className="w-full sm:w-[190px] min-h-[44px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Name (A–Z)</SelectItem>
            <SelectItem value="attendance">Attendance Rate</SelectItem>
            <SelectItem value="absences">Most Absences</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredAndSortedStudents.length === 0 ? (
        <EmptyState
          compact
          icon={<Users />}
          title="No student insights available"
          description="Try broadening your search or selecting a course with attendance entries."
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          <div className="hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Matric No</TableHead>
                  <TableHead className="text-center">Attendance</TableHead>
                  <TableHead className="text-right">Absences</TableHead>
                  <TableHead className="text-right">Lates</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAndSortedStudents.map((st) => (
                  <TableRow key={st.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <AvatarMonogram name={st.name} size="sm" tone="neutral" />
                        <span className="font-medium text-foreground">{st.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono-tabular text-xs text-muted-foreground">
                      {st.matricNo}
                    </TableCell>
                    <TableCell className="text-center">{renderRate(st.ratePct)}</TableCell>
                    <TableCell className="text-right font-mono-tabular text-foreground">
                      {st.absences}
                    </TableCell>
                    <TableCell className="text-right font-mono-tabular text-muted-foreground">
                      {st.lates}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden divide-y divide-border">
            {filteredAndSortedStudents.map((st) => (
              <div key={st.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarMonogram name={st.name} size="sm" tone="neutral" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{st.name}</div>
                      <div className="font-mono-tabular text-xs text-muted-foreground">
                        {st.matricNo}
                      </div>
                    </div>
                  </div>
                  {renderRate(st.ratePct)}
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono-tabular">
                  <span>Absences: {st.absences}</span>
                  <span>Lates: {st.lates}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
