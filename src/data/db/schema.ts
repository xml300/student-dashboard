import {
  timestamp,
  pgTable,
  text,
  integer,
  serial,
  varchar
} from "drizzle-orm/pg-core"

const timestamps = {
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date())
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

// export const lecturers = pgTable('lecturers', {
//   id: serial("id").primaryKey(),
//   userId: integer("user_id").notNull().references(() => users.id),
//   ...timestamps
// });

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

export const lectureSessions = pgTable('lecture_sessions', {
  id: serial("id").primaryKey(),
  courseCode: varchar("course_code").references(() => courses.code),
  startedAt: timestamp('started_at'),
  endedAt: timestamp('ended_at'),
  duration: integer('duration').notNull(),
  status: text('status'),
  ...timestamps
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').references(() => lectureSessions.id),
  studentId: integer('student_id').references(() => students.id),
  record: integer('record').notNull(),
  recordedAt: timestamp('recorded_at').defaultNow(),
  ...timestamps
});

export const courseAssignments = pgTable('course_assignments', {
  id: serial('id').primaryKey(),
  userId: integer('lecturer_id').references(() => users.id),
  courseCode: varchar('course_code').references(() => courses.code),
  ...timestamps
});

export const studentEnrollments = pgTable('student_enrollments', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').references(() => students.id),
  courseCode: varchar('course_code').references(() => courses.code),
  enrollmentDate: timestamp('enrollment_date').defaultNow(),
  enrollmentStatus: varchar('enrollment_status', { length: 30, enum: ["Ongoing", "Completed"] }),
  ...timestamps
});

export const authorizedDevices = pgTable('authorized_devices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  uuid: varchar('uuid', { length: 100 }).unique().notNull(),
  type: varchar('type', { length: 50, enum: ["Laptop", "Phone"] }),
  status: varchar('status', { length: 30 }).notNull(),
  authorizedAt: timestamp('authorized_at').defaultNow(),
  ...timestamps
});

export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  category: varchar('category', { length: 50 }).notNull(),
  action: text('action').notNull(),
  affectedItem: varchar('affected_item', { length: 100 }),
  details: text('details').notNull(),
  timestamp: timestamp('timestamp').defaultNow(),
  ...timestamps
});

export const attendanceRooms = pgTable('attendance_rooms', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').references(() => lectureSessions.id),
  deviceUUID: varchar('device_uuid', { length: 100 }).notNull(),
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

export type NewUser = typeof users.$inferInsert;
export type NewStudent = typeof students.$inferInsert;
export type NewCourse = typeof courses.$inferInsert;
export type NewLectureSession = typeof lectureSessions.$inferInsert;
export type NewAuthorizedDevice = typeof authorizedDevices.$inferInsert;
export type NewActivity = typeof activities.$inferInsert;
export type NewAttendanceRecord = typeof attendanceRecords.$inferInsert;
export type NewStudentEnrollment = typeof studentEnrollments.$inferInsert;
export type NewAttendanceRoom = typeof attendanceRooms.$inferInsert;