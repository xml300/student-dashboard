import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/authOptions";
// import { UnauthorizedError } from "@/lib/api/errors";

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  return session?.user;
}