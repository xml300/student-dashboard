export interface AuthUser {
    id: string;
    name: string;
    email: string;
    roleId: number;
    studentId?: number;
    matricNo?: string;
    lecturerId?: number;
    createdAt: Date;
}

export interface SessionUser {
    id: number;
    name: string;
    email: string;
    roleId: number;
    studentId?: number;
    matricNo?: string;
    lecturerId?: number;
    createdAt: Date;
}

export enum UserRole {
    STUDENT = 1,
    LECTURER = 2,
    ADMIN = 3
}