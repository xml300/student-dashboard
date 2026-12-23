import {
  timestamp,
  pgTable,
  text,
  integer,
  serial,
  varchar,
  jsonb,
  index,
  boolean,
  real,
} from "drizzle-orm/pg-core"

const timestamps = {
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull().$onUpdate(() => new Date())
};

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  roleId: integer('role_id').notNull().references(() => roles.id),
  ...timestamps
})

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 50 }).notNull(),
  description: text('description').notNull(),
  ...timestamps
});

export const permissions = pgTable('permissions', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 50 }).notNull(),
  description: text('description').notNull(),
  ...timestamps
});

export const rolePermissions = pgTable('role_permissions', {
  id: serial('id').primaryKey(),
  roleId: integer('role_id').notNull().references(() => roles.id),
  permissionId: integer('permission_id').notNull().references(() => permissions.id),
  ...timestamps
});


export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  matricNo: varchar("matric_no", { length: 50 }).notNull(),
  ...timestamps
});

export const courses = pgTable('courses', {
  code: varchar("code", { length: 20 }).primaryKey(),
  name: text('name').notNull(),
  desc: text('desc').notNull(),
  unit: integer('unit').notNull(),
  semester: integer('semester').notNull(),
  status: varchar('status').notNull(),
  ...timestamps
});

export const courseAttendanceSettings = pgTable('course_attendance_settings', {
  courseCode: varchar('course_code', { length: 20 })
    .primaryKey()
    .references(() => courses.code, { onDelete: 'cascade' }),
  lateWeight: real('late_weight').notNull().default(0.5),
  excusedPolicy: varchar('excused_policy', { length: 20 }).notNull().default('exclude'),
  defaultCheckInMethod: varchar('default_check_in_method', { length: 20 }).notNull().default('ble'),
  defaultDuration: integer('default_duration').notNull().default(30),
  defaultLateAfterMinutes: integer('default_late_after_minutes'),
  ...timestamps,
});

export const courseSchedules = pgTable(
  'course_schedules',
  {
    id: serial('id').primaryKey(),
    courseCode: varchar('course_code', { length: 20 })
      .notNull()
      .references(() => courses.code, { onDelete: 'cascade' }),
    dayOfWeek: integer('day_of_week').notNull(), // 0 = Sunday .. 6 = Saturday
    startTime: varchar('start_time', { length: 10 }).notNull(), // "HH:mm"
    duration: integer('duration').notNull().default(30),
    lateAfterMinutes: integer('late_after_minutes'),
    checkInMethod: varchar('check_in_method', { length: 20 }).notNull().default('ble'),
    location: varchar('location', { length: 120 }),
    sessionType: varchar('session_type', { length: 20 }).notNull().default('lecture'),
    title: text('title'),
    autoOpen: boolean('auto_open').notNull().default(false),
    active: boolean('active').notNull().default(true),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [index('course_schedules_course_idx').on(table.courseCode)]
);

export const lectureSessions = pgTable('lecture_sessions', {
  id: serial("id").primaryKey(),
  courseCode: varchar("course_code").references(() => courses.code),
  startedAt: timestamp('started_at').notNull(),
  endedAt: timestamp('ended_at'),
  duration: integer('duration').notNull(),
  status: text('status').notNull(),
  checkInMethod: varchar('check_in_method', { length: 20 }).notNull().default('ble'),
  qrSecret: varchar('qr_secret', { length: 128 }),
  qrRotationSeconds: integer('qr_rotation_seconds').notNull().default(30),
  lateAfterMinutes: integer('late_after_minutes'),
  title: text('title'),
  location: varchar('location', { length: 120 }),
  sessionType: varchar('session_type', { length: 20 }).notNull().default('lecture'),
  scheduleId: integer('schedule_id').references(() => courseSchedules.id, { onDelete: 'set null' }),
  ...timestamps
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').notNull().references(() => lectureSessions.id),
  studentId: integer('student_id').references(() => students.id),
  record: integer('record').notNull(),
  recordedAt: timestamp('recorded_at').defaultNow(),
  checkInMethod: varchar('check_in_method', { length: 20 }),
  remarks: text('remarks'),
  updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  ...timestamps
});

export const attendanceExcuses = pgTable(
  'attendance_excuses',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => lectureSessions.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    attachmentKey: varchar('attachment_key', { length: 255 }),
    attachmentName: varchar('attachment_name', { length: 255 }),
    attachmentMime: varchar('attachment_mime', { length: 100 }),
    attachmentSize: integer('attachment_size'),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    reviewedBy: integer('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at'),
    reviewNote: text('review_note'),
    ...timestamps,
  },
  (table) => [
    index('attendance_excuses_session_idx').on(table.sessionId),
    index('attendance_excuses_student_idx').on(table.studentId),
    index('attendance_excuses_status_idx').on(table.status),
  ]
);

