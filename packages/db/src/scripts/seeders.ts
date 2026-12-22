import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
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
import { faker } from '@faker-js/faker';
import * as bcrypt from 'bcrypt';
import { logger, normalizeCourseId } from '@attendiq/shared';

const main = async () => {
    const client = new Pool({
        connectionString: "postgresql://neondb_owner:npg_c6GKVulNH9gv@ep-fragrant-field-at68chbz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    });
    const db = drizzle(client);

    logger.info('Seeding started...');

    // 1. Roles
    const roleData = [
        { name: 'Student', description: 'Student account with access to enrolled courses and attendance records' },
        { name: 'Lecturer', description: 'Lecturer account with access to assigned courses, sessions, and attendance management' },
        { name: 'Admin', description: 'Administrator account with full system access' },
    ];
    const roleList = await db.insert(roles).values(roleData).returning();
    const roleByName = Object.fromEntries(roleList.map((r) => [r.name, r]));
    const studentRole = roleByName['Student'];
    const lecturerRole = roleByName['Lecturer'];
    const adminRole = roleByName['Admin'];
    logger.info('Roles created.');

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
    const permissionList = await db.insert(permissions).values(permissionData).returning();
    const permissionByName = Object.fromEntries(permissionList.map((p) => [p.name, p]));
    logger.info('Permissions created.');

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

    const rolePermissionsData = [];
    for (const [roleName, permNames] of Object.entries(rolePermissionMap)) {
        const role = roleByName[roleName];
        for (const permName of permNames) {
            rolePermissionsData.push({
                roleId: role.id,
                permissionId: permissionByName[permName].id,
            });
        }
    }
    await db.insert(rolePermissions).values(rolePermissionsData);
    logger.info('Role permissions assigned.');

    // 4. Users (Admin, Lecturers, and Students)
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash('password123', saltRounds);

    const [adminUser] = await db.insert(users).values({
        username: 'admin',
        password: hashedPassword,
        roleId: adminRole.id,
    }).returning();

    const lecturerUsers: User[] = [];
    for (let i = 0; i < 5; i++) {
        const [newLecturer] = await db.insert(users).values({
            username: faker.internet.username(),
            password: hashedPassword,
            roleId: lecturerRole.id,
        }).returning();
        lecturerUsers.push(newLecturer);
    }

    const studentUsers: User[] = [];
    const studentsData = [];

    for (let i = 0; i < 20; i++) {
        const [newUser] = await db.insert(users).values({
            username: faker.internet.username(),
            password: hashedPassword,
            roleId: studentRole.id,
        }).returning();
        studentUsers.push(newUser);

        studentsData.push({
            userId: newUser.id,
            matricNo: `RUN/CMP/${Math.floor(Math.random() * 5) + 19}/${Math.floor(Math.random() * 200) + 10766}`,
        });
        logger.debug(`Student User #${i + 1} created`);
    }
    const studentList = await db.insert(students).values(studentsData).returning();
    logger.info(`Users (1 Admin, ${lecturerUsers.length} Lecturers, ${studentUsers.length} Students) created.`);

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
    const courseList = await db.insert(courses).values(coursesData).returning();
    logger.info('Courses created.');

    // 6. Course Assignments (Lecturers -> Courses)
    const courseAssignmentsData = courseList.map((course, idx) => ({
        assigneeId: lecturerUsers[idx % lecturerUsers.length].id,
        courseCode: course.code,
    }));
    await db.insert(courseAssignments).values(courseAssignmentsData);
    logger.info('Lecturers assigned to courses.');

    // 7. Student Enrollments
    const enrollments = [];
    for (const student of studentList) {
        const coursesToEnroll = faker.helpers.arrayElements(courseList, faker.number.int({ min: 2, max: 4 }));
        for (const course of coursesToEnroll) {
            enrollments.push({
                studentId: student.id,
                courseCode: course.code,
                enrollmentStatus: 'Ongoing' as const,
            });
        }
    }
    const studentsEnrollments = await db.insert(studentEnrollments).values(enrollments).returning();
    logger.info('Students enrolled in courses.');

    // 8. Authorized Devices (for Students, Lecturers, and Admin)
    const devicesData = [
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
    const deviceList = await db.insert(authorizedDevices).values(devicesData).returning();
    logger.info('Authorized devices for students, lecturers, and admin created.');

    // 9. Lecture Sessions, Attendance Records, and Attendance Rooms
    const attendRecords = [];
    const attendRooms = [];
    const deviceByUserId = new Map(deviceList.map((d) => [d.userId, d]));

    for (let cIdx = 0; cIdx < courseList.length; cIdx++) {
        const course = courseList[cIdx];
        const assignedLecturer = lecturerUsers[cIdx % lecturerUsers.length];
        const lecturerDevice = deviceByUserId.get(assignedLecturer.id);

        for (let i = 0; i < 5; i++) {
            const [newSession] = await db.insert(lectureSessions).values({
                courseCode: course.code,
                startedAt: faker.date.recent({ days: 30 }),
                duration: faker.number.int({ min: 60, max: 120 }),
                status: 'completed',
            }).returning();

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
    await db.insert(attendanceRecords).values(attendRecords);
    if (attendRooms.length > 0) {
        await db.insert(attendanceRooms).values(attendRooms);
    }
    logger.info('Lecture sessions, attendance records, and attendance rooms created.');

    // 10. Activities
    const activitiesData = [
        ...courseList.map((course, idx) => ({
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
    await db.insert(activities).values(activitiesData);
    logger.info('Activity logs created.');

    logger.info('Seeding finished successfully!');
    await client.end();
    process.exit(0);
};

main().catch((err) => {
    logger.error('Error during seeding', { err });
    process.exit(1);
});