import { eq } from "drizzle-orm";
import { db } from "../db";
import { Student, students, users } from "../db/schema";
import bcrypt from "bcryptjs";
import { logger } from "@/lib/logger";

interface StudentEntity {
    matricNo: string;
    password: string;
}

export const Students = {
    get: async () => {
        const allStudents = await db.select().from(students).innerJoin(users, eq(students.userId, users.id));
        return allStudents;
    },
    getById: async (id: number) => {
        const [student] = await db.select().from(students).innerJoin(users, eq(students.userId, users.id)).where(eq(students.userId, id)).limit(1);
        return student;
    },
    getByUserId: async (userId: number) => {
        const [student] = await db.select().from(students).innerJoin(users, eq(students.userId, users.id)).where(eq(users.id, userId)).limit(1);
        return student;
    },
    create: async (data: StudentEntity) => {
        const trxResult = await db.transaction(async (tx) => {
            const hashedPassword = await bcrypt.hash(data.password, 10);
            const [newUser] = await tx.insert(users).values({
                username: data.matricNo,
                password: hashedPassword,
                userType: 0
            }).returning();
            const [newStudent] = await tx.insert(students).values({
                userId: newUser.id,
                matricNo: data.matricNo
            }).returning();
            return {newUser, newStudent};
        });
        logger.debug("Created student account", {
            userId: trxResult.newUser.id,
            studentId: trxResult.newStudent.id,
        });
        return trxResult;
    },
    getByRegNo: async (regNo: string) => {
        const [student] = await db.select().from(students).innerJoin(users, eq(students.userId, users.id)).where(eq(students.matricNo, regNo)).limit(1);
        return student;
    }, 
    update: async (id: number, data: Partial<Student>) => {
        const [updatedStudent] = await db.update(students).set(data).where(eq(students.id, id)).returning();
        return updatedStudent;
    },
    delete: async (id: number) => {
        const [deletedStudent] = await db.delete(students).where(eq(students.id, id)).returning();
        return deletedStudent;
    }
}