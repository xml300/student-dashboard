import path from "node:path";
import dotenv from "dotenv";
import { sql } from "drizzle-orm";
import { db, pool } from "..";

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

async function main() {
  console.log("Applying attendance expansion migration...");

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "course_attendance_settings" (
      "course_code" varchar(20) PRIMARY KEY NOT NULL REFERENCES "courses"("code") ON DELETE CASCADE,
      "late_weight" real DEFAULT 0.5 NOT NULL,
      "excused_policy" varchar(20) DEFAULT 'exclude' NOT NULL,
      "default_check_in_method" varchar(20) DEFAULT 'ble' NOT NULL,
      "default_duration" integer DEFAULT 30 NOT NULL,
      "default_late_after_minutes" integer,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "course_schedules" (
      "id" serial PRIMARY KEY NOT NULL,
      "course_code" varchar(20) NOT NULL REFERENCES "courses"("code") ON DELETE CASCADE,
      "day_of_week" integer NOT NULL,
      "start_time" varchar(10) NOT NULL,
      "duration" integer DEFAULT 30 NOT NULL,
      "late_after_minutes" integer,
      "check_in_method" varchar(20) DEFAULT 'ble' NOT NULL,
      "location" varchar(120),
      "session_type" varchar(20) DEFAULT 'lecture' NOT NULL,
      "title" text,
      "auto_open" boolean DEFAULT false NOT NULL,
      "active" boolean DEFAULT true NOT NULL,
      "created_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "course_schedules_course_idx"
    ON "course_schedules" ("course_code");
  `);

  await db.execute(sql`
    ALTER TABLE "lecture_sessions"
      ADD COLUMN IF NOT EXISTS "check_in_method" varchar(20) DEFAULT 'ble' NOT NULL,
      ADD COLUMN IF NOT EXISTS "qr_secret" varchar(128),
      ADD COLUMN IF NOT EXISTS "qr_rotation_seconds" integer DEFAULT 30 NOT NULL,
      ADD COLUMN IF NOT EXISTS "late_after_minutes" integer,
      ADD COLUMN IF NOT EXISTS "title" text,
      ADD COLUMN IF NOT EXISTS "location" varchar(120),
      ADD COLUMN IF NOT EXISTS "session_type" varchar(20) DEFAULT 'lecture' NOT NULL,
      ADD COLUMN IF NOT EXISTS "schedule_id" integer REFERENCES "course_schedules"("id") ON DELETE SET NULL;
  `);

  await db.execute(sql`
    ALTER TABLE "attendance_records"
      ADD COLUMN IF NOT EXISTS "check_in_method" varchar(20),
      ADD COLUMN IF NOT EXISTS "remarks" text,
      ADD COLUMN IF NOT EXISTS "updated_by" integer REFERENCES "users"("id") ON DELETE SET NULL;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "attendance_excuses" (
      "id" serial PRIMARY KEY NOT NULL,
      "student_id" integer NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
      "session_id" integer NOT NULL REFERENCES "lecture_sessions"("id") ON DELETE CASCADE,
      "reason" text NOT NULL,
      "attachment_key" varchar(255),
      "attachment_name" varchar(255),
      "attachment_mime" varchar(100),
      "attachment_size" integer,
      "status" varchar(20) DEFAULT 'pending' NOT NULL,
      "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
      "reviewed_at" timestamp,
      "review_note" text,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "attendance_excuses_session_idx"
    ON "attendance_excuses" ("session_id");
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "attendance_excuses_student_idx"
    ON "attendance_excuses" ("student_id");
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "attendance_excuses_status_idx"
    ON "attendance_excuses" ("status");
  `);

  console.log("Attendance expansion migration applied successfully.");
  await pool.end();
}

main().catch(async (err) => {
  console.error("Migration failed:", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
