import { Router } from "express";
import {
  Activities,
  AttendanceRecords,
  Courses,
  LectureSessions,
  Lecturers,
  Students,
  getCampusAdminData,
  getCourseApiOverview,
  getCourseAttendanceWithStudents,
  getCourseEnrollmentIds,
  getCourseSessionsDesc,
  getLatestCourseAttendanceWithStudents,
  getLecturerCoursesWithCounts,
  getStaffDashboardData,
} from "@attendiq/db";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UserRole,
  oneOf,
  optionalNumber,
  optionalString,
  requireCanonicalCourseId,
  requireNormalizedCourseId,
  requireNumber,
  requirePositiveInt,
  requireString,
} from "@attendiq/shared";
import { recordAuditLog } from "@/lib/audit";
import { sendSuccess } from "@/lib/response";
import {
  requireAuth,
  requireLecturer,
  requireStudent,
} from "@/middleware/auth";

export const coursesRouter = Router();
export const meCoursesRouter = Router();
export const adminCoursesRouter = Router();

// --- Student / Public Course Routes ---

coursesRouter.get("/", requireAuth, async (_req, res) => {
  const allCourses = await Courses.get();
  return sendSuccess(res, allCourses);
});

// GET /api/v1/courses/student/summary (self-fetching widget endpoint)
coursesRouter.get("/student/summary", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const enrolledCourses = await Students.getEnrolledCourses(studentId);
  return sendSuccess(res, { enrolledCourses });
});

// GET /api/v1/courses/student-overview (pure course catalog + enrollments)
coursesRouter.get("/student-overview", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const [enrolledCourses, allCourses] = await Promise.all([
    Students.getEnrolledCourses(studentId),
    Courses.get(),
  ]);

  return sendSuccess(res, {
    enrolledCourses,
    allCourses,
  });
});

coursesRouter.get("/:courseId", requireAuth, async (req, res) => {
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const overview = await getCourseApiOverview(courseId);
  if (!overview) {
    throw new NotFoundError("Course not found");
  }

  const course = {
    ...overview.course,
    title: overview.course.courseName,
    attendanceRate: Number(overview.attendanceRate).toFixed(2) + "%" || "N/A",
    lastAttendance: overview.lastAttendance || "N/A",
    nextSession: overview.nextSession || "N/A",
    recentSessions: overview.recentSessions,
  };

  return sendSuccess(res, course);
});

coursesRouter.get("/:courseId/detail", requireAuth, async (req, res) => {
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const [course, overview, sessions, attendance] = await Promise.all([
    Courses.getByCode(courseId),
    getCourseApiOverview(courseId),
    getCourseSessionsDesc(courseId),
    getCourseAttendanceWithStudents(courseId),
  ]);

  if (!course) {
    throw new NotFoundError("Course not found");
  }

  return sendSuccess(res, {
    course,
    overview,
    sessions,
    attendance,
  });
});

coursesRouter.post("/:courseId/enroll", requireStudent, async (req, res) => {
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const course = await Courses.getByCode(courseId);
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  await Courses.enrollStudent(course.code, req.user!.studentId!);
  return sendSuccess(res, { enrolled: true, courseCode: course.code });
});

// Fixed route (was misnamed routes.ts in Next.js)
meCoursesRouter.get("/", async (req, res) => {
  const coursesList = await Courses.getByStudentId(req.user!.studentId!);
  return sendSuccess(res, coursesList);
});

// --- Admin / Lecturer Course Routes ---

// GET /api/v1/admin/courses/overview (self-fetching widget endpoint for overview & profile)
adminCoursesRouter.get("/overview", async (req, res) => {
  const user = req.user!;
  if (user.roleId === UserRole.ADMIN) {
    const raw = await getCampusAdminData();
    return sendSuccess(res, {
      scope: "admin",
      totalCourses: raw.totalCourses,
      courses: raw.courseRows.map((c) => ({
        code: c.code,
        name: c.name,
        unit: c.unit,
        semester: c.semester,
        status: c.status,
        enrolledCount: c.enrolledCount,
      })),
    });
  }

  const lecturerId = user.lecturerId ?? user.id;
  const [raw, courseStats] = await Promise.all([
    getStaffDashboardData(lecturerId),
    getLecturerCoursesWithCounts(lecturerId),
  ]);

  return sendSuccess(res, {
    scope: "staff",
    assignedCoursesCount: raw.assignedCoursesCount,
    enrolledStudentsCount: raw.enrolledStudentsCount,
    courses: raw.courseRows.map((c) => ({
      code: c.code,
      name: c.name,
      unit: c.unit,
      semester: c.semester,
      status: c.status,
      enrolledCount: c.enrolledCount,
    })),
    profileCourses: courseStats.map((c) => ({
      code: c.code,
      name: c.name,
      students: Number(c.students ?? 0),
    })),
    claimableCourses: raw.claimableCourses,
  });
});

