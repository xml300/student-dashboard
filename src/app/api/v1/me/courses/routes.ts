import { Courses } from "@/data/models/courses";
import { getCurrentUser } from "@/lib/auth"
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
    const user = await getCurrentUser();
    if(!user || !user.studentId){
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
