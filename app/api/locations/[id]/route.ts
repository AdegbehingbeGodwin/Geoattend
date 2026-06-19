import { NextResponse } from "next/server";
import { updateLocationStatus } from "@/lib/server/attendance-store";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();

    if (typeof body.active !== "boolean") {
      return NextResponse.json({ error: "Active status is required." }, { status: 400 });
    }

    const location = await updateLocationStatus(params.id, body.active);
    if (!location) {
      return NextResponse.json({ error: "Location was not found." }, { status: 404 });
    }

    return NextResponse.json({ location });
  } catch {
    return NextResponse.json({ error: "Unable to update attendance location." }, { status: 500 });
  }
}
