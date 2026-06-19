import { NextResponse } from "next/server";
import { getAttendanceWindow, updateAttendanceWindow } from "@/lib/server/attendance-store";

export const dynamic = "force-dynamic";

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

export async function GET() {
  try {
    const attendanceWindow = await getAttendanceWindow();
    return NextResponse.json({ attendanceWindow });
  } catch {
    return NextResponse.json({ error: "Unable to load attendance window." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();

    if (!isTime(body.startTime) || !isTime(body.endTime) || typeof body.timezone !== "string") {
      return NextResponse.json({ error: "Start time, end time, and timezone are required." }, { status: 400 });
    }

    const attendanceWindow = await updateAttendanceWindow({
      startTime: body.startTime,
      endTime: body.endTime,
      timezone: body.timezone,
      active: Boolean(body.active)
    });

    return NextResponse.json({ attendanceWindow });
  } catch {
    return NextResponse.json({ error: "Unable to update attendance window." }, { status: 500 });
  }
}
