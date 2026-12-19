import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/authOptions";
import { UnauthorizedError } from "@/lib/api/errors";

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return null;
  }
  return session.user;
}

export async function getCurrentUserRequired() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    throw new UnauthorizedError("Unauthorized: No user is logged in.");
  }
  return session.user;
}
