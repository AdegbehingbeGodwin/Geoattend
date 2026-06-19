import { NextResponse } from "next/server";
import { listAttendanceRecords } from "@/lib/server/attendance-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const records = await listAttendanceRecords();
    return NextResponse.json({ records });
  } catch {
    return NextResponse.json({ error: "Unable to load attendance records." }, { status: 500 });
  }
}
