import { NextResponse } from "next/server";
import { db } from "@/data/db";
import { authorizedDevices, users } from "@/data/db/schema";
import { eq } from "drizzle-orm"; 
import { getCurrentUser } from "@/lib/auth";
import { Activities } from "@/data/models/activities";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ success: false, message: "Unauthorized" });

  const staffDevices = await db
    .select({
      id: authorizedDevices.id,
      name: users.username,
      type: authorizedDevices.type,
      model: authorizedDevices.uuid, 
      status: authorizedDevices.status,
      owner: users.username,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .where(eq(authorizedDevices.userId, user.id));

  return NextResponse.json(staffDevices);
}


export async function POST(req: Request) {
  const user = await getCurrentUser();
  const { uuid, type, status } = await req.json();

  if(!user) return NextResponse.json({ success: false, message: "Unauthorized" });
  
  const newDevice = await db.insert(authorizedDevices).values({
    userId: user.id,
    uuid,
    type,
    status
  }).returning({ deviceId: authorizedDevices.id });

  
  await Activities.create({
    category: "Device Management",
    action: "Registered new device",
    affectedItem: uuid,
    details: `Device ${uuid} registered for lecturer ${user.name}`
  });

  return NextResponse.json({success: true, data: newDevice});
}