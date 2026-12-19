import LecturerReportContainer from "@/components/admin/reports/lecturer/LecturerReportContainer";

export default async function LecturerReportsPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Attendance Reports
        </h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Filter, visualize, and export class attendance records across your assigned courses.
        </p>
      </div>

      <LecturerReportContainer searchParam={(await searchParams) || {}} />
    </div>
  );
}