export const courseAssignments = pgTable('course_assignments', {
  id: serial('id').primaryKey(),
  assigneeId: integer('assignee_id').notNull().references(() => users.id),
  courseCode: varchar('course_code').notNull().references(() => courses.code),
  ...timestamps
});

export const studentEnrollments = pgTable('student_enrollments', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').notNull().references(() => students.id),
  courseCode: varchar('course_code').notNull().references(() => courses.code),
  enrollmentDate: timestamp('enrollment_date').defaultNow(),
  enrollmentStatus: varchar('enrollment_status', { length: 30, enum: ["Ongoing", "Completed"] }),
  ...timestamps
});

export const authorizedDevices = pgTable('authorized_devices', {
  uuid: varchar('uuid', { length: 100 }).primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  name: varchar('name', { length: 100 }),
  type: varchar('type', { length: 50, enum: ["Laptop", "Phone"] }),
  status: varchar('status', { length: 30 }).notNull(),
  secretKey: varchar('secret_key', { length: 128 }),
  authorizedAt: timestamp('authorized_at').defaultNow(),
  ...timestamps
});

export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  courseCode: varchar('course_code', { length: 20 }),
  category: varchar('category', { length: 50 }).notNull(),
  action: text('action').notNull(),
  affectedItem: varchar('affected_item', { length: 100 }),
  details: text('details').notNull(),
  timestamp: timestamp('timestamp').defaultNow(),
  ...timestamps
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id').references(() => users.id),
    actorRole: varchar('actor_role', { length: 30 }),
    action: varchar('action', { length: 100 }).notNull(),
    entityType: varchar('entity_type', { length: 50 }).notNull(),
    entityId: varchar('entity_id', { length: 100 }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    ipAddress: varchar('ip_address', { length: 64 }),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('audit_logs_created_at_idx').on(table.createdAt),
    index('audit_logs_actor_id_idx').on(table.actorId),
    index('audit_logs_entity_idx').on(table.entityType, table.entityId),
  ]
);

export const attendanceRooms = pgTable('attendance_rooms', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').notNull().references(() => lectureSessions.id),
  deviceUUID: varchar('device_uuid', { length: 100 }).notNull(),
  ...timestamps
});

export const featureFlags = pgTable('feature_flags', {
  id: serial('id').primaryKey(),
  moduleKey: varchar('module_key', { length: 50 }).notNull().unique(),
  enabled: boolean('enabled').notNull().default(true),
  updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  ...timestamps
});


export type User = typeof users.$inferSelect;
export type Student = typeof students.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type LectureSession = typeof lectureSessions.$inferSelect;
export type AuthorizedDevice = typeof authorizedDevices.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type StudentEnrollment = typeof studentEnrollments.$inferSelect;
export type AttendanceRoom = typeof attendanceRooms.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type FeatureFlag = typeof featureFlags.$inferSelect;
export type CourseAttendanceSetting = typeof courseAttendanceSettings.$inferSelect;
export type CourseSchedule = typeof courseSchedules.$inferSelect;
export type AttendanceExcuse = typeof attendanceExcuses.$inferSelect;

export type NewUser = typeof users.$inferInsert;
export type NewStudent = typeof students.$inferInsert;
export type NewCourse = typeof courses.$inferInsert;
export type NewLectureSession = typeof lectureSessions.$inferInsert;
export type NewAuthorizedDevice = typeof authorizedDevices.$inferInsert;
export type NewActivity = typeof activities.$inferInsert;
export type NewAttendanceRecord = typeof attendanceRecords.$inferInsert;
export type NewStudentEnrollment = typeof studentEnrollments.$inferInsert;
export type NewAttendanceRoom = typeof attendanceRooms.$inferInsert;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type NewFeatureFlag = typeof featureFlags.$inferInsert;
export type NewCourseAttendanceSetting = typeof courseAttendanceSettings.$inferInsert;
export type NewCourseSchedule = typeof courseSchedules.$inferInsert;
export type NewAttendanceExcuse = typeof attendanceExcuses.$inferInsert;