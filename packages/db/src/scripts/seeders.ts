import { inArray } from 'drizzle-orm';
import { faker } from '@faker-js/faker';
import * as bcrypt from 'bcrypt';
import { logger, normalizeCourseId } from '@attendiq/shared';
import { db, pool } from '../db';
import {
    User,
    users,
    roles,
    permissions,
    rolePermissions,
    students,
    courses,
    courseAssignments,
    lectureSessions,
    attendanceRecords,
    studentEnrollments,
    authorizedDevices,
    attendanceRooms,
    activities,
} from '../db/schema';

const SESSIONS_PER_COURSE = 5;

const main = async () => {
    // Deterministic seed so re-runs produce identical data and never drift
    faker.seed(20250101);

    logger.info('Idempotent seeding started...');

    // 1. Roles
    const roleData = [
        { name: 'Student', description: 'Student account with access to enrolled courses and attendance records' },
        { name: 'Lecturer', description: 'Lecturer account with access to assigned courses, sessions, and attendance management' },
        { name: 'Admin', description: 'Administrator account with full system access' },
    ];
    const existingRoles = await db.select().from(roles);
    const existingRoleNames = new Set(existingRoles.map((r) => r.name));
    const missingRoles = roleData.filter((r) => !existingRoleNames.has(r.name));
    const insertedRoles = missingRoles.length > 0
        ? await db.insert(roles).values(missingRoles).returning()
        : [];
    const roleByName = Object.fromEntries([...existingRoles, ...insertedRoles].map((r) => [r.name, r]));
    const studentRole = roleByName['Student'];
    const lecturerRole = roleByName['Lecturer'];
    const adminRole = roleByName['Admin'];
    logger.info(`Roles ready (${insertedRoles.length} inserted, ${existingRoles.length} existing).`);

    // 2. Permissions
    const permissionData = [
        { name: 'view_courses', description: 'View courses and course details' },
        { name: 'manage_courses', description: 'Create, update, and assign courses' },
        { name: 'view_attendance', description: 'View attendance records and reports' },
        { name: 'manage_attendance', description: 'Create lecture sessions and record attendance' },
        { name: 'manage_devices', description: 'Authorize and manage user devices' },
        { name: 'view_activities', description: 'View system and lecturer activity logs' },
        { name: 'manage_users', description: 'Create, update, and manage users and roles' },
    ];
    const existingPermissions = await db.select().from(permissions);
    const existingPermissionNames = new Set(existingPermissions.map((p) => p.name));
    const missingPermissions = permissionData.filter((p) => !existingPermissionNames.has(p.name));
    const insertedPermissions = missingPermissions.length > 0
        ? await db.insert(permissions).values(missingPermissions).returning()
        : [];
    const permissionByName = Object.fromEntries(
        [...existingPermissions, ...insertedPermissions].map((p) => [p.name, p])
    );
    logger.info(`Permissions ready (${insertedPermissions.length} inserted, ${existingPermissions.length} existing).`);

    // 3. Role Permissions
    const rolePermissionMap: Record<string, string[]> = {
        Student: ['view_courses', 'view_attendance'],
        Lecturer: [
            'view_courses',
            'manage_courses',
            'view_attendance',
            'manage_attendance',
            'manage_devices',
            'view_activities',
        ],
        Admin: permissionData.map((p) => p.name),
    };

    const existingRolePerms = await db.select().from(rolePermissions);
    const existingRolePermKeys = new Set(
        existingRolePerms.map((rp) => `${rp.roleId}:${rp.permissionId}`)
    );

    const missingRolePermissions: { roleId: number; permissionId: number }[] = [];
    for (const [roleName, permNames] of Object.entries(rolePermissionMap)) {
        const role = roleByName[roleName];
        for (const permName of permNames) {
            const permission = permissionByName[permName];
            const key = `${role.id}:${permission.id}`;
            if (!existingRolePermKeys.has(key)) {
                missingRolePermissions.push({
                    roleId: role.id,
                    permissionId: permission.id,
                });
            }
        }
    }
    if (missingRolePermissions.length > 0) {
        await db.insert(rolePermissions).values(missingRolePermissions);
    }
    logger.info(`Role permissions ready (${missingRolePermissions.length} inserted).`);

    // 4. Users (Admin, Lecturers, and Students) with deterministic usernames
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash('password123', saltRounds);

    const lecturerUsernames = Array.from({ length: 5 }, (_, i) => `lecturer${i + 1}`);
    const studentUsernames = Array.from({ length: 20 }, (_, i) => `student${i + 1}`);
    const allSeededUsernames = ['admin', ...lecturerUsernames, ...studentUsernames];

    const usersToInsert = [
        { username: 'admin', password: hashedPassword, roleId: adminRole.id },
        ...lecturerUsernames.map((username) => ({
            username,
            password: hashedPassword,
            roleId: lecturerRole.id,
        })),
        ...studentUsernames.map((username) => ({
            username,
            password: hashedPassword,
            roleId: studentRole.id,
        })),
    ];

    const insertedUsers = await db
        .insert(users)
        .values(usersToInsert)
        .onConflictDoNothing({ target: users.username })
        .returning();

    const seededUsers = await db
        .select()
        .from(users)
        .where(inArray(users.username, allSeededUsernames));
    const userByUsername = new Map<string, User>(seededUsers.map((u) => [u.username, u]));

    const adminUser = userByUsername.get('admin')!;
    const lecturerUsers = lecturerUsernames.map((u) => userByUsername.get(u)!);
    const studentUsers = studentUsernames.map((u) => userByUsername.get(u)!);

    const studentUserIds = studentUsers.map((u) => u.id);
    const existingStudents = await db
        .select()
        .from(students)
        .where(inArray(students.userId, studentUserIds));
    const existingStudentUserIds = new Set(existingStudents.map((s) => s.userId));

    const missingStudents = studentUsers
        .map((user, i) => ({
            userId: user.id,
            matricNo: `RUN/CMP/${19 + (i % 5)}/${10766 + i}`,
        }))
        .filter((s) => !existingStudentUserIds.has(s.userId));

    if (missingStudents.length > 0) {
        await db.insert(students).values(missingStudents);
    }

    const studentList = await db
        .select()
        .from(students)
        .where(inArray(students.userId, studentUserIds));
    logger.info(
        `Users ready (${insertedUsers.length} users inserted, ${missingStudents.length} student profiles inserted).`
    );

    // 5. Courses
    const courseData = [
        { name: 'Introduction to Computer Science', code: 'csc-101', unit: 3, semester: 1 },
        { name: 'Data Structures and Algorithms', code: 'csc-201', unit: 4, semester: 2 },
        { name: 'Database Management Systems', code: 'csc-305', unit: 3, semester: 1 },
        { name: 'Operating Systems', code: 'csc-302', unit: 3, semester: 2 },
        { name: 'Software Engineering', code: 'csc-401', unit: 4, semester: 1 },
    ];

    const coursesData = courseData.map((course) => ({
        name: course.name,
        code: normalizeCourseId(course.code),
        desc: faker.lorem.sentence(),
        unit: course.unit,
        semester: course.semester,
        status: 'Active',
    }));
    const seededCourseCodes = coursesData.map((c) => c.code);

    const insertedCourses = await db
        .insert(courses)
        .values(coursesData)
        .onConflictDoNothing({ target: courses.code })
        .returning();

    const courseList = await db
        .select()
        .from(courses)
        .where(inArray(courses.code, seededCourseCodes));
    logger.info(`Courses ready (${insertedCourses.length} inserted, ${courseList.length} total).`);

    // 6. Course Assignments (Lecturers -> Courses)
    const existingAssignments = await db
        .select()
        .from(courseAssignments)
        .where(inArray(courseAssignments.courseCode, seededCourseCodes));
    const existingAssignmentKeys = new Set(
        existingAssignments.map((a) => `${a.assigneeId}:${a.courseCode}`)
    );

    const missingAssignments = courseList
        .map((course, idx) => ({
            assigneeId: lecturerUsers[idx % lecturerUsers.length].id,
            courseCode: course.code,
        }))
        .filter((a) => !existingAssignmentKeys.has(`${a.assigneeId}:${a.courseCode}`));

    if (missingAssignments.length > 0) {
        await db.insert(courseAssignments).values(missingAssignments);
    }
    logger.info(`Course assignments ready (${missingAssignments.length} inserted).`);

    // 7. Student Enrollments
    const seededStudentIds = studentList.map((s) => s.id);
    const existingEnrollments = await db
        .select()
        .from(studentEnrollments)
        .where(inArray(studentEnrollments.studentId, seededStudentIds));
    const existingEnrollmentKeys = new Set(
        existingEnrollments.map((e) => `${e.studentId}:${e.courseCode}`)
    );

    const missingEnrollments: {
        studentId: number;
        courseCode: string;
        enrollmentStatus: 'Ongoing';
    }[] = [];

    for (const student of studentList) {
        const coursesToEnroll = faker.helpers.arrayElements(
            courseList,
            faker.number.int({ min: 2, max: 4 })
        );
        for (const course of coursesToEnroll) {
            const key = `${student.id}:${course.code}`;
            if (!existingEnrollmentKeys.has(key)) {
                missingEnrollments.push({
                    studentId: student.id,
                    courseCode: course.code,
                    enrollmentStatus: 'Ongoing',
                });
            }
        }
    }
    if (missingEnrollments.length > 0) {
        await db.insert(studentEnrollments).values(missingEnrollments);
    }

    const studentsEnrollments = await db
        .select()
        .from(studentEnrollments)
        .where(inArray(studentEnrollments.studentId, seededStudentIds));
    logger.info(`Student enrollments ready (${missingEnrollments.length} inserted).`);

    // 8. Authorized Devices (for Students, Lecturers, and Admin)
    const allSeededUserIds = seededUsers.map((u) => u.id);
    const existingDevices = await db
        .select()
        .from(authorizedDevices)
        .where(inArray(authorizedDevices.userId, allSeededUserIds));
    const usersWithDevice = new Set(existingDevices.map((d) => d.userId));

    const candidateDevices = [
        {
            userId: adminUser.id,
            uuid: faker.string.uuid(),
            type: 'Laptop' as const,
            status: 'Authorized',
        },
        ...lecturerUsers.map((lecturer) => ({
            userId: lecturer.id,
            uuid: faker.string.uuid(),
            type: faker.helpers.arrayElement(['Laptop', 'Phone'] as const),
            status: 'Authorized',
        })),
        ...studentList.map((student) => ({
            userId: student.userId,
            uuid: faker.string.uuid(),
            type: faker.helpers.arrayElement(['Laptop', 'Phone'] as const),
            status: 'Authorized',
        })),
    ];

    const missingDevices = candidateDevices.filter((d) => !usersWithDevice.has(d.userId));
    if (missingDevices.length > 0) {
        await db
            .insert(authorizedDevices)
            .values(missingDevices)
            .onConflictDoNothing({ target: authorizedDevices.uuid });
    }

    const deviceList = await db
        .select()
        .from(authorizedDevices)
        .where(inArray(authorizedDevices.userId, allSeededUserIds));
    logger.info(`Authorized devices ready (${missingDevices.length} inserted).`);

    // 9. Lecture Sessions, Attendance Records, and Attendance Rooms
    const existingSessions = await db
        .select()
        .from(lectureSessions)
        .where(inArray(lectureSessions.courseCode, seededCourseCodes));
    const sessionCountByCourse = new Map<string, number>();
    for (const s of existingSessions) {
        if (s.courseCode) {
            sessionCountByCourse.set(s.courseCode, (sessionCountByCourse.get(s.courseCode) ?? 0) + 1);
        }
    }

    const attendRecords: { sessionId: number; studentId: number; record: number }[] = [];
    const attendRooms: { sessionId: number; deviceUUID: string }[] = [];
    const deviceByUserId = new Map(deviceList.map((d) => [d.userId, d]));
    let insertedSessionCount = 0;

    for (let cIdx = 0; cIdx < courseList.length; cIdx++) {
        const course = courseList[cIdx];
        const assignedLecturer = lecturerUsers[cIdx % lecturerUsers.length];
        const lecturerDevice = deviceByUserId.get(assignedLecturer.id);
        const existingCount = sessionCountByCourse.get(course.code) ?? 0;
        const sessionsToCreate = Math.max(0, SESSIONS_PER_COURSE - existingCount);

        for (let i = 0; i < sessionsToCreate; i++) {
            const [newSession] = await db.insert(lectureSessions).values({
                courseCode: course.code,
                startedAt: faker.date.recent({ days: 30 }),
                duration: faker.number.int({ min: 60, max: 120 }),
                status: 'completed',
            }).returning();
            insertedSessionCount++;

            if (lecturerDevice) {
                attendRooms.push({
                    sessionId: newSession.id,
                    deviceUUID: lecturerDevice.uuid,
                });
            }

            const enrolledStudents = studentsEnrollments.filter((enroll) => enroll.courseCode === course.code);
            for (const enrollment of enrolledStudents) {
                attendRecords.push({
                    sessionId: newSession.id,
                    studentId: enrollment.studentId,
                    record: faker.helpers.arrayElement([0, 1]),
                });
            }
        }
    }
    if (attendRecords.length > 0) {
        await db.insert(attendanceRecords).values(attendRecords);
    }
    if (attendRooms.length > 0) {
        await db.insert(attendanceRooms).values(attendRooms);
    }
    logger.info(
        `Lecture sessions ready (${insertedSessionCount} sessions, ${attendRecords.length} attendance records, ${attendRooms.length} rooms inserted).`
    );

    // 10. Activities
    const existingActivities = await db.select().from(activities);
    const existingActivityKeys = new Set(
        existingActivities.map((a) => `${a.category}|${a.action}|${a.affectedItem ?? ''}`)
    );

    const candidateActivities = [
        ...courseList.map((course, idx) => ({
            courseCode: course.code,
            category: 'Course Management',
            action: 'Assigned lecturer to course',
            affectedItem: course.code,
            details: `Lecturer ${lecturerUsers[idx % lecturerUsers.length].username} assigned to ${course.code} (${course.name})`,
        })),
        ...deviceList.slice(0, 5).map((device) => ({
            category: 'Device Management',
            action: 'Authorized device',
            affectedItem: device.uuid,
            details: `Authorized ${device.type} device for user #${device.userId}`,
        })),
    ];

    const missingActivities = candidateActivities.filter(
        (a) => !existingActivityKeys.has(`${a.category}|${a.action}|${a.affectedItem ?? ''}`)
    );
    if (missingActivities.length > 0) {
        await db.insert(activities).values(missingActivities);
    }
    logger.info(`Activity logs ready (${missingActivities.length} inserted).`);

    logger.info('Idempotent seeding finished successfully!');
};

main()
    .catch((err) => {
        logger.error('Error during seeding', { err });
        process.exitCode = 1;
    })
    .finally(async () => {
        await pool.end();
    });
