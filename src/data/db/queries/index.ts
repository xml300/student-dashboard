async function getCoursesEnrollmentCount() {
    db
        .select({
            courseCode: studentEnrollments.courseCode,
            students: countDistinct(studentEnrollments.studentId),
        })
        .from(studentEnrollments)
        .where(inArray(studentEnrollments.courseCode, enrolledCodes))
        .groupBy(studentEnrollments.courseCode)
}
