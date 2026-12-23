import type { ErrorCode } from "../errors";
import type {
  CheckInMethod,
  CourseAttendancePolicy,
  ExcusedPolicy,
  ExcuseStatus,
  SessionType,
} from "./attendance";

export type { ErrorCode };

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorPayload {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
  requestId?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorPayload;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export type TrendRange = "weekly" | "monthly" | "semester";

export interface ClaimableCourseItem {
  code: string;
  name: string;
  unit: number;
  semester: number;
  status: string;
  enrolledCount: number;
  sessionsCount: number;
  attendanceRate: number | null;
}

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

export interface CourseRouteParams {
  courseId: string;
}

export interface DeviceRouteParams {
  deviceId: string;
}

export interface SessionRouteParams {
  sessionId: string;
}

export type HealthGetResponse = string;

export type AdminActivitiesGetResponse = ActivityItem[];

export interface AuditLogItem {
  id: number;
  actorId: number | null;
  actorUsername: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export type AdminAuditLogsGetResponse = AuditLogItem[];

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

export type AdminCourseByIdGetResponse = CourseItem;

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
  remarks?: string;
}

export interface AdminCourseAttendancePostResponse {
  recordId: number;
}

export interface AdminCourseAttendancePatchRequest {
  recordId: number;
  attendanceRecord: number;
  remarks?: string;
}

export interface AdminCourseAttendancePatchResponse {
  message: string;
}

export interface AdminCourseAssignPostRequest {
  courseId: string;
}

export interface AdminCourseAssignPostResponse {
  courseId: string;
  lecturerId: number;
}

export interface AdminDashboardGetResponse {
  numStudents: number;
  attendanceRecords: string | null;
  numDevices: number;
  activities: ActivityItem[];
}

export type AttendanceTrendRange = "weekly" | "monthly" | "semester";

export interface AdminDashboardAttendanceTrendQuery {
  range?: AttendanceTrendRange;
}

export interface AttendanceTrendPoint {
  date: string;
  rate: number;
}

export type AdminDashboardAttendanceTrendGetResponse = AttendanceTrendPoint[];

export interface AdminDeviceListItem {
  uuid: string;
  name: string | null;
  type: DeviceType | null;
  status: string;
  owner: string | null;
  ownerRole: string | null;
  authorizedAt: string | null;
  updatedAt: string | null;
}

export type AdminDevicesGetResponse = AdminDeviceListItem[];

export interface AdminDevicePostRequest {
  name: string;
  type?: DeviceType | null;
  status: string;
}

export interface AdminDevicePostResponse {
  uuid: string;
  name: string | null;
  type: DeviceType | null;
  status: string;
  owner: string | null;
  ownerRole: string | null;
  authorizedAt: string | null;
  updatedAt: string | null;
}

export interface AdminDeviceActivityItem {
  event: string;
  timestamp: string | null;
  status: string;
  details?: string;
  category?: string;
}

export interface AdminDeviceByIdGetResponse {
  uuid: string;
  name: string;
  type: string;
  status: string;
  owner: string;
  ownerRole: string;
  authorizedAt: string | null;
  updatedAt: string | null;
  lastSync: string | null;
  lastUsed: string | null;
  assignedCourses: string[];
  recentActivity: AdminDeviceActivityItem[];
}

export type AdminDeviceActionType = "ping" | "restart" | "edit" | "delete" | "rename" | "start" | "stop";

export interface AdminDeviceActionPostRequest {
  action: AdminDeviceActionType;
  name?: string;
  data?: {
    name?: string;
    type?: DeviceType;
    status?: string;
  };
}

export interface AdminDeviceActionPostResponse {
  message: string;
  device?: {
    uuid: string;
    name: string | null;
    type: DeviceType | null;
    status: string;
    authorizedAt: string | null;
    updatedAt: string | null;
  };
}

export interface AdminDeviceMessagesGetResponse {
  messages: string[];
}

export interface AdminDeviceMessagesPostRequest {
  message: string;
}

export interface AdminDeviceMessagesPostResponse {
  queued: true;
}

export interface AdminDeviceResponsesGetResponse {
  responses: string[][];
}

export interface AdminDeviceResponsesPostRequest {
  response: string[][];
}

export interface AdminDeviceResponsesPostResponse {
  recorded: true;
}

export interface AdminLectureSessionPostRequest {
  courseId: string;
  duration?: number;
  checkInMethod?: CheckInMethod;
  lateAfterMinutes?: number | null;
  qrRotationSeconds?: number;
  title?: string | null;
  location?: string | null;
  sessionType?: SessionType;
}

export interface AdminLectureSessionPostResponse {
  sessionId: number;
  sessionStartedAt: string;
  courseCode: string | null;
  status: string;
  duration: number;
  expiresAt: string;
  checkInMethod: CheckInMethod;
  lateAfterMinutes: number | null;
  qrRotationSeconds: number;
  title: string | null;
  location: string | null;
  sessionType: SessionType;
}

export interface AdminLectureSessionClosePostResponse {
  sessionId: number;
  status: string;
  endedAt: string | null;
  alreadyClosed: boolean;
}

export interface AdminLectureSessionQrGetResponse {
  sessionId: number;
  qrPayload: string;
  pin: string;
  expiresAt: string;
  rotationSeconds: number;
}

export interface AdminLectureSessionExtendPostResponse {
  sessionId: number;
  duration: number;
  status: string;
  endedAt: string | null;
  expiresAt: string;
}

export interface AdminCourseAttendanceSettingsPutRequest {
  lateWeight?: number;
  excusedPolicy?: ExcusedPolicy;
  defaultCheckInMethod?: CheckInMethod;
  defaultDuration?: number;
  defaultLateAfterMinutes?: number | null;
}

export type AdminCourseAttendanceSettingsResponse = CourseAttendancePolicy;

export interface AttendanceExcuseItem {
  id: number;
  studentId: number;
  studentName?: string;
  matricNo?: string;
  sessionId: number;
  courseCode: string | null;
  courseName: string | null;
  sessionStartedAt: string;
  reason: string;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSize: number | null;
  hasAttachment: boolean;
  status: ExcuseStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface CourseScheduleItem {
  id: number;
  courseCode: string;
  dayOfWeek: number;
  startTime: string;
  duration: number;
  lateAfterMinutes: number | null;
  checkInMethod: CheckInMethod;
  location: string | null;
  sessionType: SessionType;
  title: string | null;
  autoOpen: boolean;
  active: boolean;
}

export interface AdminProfileCourseItem {
  code: string;
  name: string;
  students: number;
  sessions: number;
  attendanceRate: number;
}

export interface AdminProfileDeviceItem {
  uuid: string;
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

export interface AdminStudentListItem {
  studentId: number;
  username: string | null;
  matricNo: string;
}

export type AdminStudentsGetResponse = AdminStudentListItem[];

export interface AttendanceMarkPostRequest {
  uuid?: string;
  sessionId: number;
  beaconToken?: string;
  beaconUuid?: string;
  qrToken?: string;
  pin?: string;
}

export interface AttendanceMarkPostResponse {
  marked: true;
  status: number;
  checkInMethod: CheckInMethod;
}

export interface AttendanceRoomsPostRequest {
  sessionId: number;
}

export type AttendanceRoomsPostResponse = string[];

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
    checkInMethod: CheckInMethod;
    lateAfterMinutes: number | null;
    duration: number;
    expiresAt: string;
    title: string | null;
    location: string | null;
    sessionType: SessionType;
  };
}

export type CoursesGetResponse = CourseItem[];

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

export interface CourseEnrollPostResponse {
  enrolled: true;
  courseCode: string;
}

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

export interface DeviceValidatePostFormData {
  image: File;
}

export interface DeviceValidatePostResponse {
  valid: boolean;
  uuid: string | null;
}

export type MeCoursesGetResponse = CourseItem[];

export interface StudentWithUserItem {
  students: StudentRow;
  users: UserRow;
}

export type StudentsGetResponse = StudentWithUserItem[];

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
  "/api/v1/admin/audit-logs": {
    GET: {
      response: AdminAuditLogsGetResponse;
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