adminCoursesRouter.get("/", async (req, res) => {
  const user = req.user!;
  if (user.roleId === UserRole.ADMIN) {
    const allCourses = await Courses.get();
    return sendSuccess(res, allCourses);
  }
  const coursesList = await Courses.getByLecturerId(
    user.lecturerId ?? user.id
  );
  return sendSuccess(res, coursesList);
});

adminCoursesRouter.post("/", async (req, res) => {
  const user = req.user!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!body.name || !body.code || !body.desc) {
    throw new BadRequestError("Missing required fields");
  }

  const name = requireString(body, "name", "Missing required fields");
  const code = requireNormalizedCourseId(
    requireString(body, "code", "Missing required fields")
  );
  const desc = requireString(body, "desc", "Missing required fields");
  const unit = requireNumber(body, "unit", "Invalid or missing unit");
  const semester = requireNumber(
    body,
    "semester",
    "Invalid or missing semester"
  );
  const status = optionalString(body, "status") ?? "active";

  const existing = await Courses.getByCode(code);
  if (existing) {
    throw new ConflictError("Course already exists");
  }

  const course = await Courses.create({
    name,
    code,
    desc,
    unit,
    status,
    semester,
  });

  const actorLecturerId = user.lecturerId ?? user.id;

  await Promise.all([
    Activities.create({
      userId: user.id,
      courseCode: code,
      category: "Course Management",
      action: "Created new course",
      affectedItem: code,
      details: `Course '${name}' created by lecturer ${actorLecturerId}`,
    }),
    recordAuditLog(req, user, {
      action: "course.created",
      entityType: "course",
      entityId: code,
      metadata: { name, unit, semester, status },
    }),
  ]);

  if (user.lecturerId) {
    await Lecturers.assignCourse(user.lecturerId, course.code);
  }

  return sendSuccess(
    res,
    {
      course: {
        name,
        code,
        description: desc,
        credits: unit,
        status,
        semester,
      },
    },
    { status: 201 }
  );
});

adminCoursesRouter.post("/assign", requireLecturer, async (req, res) => {
  const user = req.user!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const courseId = requireCanonicalCourseId(
    requireString(body, "courseId", "Missing courseId or lecturerId")
  );
  const lecturerId = user.lecturerId!;

  const isAssigned = await Lecturers.isAssignedCourse(lecturerId, courseId);
  if (isAssigned) {
    throw new ConflictError("Course already assigned to this lecturer");
  }

  await Lecturers.assignCourse(lecturerId, courseId);
  await Promise.all([
    Activities.create({
      userId: user.id,
      courseCode: courseId,
      category: "Course Management",
      action: "Assigned Course",
      affectedItem: `Course ID: ${courseId}`,
      details: `Assigned course ${courseId} to lecturer ${lecturerId}`,
    }),
    recordAuditLog(req, user, {
      action: "course.assigned",
      entityType: "course",
      entityId: courseId,
      metadata: { lecturerId },
    }),
  ]);

  return sendSuccess(res, { courseId, lecturerId });
});

adminCoursesRouter.get("/:courseId", async (req, res) => {
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const course = await Courses.getById(courseId);
  if (!course) {
    throw new NotFoundError("Course not found");
  }
  return sendSuccess(res, course);
});

adminCoursesRouter.get(
  "/:courseId/detail",
  async (req, res) => {
    const courseId = requireCanonicalCourseId(req.params.courseId);
    const [course, overview, sessions, attendance, enrollments] =
      await Promise.all([
        Courses.getByCode(courseId),
        getCourseApiOverview(courseId),
        getCourseSessionsDesc(courseId),
        getCourseAttendanceWithStudents(courseId),
        getCourseEnrollmentIds(courseId),
      ]);

    if (!course) {
      throw new NotFoundError("Course not found");
    }

    return sendSuccess(res, {
      course,
      overview,
      sessions,
      attendance,
      enrolledCount: enrollments.length,
    });
  }
);

