import { Courses } from "@/data/models/courses";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest, { params }: { params: Promise<{ courseId: string }> }) {
    const courseId = (await params).courseId;
    const course = await Courses.getById(courseId);

    if (!course) {
        return NextResponse.json({ success: false, error: { code: 404, message: "Course not found" } }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: course });
}
