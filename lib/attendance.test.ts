import { describe, expect, it } from "vitest";
import {
  GPS_ACCURACY_LIMIT_METERS,
  demoAttendanceWindow,
  demoLocations,
  isAttendanceWindowOpen,
  validateAttendance
} from "./attendance";

const office = demoLocations[0];

describe("validateAttendance", () => {
  it("approves attendance inside the geofence with good accuracy", () => {
    const result = validateAttendance({
      latitude: office.latitude,
      longitude: office.longitude,
      accuracy: GPS_ACCURACY_LIMIT_METERS,
      location: office,
      alreadyPresentToday: false
    });

    expect(result.status).toBe("present");
    expect(result.distance).toBe(0);
  });

  it("rejects attendance when GPS accuracy is poor", () => {
    const result = validateAttendance({
      latitude: office.latitude,
      longitude: office.longitude,
      accuracy: GPS_ACCURACY_LIMIT_METERS + 1,
      location: office,
      alreadyPresentToday: false
    });

    expect(result.status).toBe("rejected_accuracy");
  });

  it("rejects attendance outside the geofence", () => {
    const result = validateAttendance({
      latitude: office.latitude + 0.02,
      longitude: office.longitude + 0.02,
      accuracy: 10,
      location: office,
      alreadyPresentToday: false
    });

    expect(result.status).toBe("rejected_distance");
  });

  it("rejects duplicate successful attendance for the same day", () => {
    const result = validateAttendance({
      latitude: office.latitude,
      longitude: office.longitude,
      accuracy: 10,
      location: office,
      alreadyPresentToday: true
    });

    expect(result.status).toBe("duplicate");
  });

  it("detects when the attendance window is open", () => {
    const result = isAttendanceWindowOpen(demoAttendanceWindow, new Date("2026-06-19T09:00:00+01:00"));

    expect(result).toBe(true);
  });

  it("rejects attendance outside the configured window", () => {
    const result = validateAttendance({
      latitude: office.latitude,
      longitude: office.longitude,
      accuracy: 10,
      location: office,
      alreadyPresentToday: false,
      attendanceWindow: demoAttendanceWindow,
      now: new Date("2026-06-19T18:00:00+01:00")
    });

    expect(result.status).toBe("rejected_window");
  });
});
