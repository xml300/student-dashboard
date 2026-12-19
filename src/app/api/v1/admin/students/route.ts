import { db } from "@/data/db";
import { users, students } from "@/data/db/schema";
import { eq } from "drizzle-orm";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

async function getStudents() {
  return db
    .select({
      studentId: students.id,
      username: users.username,
      matricNo: students.matricNo,
    })
    .from(students)
    .leftJoin(users, eq(students.userId, users.id));
}

export const GET = createApiHandler(async () => {
  const allStudents = await getStudents();
  return apiSuccess(allStudents);
});
