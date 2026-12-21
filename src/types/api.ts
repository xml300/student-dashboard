import type { ErrorCode } from "@/lib/api/errors";
import type {
  ApiErrorPayload,
  ApiErrorResponse,
  ApiResponse,
  ApiSuccessResponse,
} from "@/lib/api/response";

export type {
  ApiErrorPayload,
  ApiErrorResponse,
  ApiResponse,
  ApiSuccessResponse,
  ErrorCode,
};

// ============================================================================
// Shared Domain DTOs (JSON-serialized representations)
// ============================================================================

export type DeviceType = "Laptop" | "Phone";

export interface ActivityItem {
  id: number;
  category: string;
  action: string;
  affectedItem: string | null;
  details: string;
  timestamp: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CourseItem {
  code: string;
  name: string;
  desc: string;
  unit: number;
  semester: number;
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface LectureSessionItem {
  id: number;
  courseCode: string | null;
  startedAt: string;
  endedAt: string | null;
  duration: number;
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface StudentRow {
  id: number;
  userId: number;
  matricNo: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface UserRow {
  id: number;
  username: string;
  password: string;
  roleId: number;
  createdAt: string | null;
  updatedAt: string | null;
}

// ============================================================================
// Shared Route Params
// ============================================================================

export interface CourseRouteParams {
  courseId: string;
}

export interface DeviceRouteParams {
  deviceId: string;
}

export interface SessionRouteParams {
  sessionId: string;
}

// ============================================================================
// GET /api/health
// ============================================================================

export type HealthGetResponse = string;

// ============================================================================
// GET /api/v1/admin/activities
// ============================================================================

export type AdminActivitiesGetResponse = ActivityItem[];

// ============================================================================
// GET & POST /api/v1/admin/courses
// ============================================================================

export type AdminCoursesGetResponse = CourseItem[];

export interface AdminCoursePostRequest {
  name: string;
  code: string;
  desc: string;
  unit: number;
  semester: number;
  status: string;
}

export interface AdminCoursePostResponse {
  course: {
    name: string;
    code: string;
    description: string;
    credits: number;
    status: string;
    semester: number;
  };
}

// ============================================================================
// GET /api/v1/admin/courses/[courseId]
// ============================================================================

export type AdminCourseByIdGetResponse = CourseItem;

// ============================================================================
// GET, POST & PATCH /api/v1/admin/courses/[courseId]/attendance
// ============================================================================

export interface AdminCourseAttendanceRecordItem {
  studentId: number | null;
  studentName: string;
  matricNo: string;
  attendanceRecord: number | null;
  time: string | null;
}

export interface AdminCourseAttendanceSessionGroup {
  id: number;
  recordId: number;
  date: string | null;
  session: string;
  records: AdminCourseAttendanceRecordItem[];
}

export type AdminCourseAttendanceGetResponse =
  AdminCourseAttendanceSessionGroup[];

export interface AdminCourseAttendancePostRequest {
  studentId: number;
  sessionId: number;
  attendanceRecord: number;
}

export interface AdminCourseAttendancePostResponse {
  recordId: number;
}

export interface AdminCourseAttendancePatchRequest {
  recordId: number;
  attendanceRecord: number;
}

export interface AdminCourseAttendancePatchResponse {
  message: string;
}

// ============================================================================
// POST /api/v1/admin/courses/assign
// ============================================================================

export interface AdminCourseAssignPostRequest {
  courseId: string;
}

export interface AdminCourseAssignPostResponse {
  courseId: string;
  lecturerId: number;
}

// ============================================================================
// GET /api/v1/admin/dashboard
// ============================================================================

export interface AdminDashboardGetResponse {
  numStudents: number;
  attendanceRecords: string | null;
  numDevices: number;
  activities: ActivityItem[];
}

// ============================================================================
// GET /api/v1/admin/dashboard/attendance-trend
// ============================================================================

export type AttendanceTrendRange = "weekly" | "monthly" | "semester";

export interface AdminDashboardAttendanceTrendQuery {
  range?: AttendanceTrendRange;
}

export interface AttendanceTrendPoint {
  date: string;
  rate: number;
}

export type AdminDashboardAttendanceTrendGetResponse = AttendanceTrendPoint[];

// ============================================================================
// GET & POST /api/v1/admin/devices
// ============================================================================

export interface AdminDeviceListItem {
  id: number;
  name: string | null;
  type: DeviceType | null;
  model: string;
  status: string;
  owner: string | null;
}

export type AdminDevicesGetResponse = AdminDeviceListItem[];

export interface AdminDevicePostRequest {
  uuid: string;
  type?: DeviceType | null;
  status: string;
}

export type AdminDevicePostResponse = Array<{ deviceId: number }>;

// ============================================================================
// GET /api/v1/admin/devices/[deviceId]
// ============================================================================

export interface AdminDeviceActivityItem {
  event: string;
  timestamp: string | null;
  status: string;
  details?: string;
  category?: string;
}

export interface AdminDeviceByIdGetResponse {
  id: number;
  name: string;
  type: string;
  model: string;
  status: string;
  lastSync: string | null;
  lastUsed: string | null;
  assignedCourses: string[];
  recentActivity: AdminDeviceActivityItem[];
}

// ============================================================================
// POST /api/v1/admin/devices/[deviceId]/actions
// ============================================================================

export type AdminDeviceActionType = "ping" | "restart" | "edit" | "delete";

export interface AdminDeviceActionPostRequest {
  action: AdminDeviceActionType;
}

export interface AdminDeviceActionPostResponse {
  message: string;
}

// ============================================================================
// GET & POST /api/v1/admin/devices/[deviceId]/messages
// ============================================================================

export interface AdminDeviceMessagesGetResponse {
  messages: string[];
}

export interface AdminDeviceMessagesPostRequest {
  message: string;
}

export interface AdminDeviceMessagesPostResponse {
  queued: true;
}

// ============================================================================
// GET & POST /api/v1/admin/devices/[deviceId]/responses
// ============================================================================

export interface AdminDeviceResponsesGetResponse {
  responses: string[][];
}

export interface AdminDeviceResponsesPostRequest {
  response: string[][];
}

export interface AdminDeviceResponsesPostResponse {
  recorded: true;
}

// ============================================================================
// POST /api/v1/admin/lectureSessions
// ============================================================================

export interface AdminLectureSessionPostRequest {
  courseId: string;
  duration?: number;
}

export interface AdminLectureSessionPostResponse {
  sessionId: number;
  sessionStartedAt: string;
  courseCode: string | null;
  status: string;
  duration: number;
  expiresAt: string;
}

// ============================================================================
// POST /api/v1/admin/lectureSessions/[sessionId]/close
// ============================================================================

export interface AdminLectureSessionClosePostResponse {
  sessionId: number;
  status: string;
  endedAt: string | null;
  alreadyClosed: boolean;
}

// ============================================================================
// GET & PATCH /api/v1/admin/profile
// ============================================================================

export interface AdminProfileCourseItem {
  code: string;
  name: string;
  students: number;
  sessions: number;
  attendanceRate: number;
}

export interface AdminProfileDeviceItem {
  id: number;
  name: string;
  type: DeviceType | null;
  lastUsed: string | null;
  status: string;
  location: string;
}

export interface AdminProfileRecentSessionItem {
  id: number;
  course: string | null;
  date: string;
  time: string;
  attendance: number;
  rate: number;
}

export interface AdminProfileGetResponse {
  id: number;
  name: string;
  department: string;
  email: string;
  phone: string;
  joinDate: string | null;
  profileImage: string;
  courses: AdminProfileCourseItem[];
  devices: AdminProfileDeviceItem[];
  recentSessions: AdminProfileRecentSessionItem[];
}

export interface AdminProfilePatchRequest {
  name: string;
}

export interface AdminProfilePatchResponse {
  message: string;
}

// ============================================================================
// GET /api/v1/admin/reports/[courseId]
// ============================================================================

export type AdminReportRecordStatus = "Present" | "Absent" | "Excused" | "";

export interface AdminReportRecordItem {
  date: string | null;
  studentName: string;
  studentId: number | null;
  matricNo: string;
  scheduledTime: string | null;
  checkInTime: string | null;
  status: AdminReportRecordStatus;
  notes: string;
}

export interface AdminReportSummary {
  studentsEnrolled: number;
  sessionsHeld: number;
  avgAttendance: number;
  totalAbsences: number;
  totalLate: number;
}

export interface AdminReportByCourseGetResponse {
  records: AdminReportRecordItem[];
  summary: AdminReportSummary | Record<string, never>;
}

// ============================================================================
// GET, POST, PUT & DELETE /api/v1/admin/schedule
// ============================================================================

export interface AdminScheduleEventItem {
  id: number;
  title: string | null;
  date?: string;
  startTime?: string;
  endTime?: string;
  location: string;
  type: string | null;
  courseCode: string | null;
}

export type AdminScheduleGetResponse = AdminScheduleEventItem[];

export interface AdminSchedulePostRequest {
  courseId: string;
  sessionDatetime: string;
  duration: number;
}

export type AdminSchedulePostResponse = LectureSessionItem;

export interface AdminSchedulePutRequest {
  sessionId: number;
  sessionDatetime: string;
  duration: number;
}

export type AdminSchedulePutResponse = LectureSessionItem;

export interface AdminScheduleDeleteRequest {
  sessionId: number;
}

export interface AdminScheduleDeleteResponse {
  deleted: true;
}

// ============================================================================
// GET /api/v1/admin/students
// ============================================================================

export interface AdminStudentListItem {
  studentId: number;
  username: string | null;
  matricNo: string;
}

export type AdminStudentsGetResponse = AdminStudentListItem[];

// ============================================================================
// POST /api/v1/attendance/mark
// ============================================================================

export interface AttendanceMarkPostRequest {
  uuid: string;
  sessionId: number;
}

export interface AttendanceMarkPostResponse {
  marked: true;
}

// ============================================================================
// POST /api/v1/attendance/rooms
// ============================================================================

export interface AttendanceRoomsPostRequest {
  sessionId: number;
}

export type AttendanceRoomsPostResponse = string[];

// ============================================================================
// GET /api/v1/attendance/summary
// ============================================================================

export interface AttendanceSummaryQuery {
  sessionId: string;
}

export interface AttendanceSummaryGetResponse {
  room: {
    id: number;
    name: string;
    status: "open" | "closed";
  };
  session: {
    id: number;
    name: string;
    time: string;
    status: "ongoing" | "closed";
  };
}

// ============================================================================
// GET /api/v1/courses
// ============================================================================

export type CoursesGetResponse = CourseItem[];

// ============================================================================
// GET /api/v1/courses/[courseId]
// ============================================================================

export interface CourseRecentSessionSummary {
  date: string;
  attendees: number;
  totalStudents: number;
  rate: string;
}

export interface CourseByIdGetResponse {
  courseId: string;
  courseName: string;
  courseCode: string;
  courseDesc: string;
  courseUnit: number;
  semester: number;
  students: number;
  title: string;
  attendanceRate: string;
  lastAttendance: string;
  nextSession: string;
  recentSessions: CourseRecentSessionSummary[];
}

// ============================================================================
// POST /api/v1/courses/[courseId]/enroll
// ============================================================================

export interface CourseEnrollPostResponse {
  enrolled: true;
  courseCode: string;
}

// ============================================================================
// GET /api/v1/dashboard
// ============================================================================

export interface DashboardAttendanceStat {
  label: string;
  value: number | string;
}

export interface DashboardAttendanceNotification {
  message: string;
  time: string;
}

export interface DashboardAttendanceActivity {
  detail: string;
  time: string;
}

export interface DashboardDeviceInfo {
  name: DeviceType | null;
  id: string;
  lastActive: string;
}

export interface DashboardGetResponse {
  regNo?: string;
  attendanceStats: DashboardAttendanceStat[];
  attendanceNotifications: DashboardAttendanceNotification[];
  attendanceActivity: DashboardAttendanceActivity[];
  deviceInfo: DashboardDeviceInfo | null;
}

// ============================================================================
// GET, POST & DELETE /api/v1/device/authorize
// ============================================================================

export interface DeviceAuthorizeGetResponse {
  uuid: string;
  type: DeviceType | null;
  status: string;
  authorizedAt: string | null;
}

export interface DeviceAuthorizePostResponse {
  uuid: string;
  image?: string;
  type: DeviceType | null;
  status: string;
  authorizedAt: string | null;
}

export interface DeviceAuthorizeDeleteResponse {
  deauthorized: true;
  uuid: string;
}

// ============================================================================
// POST /api/v1/device/validate
// ============================================================================

export interface DeviceValidatePostFormData {
  image: File;
}

export interface DeviceValidatePostResponse {
  valid: boolean;
  uuid: string | null;
}

// ============================================================================
// GET /api/v1/me/courses
// ============================================================================

export type MeCoursesGetResponse = CourseItem[];

// ============================================================================
// GET /api/v1/students
// ============================================================================

export interface StudentWithUserItem {
  students: StudentRow;
  users: UserRow;
}

export type StudentsGetResponse = StudentWithUserItem[];

// ============================================================================
// Unified Endpoint Map
// ============================================================================

export interface ApiEndpoints {
  "/api/health": {
    GET: {
      response: HealthGetResponse;
    };
  };
  "/api/v1/admin/activities": {
    GET: {
      response: AdminActivitiesGetResponse;
    };
  };
  "/api/v1/admin/courses": {
    GET: {
      response: AdminCoursesGetResponse;
    };
    POST: {
      body: AdminCoursePostRequest;
      response: AdminCoursePostResponse;
    };
  };
  "/api/v1/admin/courses/[courseId]": {
    GET: {
      params: CourseRouteParams;
      response: AdminCourseByIdGetResponse;
    };
  };
  "/api/v1/admin/courses/[courseId]/attendance": {
    GET: {
      params: CourseRouteParams;
      response: AdminCourseAttendanceGetResponse;
    };
    POST: {
      params: CourseRouteParams;
      body: AdminCourseAttendancePostRequest;
      response: AdminCourseAttendancePostResponse;
    };
    PATCH: {
      params: CourseRouteParams;
      body: AdminCourseAttendancePatchRequest;
      response: AdminCourseAttendancePatchResponse;
    };
  };
  "/api/v1/admin/courses/assign": {
    POST: {
      body: AdminCourseAssignPostRequest;
      response: AdminCourseAssignPostResponse;
    };
  };
  "/api/v1/admin/dashboard": {
    GET: {
      response: AdminDashboardGetResponse;
    };
  };
  "/api/v1/admin/dashboard/attendance-trend": {
    GET: {
      query: AdminDashboardAttendanceTrendQuery;
      response: AdminDashboardAttendanceTrendGetResponse;
    };
  };
  "/api/v1/admin/devices": {
    GET: {
      response: AdminDevicesGetResponse;
    };
    POST: {
      body: AdminDevicePostRequest;
      response: AdminDevicePostResponse;
    };
  };
  "/api/v1/admin/devices/[deviceId]": {
    GET: {
      params: DeviceRouteParams;
      response: AdminDeviceByIdGetResponse;
    };
  };
  "/api/v1/admin/devices/[deviceId]/actions": {
    POST: {
      params: DeviceRouteParams;
      body: AdminDeviceActionPostRequest;
      response: AdminDeviceActionPostResponse;
    };
  };
  "/api/v1/admin/devices/[deviceId]/messages": {
    GET: {
      params: DeviceRouteParams;
      response: AdminDeviceMessagesGetResponse;
    };
    POST: {
      params: DeviceRouteParams;
      body: AdminDeviceMessagesPostRequest;
      response: AdminDeviceMessagesPostResponse;
    };
  };
  "/api/v1/admin/devices/[deviceId]/responses": {
    GET: {
      params: DeviceRouteParams;
      response: AdminDeviceResponsesGetResponse;
    };
    POST: {
      params: DeviceRouteParams;
      body: AdminDeviceResponsesPostRequest;
      response: AdminDeviceResponsesPostResponse;
    };
  };
  "/api/v1/admin/lectureSessions": {
    POST: {
      body: AdminLectureSessionPostRequest;
      response: AdminLectureSessionPostResponse;
    };
  };
  "/api/v1/admin/lectureSessions/[sessionId]/close": {
    POST: {
      params: SessionRouteParams;
      response: AdminLectureSessionClosePostResponse;
    };
  };
  "/api/v1/admin/profile": {
    GET: {
      response: AdminProfileGetResponse;
    };
    PATCH: {
      body: AdminProfilePatchRequest;
      response: AdminProfilePatchResponse;
    };
  };
  "/api/v1/admin/reports/[courseId]": {
    GET: {
      params: CourseRouteParams;
      response: AdminReportByCourseGetResponse;
    };
  };
  "/api/v1/admin/schedule": {
    GET: {
      response: AdminScheduleGetResponse;
    };
    POST: {
      body: AdminSchedulePostRequest;
      response: AdminSchedulePostResponse;
    };
    PUT: {
      body: AdminSchedulePutRequest;
      response: AdminSchedulePutResponse;
    };
    DELETE: {
      body: AdminScheduleDeleteRequest;
      response: AdminScheduleDeleteResponse;
    };
  };
  "/api/v1/admin/students": {
    GET: {
      response: AdminStudentsGetResponse;
    };
  };
  "/api/v1/attendance/mark": {
    POST: {
      body: AttendanceMarkPostRequest;
      response: AttendanceMarkPostResponse;
    };
  };
  "/api/v1/attendance/rooms": {
    POST: {
      body: AttendanceRoomsPostRequest;
      response: AttendanceRoomsPostResponse;
    };
  };
  "/api/v1/attendance/summary": {
    GET: {
      query: AttendanceSummaryQuery;
      response: AttendanceSummaryGetResponse;
    };
  };
  "/api/v1/courses": {
    GET: {
      response: CoursesGetResponse;
    };
  };
  "/api/v1/courses/[courseId]": {
    GET: {
      params: CourseRouteParams;
      response: CourseByIdGetResponse;
    };
  };
  "/api/v1/courses/[courseId]/enroll": {
    POST: {
      params: CourseRouteParams;
      response: CourseEnrollPostResponse;
    };
  };
  "/api/v1/dashboard": {
    GET: {
      response: DashboardGetResponse;
    };
  };
  "/api/v1/device/authorize": {
    GET: {
      response: DeviceAuthorizeGetResponse;
    };
    POST: {
      response: DeviceAuthorizePostResponse;
    };
    DELETE: {
      response: DeviceAuthorizeDeleteResponse;
    };
  };
  "/api/v1/device/validate": {
    POST: {
      body: FormData;
      formData: DeviceValidatePostFormData;
      response: DeviceValidatePostResponse;
    };
  };
  "/api/v1/me/courses": {
    GET: {
      response: MeCoursesGetResponse;
    };
  };
  "/api/v1/students": {
    GET: {
      response: StudentsGetResponse;
    };
  };
}
