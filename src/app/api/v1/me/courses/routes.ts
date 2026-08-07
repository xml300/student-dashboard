import { Courses } from "@/data/models/courses";
import { getCurrentUser, getCurrentUserRequired } from "@/lib/auth";
import { getCourses } from "@/lib/reports";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
    const user = await getCurrentUserRequired();
    if(!user.studentId){
        return NextResponse.json({
            success: false,
            error: {
                code: 403,
                message: "Forbidden"
            }
        }, {status: 403});
    }
    
    const courses = await Courses.getByStudentId(user.studentId); 
    return NextResponse.json({
        success: true,
        data: courses
    });
}
