import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { User, users, students, courses, lectureSessions, attendanceRecords, studentEnrollments, authorizedDevices } from '../schema';
import { faker } from '@faker-js/faker';
import * as bcrypt from 'bcryptjs';



const main = async () => {
    const client = new Pool({
        connectionString: "postgresql://neondb_owner:npg_c6GKVulNH9gv@ep-fragrant-field-at68chbz-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    });
    const db = drizzle(client);

    console.log('Seeding started... 🚀');
    
    const userList: User[] = [];
    const saltRounds = 10;

    const studentsData = []; 

    for (let i = 0; i < 20; i++) {
        const hashedPassword = await bcrypt.hash('password123', saltRounds);
        const [newUser] = await db.insert(users).values({
            username: faker.internet.username(),
            password: hashedPassword,
            userType: 0,
        }).returning();
        userList.push(newUser);

        studentsData.push({
            userId: newUser.id,
            matricNo: `RUN/CMP/${Math.floor(Math.random() * 5) + 19}/${Math.floor(Math.random() * 200) + 10766}`,
        });
        console.log(`User #${i + 1} created`);
    }
    const studentList = await db.insert(students).values(studentsData).returning();
    console.log('✔ Users, Lecturers, and Students created.');

    const courseData = [
        { name: 'Introduction to Computer Science', code: 'CSC101', unit: 3, semester: 1 },
        { name: 'Data Structures and Algorithms', code: 'CSC201', unit: 4, semester: 2 },
        { name: 'Database Management Systems', code: 'CSC305', unit: 3, semester: 1 },
        { name: 'Operating Systems', code: 'CSC302', unit: 3, semester: 2 },
        { name: 'Software Engineering', code: 'CSC401', unit: 4, semester: 1 },
    ];

    const coursesData = [];

    for (const course of courseData) {
        coursesData.push({
            name: course.name,
            code: course.code,
            desc: faker.lorem.sentence(),
            unit: course.unit,
            semester: course.semester,
            status: 'Active',
        });
    }
    const courseList = await db.insert(courses).values(coursesData).returning();
    console.log('✔ Courses created.');
    console.log('✔ Lecturers assigned to courses.');

    const enrollments = []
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
    console.log('✔ Students enrolled in courses.');

    const attendRecords = [];
    for (const course of courseList) {
        for (let i = 0; i < 5; i++) {
            const [newSession] = await db.insert(lectureSessions).values({
                courseCode: course.code,
                startedAt: faker.date.recent({ days: 30 }),
                duration: faker.number.int({ min: 60, max: 120 }),
            }).returning();

            const enrolledStudents =  studentsEnrollments.filter(enroll => enroll.courseCode === course.code);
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
    console.log('✔ Lecture sessions and attendance records created.');

    const devicesData = [];
    for (const student of studentList) {
        devicesData.push({
            userId: student.userId,
            uuid: faker.string.uuid(),
            type: faker.helpers.arrayElement(['Laptop', 'Phone']),
            status: 'Authorized',
        });
    }
    await db.insert(authorizedDevices).values(devicesData);

    console.log('✔ Authorized devices for students and lecturers created.');
    console.log('Seeding finished successfully! 🌱');
    process.exit(0);
};

main().catch((err) => {
    console.error('Error during seeding:', err);
    process.exit(1);
});