adminCoursesRouter.get(
  "/:courseId/attendance",
  async (req, res) => {
    const courseId = requireCanonicalCourseId(req.params.courseId);
    const attendance = await getLatestCourseAttendanceWithStudents(courseId);

    if (attendance.length === 0) {
      return sendSuccess(res, []);
    }

    const uniqueAttendance = Object.values(
      attendance.reduce(
        (acc, record) => {
          acc[record.recordId] = record;
          return acc;
        },
        {} as Record<number, (typeof attendance)[0]>
      )
    );

    const groupedBySession = uniqueAttendance.reduce(
      (acc, record) => {
        const { sessionId, sessionCreatedAt, recordId, ...rest } = record;
        if (sessionId !== null) {
          if (!acc[sessionId]) {
            acc[sessionId] = {
              id: sessionId,
              recordId,
              date: sessionCreatedAt,
              session: `Session ${sessionId}`,
              records: [],
            };
          }
          acc[sessionId].records.push({
            studentId: rest.studentId,
            studentName: rest.username || rest.matricNo,
            matricNo: rest.matricNo,
            attendanceRecord: rest.record,
            time: rest.recordedAt,
          });
        }
        return acc;
      },
      {} as Record<
        number,
        {
          id: number;
          recordId: number;
          date: Date | null;
          session: string;
          records: Array<{
            studentId: number | null;
            studentName: string;
            matricNo: string;
            attendanceRecord: number | null;
            time: Date | null;
          }>;
        }
      >
    );

    return sendSuccess(res, Object.values(groupedBySession));
  }
);

adminCoursesRouter.post(
  "/:courseId/attendance",
  async (req, res) => {
    const user = req.user!;
    const courseId = requireCanonicalCourseId(req.params.courseId);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = requireNumber(body, "studentId");
    const sessionId = requireNumber(body, "sessionId");
    const attendanceRecord = requireNumber(body, "attendanceRecord");

    const newRecord = await LectureSessions.markRecord(
      sessionId,
      studentId,
      attendanceRecord
    );
    const createdRecordId = Array.isArray(newRecord)
      ? newRecord[0]?.recordId
      : newRecord?.recordId;

    await Promise.all([
      Activities.create({
        userId: user.id,
        courseCode: courseId,
        category: "User Management",
        action: "Attendance recorded",
        affectedItem: courseId,
        details: `Attendance for student ${studentId} in course ${courseId}`,
      }),
      recordAuditLog(req, user, {
        action: "attendance.recorded",
        entityType: "attendance",
        entityId: createdRecordId ?? `${sessionId}:${studentId}`,
        metadata: {
          courseCode: courseId,
          sessionId,
          studentId,
          record: attendanceRecord,
        },
      }),
    ]);

    return sendSuccess(res, newRecord, { status: 201 });
  }
);

adminCoursesRouter.patch(
  "/:courseId/attendance",
  async (req, res) => {
    const user = req.user!;
    requireCanonicalCourseId(req.params.courseId);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const recordId = requirePositiveInt(body.recordId, "recordId");
    const attendanceRecord = requireNumber(body, "attendanceRecord");

    const record = await AttendanceRecords.getById(recordId);
    if (!record) {
      throw new NotFoundError("Record not found");
    }

    await AttendanceRecords.update(recordId, {
      record: attendanceRecord,
    });

    await recordAuditLog(req, user, {
      action: "attendance.updated",
      entityType: "attendance",
      entityId: recordId,
      metadata: {
        sessionId: record.sessionId,
        studentId: record.studentId,
        previousRecord: record.record,
        newRecord: attendanceRecord,
      },
    });

    return sendSuccess(res, { message: "Edit Successful" });
  }
);

