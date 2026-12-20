import type { Metadata } from "next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/authOptions";
import { UserRole } from "@/types/auth";
import AdminShell from "@/components/admin/AdminShell";

export async function generateMetadata(): Promise<Metadata> {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.roleId === UserRole.ADMIN;

  return {
    title: isAdmin
      ? "Campus Admin — AttendIQ"
      : "Staff Portal — AttendIQ",
    description: isAdmin
      ? "Campus-wide attendance governance, course registry, and authorized device oversight."
      : "Faculty teaching load, course attendance tracking, and lecture session management.",
  };
}

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);
  const roleId = session?.user?.roleId ?? UserRole.LECTURER;
  const userName = session?.user?.name ?? undefined;
  const userEmail = session?.user?.email ?? undefined;

  return (
    <AdminShell roleId={roleId} userName={userName} userEmail={userEmail}>
      {children}
    </AdminShell>
  );
}
