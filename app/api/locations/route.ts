import { NextResponse } from "next/server";
import { createLocation, listLocations } from "@/lib/server/attendance-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const locations = await listLocations();
    return NextResponse.json({ locations });
  } catch {
    return NextResponse.json({ error: "Unable to load attendance locations." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const radius = Number(body.radius);

    if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude) || !Number.isFinite(radius)) {
      return NextResponse.json({ error: "Name, latitude, longitude, and radius are required." }, { status: 400 });
    }

    const location = await createLocation({
      name,
      latitude,
      longitude,
      radius,
      active: true
    });

    return NextResponse.json({ location }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to create attendance location." }, { status: 500 });
  }
}