adminCoursesRouter.patch("/:courseId", async (req, res) => {
  const user = req.user!;
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const existing = await Courses.getById(courseId);
  if (!existing) {
    throw new NotFoundError("Course not found");
  }

  const isAdmin = user.roleId === UserRole.ADMIN;
  if (!isAdmin) {
    const isAssigned = await Lecturers.isAssignedCourse(
      user.lecturerId ?? user.id,
      courseId
    );
    if (!isAssigned) {
      throw new ForbiddenError("You are not assigned to manage this course");
    }
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const updates: Partial<typeof existing> = {};

  const name = optionalString(body, "name");
  if (name !== undefined) {
    const trimmed = name.trim();
    if (!trimmed) throw new BadRequestError("Course name cannot be empty");
    updates.name = trimmed;
  }

  const desc = optionalString(body, "desc");
  if (desc !== undefined) {
    updates.desc = desc.trim();
  }

  const status = optionalString(body, "status");
  if (status !== undefined) {
    updates.status = oneOf(
      status,
      ["active", "archived"] as const,
      "Status must be 'active' or 'archived'"
    );
  }

  const unit = optionalNumber(body, "unit");
  if (unit !== undefined) {
    if (!Number.isInteger(unit) || unit <= 0) {
      throw new BadRequestError("Course unit must be a positive integer");
    }
    updates.unit = unit;
  }

  const semester = optionalNumber(body, "semester");
  if (semester !== undefined) {
    if (semester !== 1 && semester !== 2) {
      throw new BadRequestError("Semester must be 1 or 2");
    }
    updates.semester = semester;
  }

  if (Object.keys(updates).length === 0) {
    return sendSuccess(res, existing);
  }

  const updated = await Courses.update(courseId, updates);

  await Promise.all([
    Activities.create({
      userId: user.id,
      courseCode: courseId,
      category: "Course Management",
      action: "Updated course settings",
      affectedItem: courseId,
      details: `Course '${updated.name}' (${courseId}) updated by ${user.name}`,
    }),
    recordAuditLog(req, user, {
      action: "course.updated",
      entityType: "course",
      entityId: courseId,
      metadata: {
        updatedFields: Object.keys(updates),
      },
    }),
  ]);

  return sendSuccess(res, updated);
});

adminCoursesRouter.delete("/:courseId", async (req, res) => {
  const user = req.user!;
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const existing = await Courses.getById(courseId);
  if (!existing) {
    throw new NotFoundError("Course not found");
  }

  const isAdmin = user.roleId === UserRole.ADMIN;
  if (!isAdmin) {
    const isAssigned = await Lecturers.isAssignedCourse(
      user.lecturerId ?? user.id,
      courseId
    );
    if (!isAssigned) {
      throw new ForbiddenError("You are not assigned to delete this course");
    }
  }

  const deleted = await Courses.deleteWithRelations(courseId);

  await Promise.all([
    Activities.create({
      userId: user.id,
      courseCode: courseId,
      category: "Course Management",
      action: "Deleted course",
      affectedItem: courseId,
      details: `Course '${existing.name}' (${courseId}) deleted by ${user.name}`,
    }),
    recordAuditLog(req, user, {
      action: "course.deleted",
      entityType: "course",
      entityId: courseId,
      metadata: {
        name: existing.name,
      },
    }),
  ]);

  return sendSuccess(res, { deleted: true, code: deleted?.code ?? courseId });
});

adminCoursesRouter.get("/:courseId/students/:studentId", async (req, res) => {
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const studentId = requirePositiveInt(req.params.studentId, "studentId");

  const [course, studentRow, sessions, records] = await Promise.all([
    Courses.getById(courseId),
    Students.getByStudentId(studentId),
    getCourseSessionsDesc(courseId),
    Students.getAttendanceRecordsByCourse(studentId, courseId),
  ]);

  if (!course) {
    throw new NotFoundError("Course not found");
  }
  if (!studentRow) {
    throw new NotFoundError("Student not found");
  }

  const recordBySession = new Map<
    number,
    { record: number; recordedAt: Date | null }
  >();
  for (const r of records) {
    recordBySession.set(r.sessionId, {
      record: r.record,
      recordedAt: r.recordedAt,
    });
  }

  const sessionHistory = sessions.map((s) => {
    const rec = recordBySession.get(s.id);
    const attended = rec ? rec.record === 1 : false;
    return {
      sessionId: s.id,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      duration: s.duration,
      status: s.status,
      attended,
      recordedAt: rec?.recordedAt ?? null,
    };
  });

  const totalSessions = sessionHistory.length;
  const attendedCount = sessionHistory.filter((s) => s.attended).length;
  const attendanceRate =
    totalSessions > 0 ? attendedCount / totalSessions : 0;

  return sendSuccess(res, {
    student: {
      studentId: studentRow.students.id,
      username: studentRow.users.username,
      matricNo: studentRow.students.matricNo,
      attendedCount,
      totalSessions,
      attendanceRate,
    },
    course: {
      code: course.code,
      name: course.name,
      desc: course.desc,
      unit: course.unit,
      semester: course.semester,
      status: course.status,
    },
    sessions: sessionHistory,
  });
});
