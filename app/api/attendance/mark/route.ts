import { NextRequest, NextResponse } from "next/server";
import { validateAttendance } from "@/lib/attendance";
import {
  createAttendanceRecord,
  getAttendanceWindow,
  getDemoUser,
  getLocation,
  hasPresentToday
} from "@/lib/server/attendance-store";

type MarkAttendanceBody = {
  locationId?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  device?: string;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as MarkAttendanceBody;

    if (!body.locationId) {
      return NextResponse.json({ error: "Choose an attendance location." }, { status: 400 });
    }

    if (
      !isFiniteNumber(body.latitude) ||
      !isFiniteNumber(body.longitude) ||
      !isFiniteNumber(body.accuracy)
    ) {
      return NextResponse.json({ error: "GPS latitude, longitude, and accuracy are required." }, { status: 400 });
    }

    const location = await getLocation(body.locationId);
    if (!location) {
      return NextResponse.json({ error: "Attendance location was not found." }, { status: 404 });
    }

    const user = getDemoUser();
    const alreadyPresentToday = await hasPresentToday(user.id, location.id);
    const attendanceWindow = await getAttendanceWindow();
    const validation = validateAttendance({
      latitude: body.latitude,
      longitude: body.longitude,
      accuracy: body.accuracy,
      location,
      alreadyPresentToday,
      attendanceWindow
    });

    const record = await createAttendanceRecord({
      userId: user.id,
      user: user.name,
      locationId: location.id,
      locationName: location.name,
      latitude: body.latitude,
      longitude: body.longitude,
      accuracy: body.accuracy,
      distance: validation.distance,
      status: validation.status,
      device: body.device ?? request.headers.get("user-agent") ?? ""
    });

    return NextResponse.json({
      record,
      message: validation.message,
      allowed: validation.status === "present"
    });
  } catch {
    return NextResponse.json({ error: "Unable to mark attendance." }, { status: 500 });
  }
}
