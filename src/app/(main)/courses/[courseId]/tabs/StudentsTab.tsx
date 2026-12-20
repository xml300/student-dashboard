import React from "react";
import { Users } from "lucide-react";
import { AvatarMonogram, EmptyState } from "@/components/CivicPrimitives";

export interface EnrolledStudentItem {
  id: number;
  name: string;
  matricNo: string;
}

interface StudentsTabProps {
  students: EnrolledStudentItem[];
}

const StudentsTab: React.FC<StudentsTabProps> = ({ students }) => {
  if (students.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" />}
        title="No enrolled classmates"
        description="Class roster entries will appear here once students enroll."
      />
    );
  }

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-medium text-foreground">
          Enrolled Students
        </h3>
        <span className="font-mono-tabular text-xs text-muted-foreground">
          {students.length} {students.length === 1 ? "student" : "students"}
        </span>
      </div>

      <ul className="divide-y divide-border">
        {students.map((student) => (
          <li
            key={student.id}
            className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AvatarMonogram name={student.name} size="sm" tone="neutral" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {student.name}
                </p>
                <p className="font-mono-tabular text-xs text-muted-foreground truncate">
                  {student.matricNo}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default StudentsTab;
