import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Settings,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
} from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  authorizedDevices,
  courses,
  studentEnrollments,
  students,
  users,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  AvatarMonogram,
  EmptyState,
  KpiStrip,
  RoleBadge,
  SectionHeader,
  StatusBadge,
  type KpiStripItem,
} from "@/components/CivicPrimitives";
import { formatLedgerDate, formatSemester } from "../_lib/format";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const sessionUser = await getCurrentUser();

  if (!sessionUser?.id) {
    return (
      <div className="space-y-6">
        <SectionHeader
          eyebrow="Student Record"
          title="Profile"
          headingLevel="h1"
          bordered
        />
        <EmptyState
          icon={<UserIcon className="h-5 w-5" />}
          title="Unable to load profile"
          description="Please sign in again to access your student record."
        />
      </div>
    );
  }

  const [userRow] = await db
    .select({
      id: users.id,
      username: users.username,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, sessionUser.id))
    .limit(1);

  const [studentRow] = await db
    .select({
      id: students.id,
      matricNo: students.matricNo,
      createdAt: students.createdAt,
    })
    .from(students)
    .where(eq(students.userId, sessionUser.id))
    .limit(1);

  const studentId = studentRow?.id ?? sessionUser.studentId;
  const displayName = userRow?.username ?? sessionUser.name ?? "Student";
  const matricNo = studentRow?.matricNo ?? sessionUser.matricNo ?? "Not assigned";

  const enrolledCourses = studentId
    ? await db
        .select({
          code: courses.code,
          name: courses.name,
          unit: courses.unit,
          semester: courses.semester,
          status: courses.status,
          enrollmentStatus: studentEnrollments.enrollmentStatus,
          enrollmentDate: studentEnrollments.enrollmentDate,
        })
        .from(studentEnrollments)
        .innerJoin(courses, eq(studentEnrollments.courseCode, courses.code))
        .where(eq(studentEnrollments.studentId, studentId))
    : [];

  const attendanceRows = studentId
    ? await db
        .select({
          record: attendanceRecords.record,
        })
        .from(attendanceRecords)
        .where(eq(attendanceRecords.studentId, studentId))
    : [];

  const [deviceRow] = await db
    .select()
    .from(authorizedDevices)
    .where(eq(authorizedDevices.userId, sessionUser.id))
    .orderBy(desc(authorizedDevices.updatedAt))
    .limit(1);

  const totalCredits = enrolledCourses.reduce(
    (sum, c) => sum + (c.unit ?? 0),
    0
  );
  const totalMarked = attendanceRows.length;
  const presentCount = attendanceRows.filter((r) => r.record === 1).length;
  const attendanceRate =
    totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;

  const kpiItems: KpiStripItem[] = [
    {
      label: "Enrolled Courses",
      value: enrolledCourses.length,
      tone: "primary",
      icon: <BookOpen className="h-4 w-4" />,
      context: "Active term registrations",
    },
    {
      label: "Total Credit Units",
      value: totalCredits,
      tone: "default",
      icon: <GraduationCap className="h-4 w-4" />,
      context: "Registered academic load",
    },
    {
      label: "Check-Ins Verified",
      value: presentCount,
      tone: "verified",
      icon: <CheckCircle2 className="h-4 w-4" />,
      context: `Of ${totalMarked} recorded sessions`,
    },
    {
      label: "Overall Standing",
      value: `${attendanceRate}%`,
      tone:
        totalMarked === 0
          ? "default"
          : attendanceRate >= 75
            ? "present"
            : attendanceRate >= 50
              ? "late"
              : "absent",
      icon: <ClipboardCheck className="h-4 w-4" />,
      context:
        totalMarked === 0
          ? "No records logged yet"
          : attendanceRate >= 75
            ? "Good attendance standing"
            : "Needs attention",
    },
  ];

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Editorial Header */}
      <SectionHeader
        eyebrow="Student Record"
        title="Profile"
        subtitle="Identity ledger, enrollment summary, and device verification status."
        headingLevel="h1"
        bordered
        actions={
          <>
            <Link
              href="/device"
              className="btn-secondary inline-flex min-h-[44px] items-center gap-2"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>Device</span>
            </Link>
            <Link
              href="/settings"
              className="btn-primary inline-flex min-h-[44px] items-center gap-2"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Settings</span>
            </Link>
          </>
        }
      />

      {/* Identity Card using AvatarMonogram (replaces broken /api/placeholder) */}
      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <AvatarMonogram
            name={displayName}
            size="xl"
            tone="primary"
          />
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-2xl font-medium tracking-tight text-foreground truncate">
                {displayName}
              </h2>
              <RoleBadge role="student" size="sm" />
            </div>
            <p className="font-mono-tabular text-sm text-muted-foreground break-all">
              {matricNo}
            </p>
            <p className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Enrolled since{" "}
                {formatLedgerDate(studentRow?.createdAt ?? userRow?.createdAt)}
              </span>
            </p>
          </div>
        </div>

        <div className="shrink-0">
          <StatusBadge
            status={deviceRow ? deviceRow.status : "pending"}
            label={deviceRow ? "Device Verified" : "Device Unpaired"}
          />
        </div>
      </section>

      {/* KPI Strip */}
      <KpiStrip items={kpiItems} columns={4} />

      {/* Two-column editorial ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Account Details */}
        <section className="ledger-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-display text-lg font-medium text-foreground">
              Account Record
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Official registry details
            </p>
          </div>

          <dl className="divide-y divide-border text-sm">
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Username</dt>
              <dd className="font-mono-tabular font-medium text-foreground truncate">
                {displayName}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Matric No.</dt>
              <dd className="font-mono-tabular font-medium text-foreground break-all text-right">
                {matricNo}
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Portal Role</dt>
              <dd>
                <RoleBadge role="student" size="sm" />
              </dd>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Member Since</dt>
              <dd className="font-mono-tabular text-foreground">
                {formatLedgerDate(userRow?.createdAt)}
              </dd>
            </div>
            <div className="px-5 py-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Device Binding</dt>
                <dd>
                  <StatusBadge
                    status={deviceRow ? deviceRow.status : "pending"}
                    label={deviceRow ? deviceRow.type || "Paired" : "Not paired"}
                    size="sm"
                  />
                </dd>
              </div>
              {deviceRow && (
                <p className="font-mono-tabular text-[11px] text-muted-foreground break-all">
                  {deviceRow.uuid}
                </p>
              )}
            </div>
          </dl>

          <div className="px-5 py-3.5 border-t border-border bg-surface-muted/40 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck
              className="h-4 w-4 text-status-verified shrink-0"
              aria-hidden="true"
            />
            <span>Identity records are managed by the university registrar.</span>
          </div>
        </section>

        {/* Enrolled Courses Ledger */}
        <section className="ledger-surface overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
            <div>
              <h2 className="font-display text-lg font-medium text-foreground">
                Course Registrations
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Modules tied to your student matriculation record
              </p>
            </div>
            <Link
              href="/courses"
              className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-primary hover:underline underline-offset-4 shrink-0"
            >
              <span>Manage</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {enrolledCourses.length > 0 ? (
            <ul className="divide-y divide-border">
              {enrolledCourses.map((course) => (
                <li
                  key={course.code}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/50 ledger-motion"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-tabular text-xs font-medium px-1.5 py-0.5 rounded-[4px] border border-primary/20 bg-primary-soft text-primary">
                        {course.code}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatSemester(course.semester)} · {course.unit}{" "}
                        {course.unit === 1 ? "Unit" : "Units"}
                      </span>
                    </div>
                    <p className="font-display text-base font-medium text-foreground truncate">
                      {course.name}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-muted-foreground">
                      Registered {formatLedgerDate(course.enrollmentDate)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge
                      status={course.enrollmentStatus || course.status}
                      size="sm"
                    />
                    <Link
                      href={`/courses/${course.code}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted ledger-motion"
                      aria-label={`View ${course.code}`}
                    >
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5">
              <EmptyState
                compact
                icon={<BookOpen className="h-4 w-4" />}
                title="No registered courses"
                description="Visit the courses page to enroll in modules for the current term."
                action={
                  <Link
                    href="/courses"
                    className="btn-primary inline-flex min-h-[44px] items-center gap-2"
                  >
                    <span>Go to Courses</span>
                  </Link>
                }
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
