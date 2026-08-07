import { NextRequest, NextResponse } from "next/server";
import { Courses } from "@/data/models/courses";
import { getCurrentUser, getCurrentUserRequired } from "@/lib/auth";

export async function POST(request: NextRequest, { params }: { params: Promise<{ courseId: string }> }) {
    const { courseId } = await params;
    const user = await getCurrentUserRequired();
    if(!user.studentId) {
        return NextResponse.json({
            success: false,
            error: {
                code: 403,
                message: "Forbidden"
            }
        }, { status: 403 });
    }

    const course = await Courses.getByCode(courseId);
    if (!course) {
        return NextResponse.json({
            success: false,
            error: {
                code: 404,
                message: "Course not found"
            }
        }, { status: 404 });
    }

    await Courses.enrollStudent(course.code, user.studentId);
    return NextResponse.json({
        success: true,
    });
}
