export type Role = "admin" | "user";

export type Location = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
  active: boolean;
};

export type AttendanceStatus =
  | "present"
  | "rejected_accuracy"
  | "rejected_distance"
  | "rejected_window"
  | "duplicate";

export type AttendanceWindow = {
  startTime: string;
  endTime: string;
  timezone: string;
  active: boolean;
};

export type AttendanceRecord = {
  id: string;
  userId: string;
  user: string;
  locationId: string;
  locationName: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  distance: number;
  status: AttendanceStatus;
  createdAt: string;
  device: string;
};

export type ValidationResult = {
  status: AttendanceStatus;
  distance: number;
  message: string;
};

export const OFFICE_LOCATION_ID = "hq";
export const GPS_ACCURACY_LIMIT_METERS = 20;
export const DEMO_USER_ID = "demo-user";
export const DEMO_USER_NAME = "Godwin Adegbehingbe";
export const demoAttendanceWindow: AttendanceWindow = {
  startTime: "08:00",
  endTime: "16:00",
  timezone: "Africa/Lagos",
  active: true
};

export const demoLocations: Location[] = [
  {
    id: OFFICE_LOCATION_ID,
    name: "Main Office, Lagos",
    latitude: 6.5244,
    longitude: 3.3792,
    radius: 120,
    active: true
  },
  {
    id: "training",
    name: "Training Center",
    latitude: 6.6018,
    longitude: 3.3515,
    radius: 180,
    active: true
  }
];

export const demoRecords: AttendanceRecord[] = [
  {
    id: "rec-1",
    userId: DEMO_USER_ID,
    user: DEMO_USER_NAME,
    locationId: OFFICE_LOCATION_ID,
    locationName: "Main Office, Lagos",
    latitude: 6.5245,
    longitude: 3.379,
    accuracy: 13,
    distance: 18,
    status: "present",
    createdAt: new Date("2026-06-18T08:14:00").toISOString(),
    device: "Chrome on Windows"
  },
  {
    id: "rec-2",
    userId: "demo-user-2",
    user: "Adetokunbo Adeyanju",
    locationId: "training",
    locationName: "Training Center",
    latitude: 6.6032,
    longitude: 3.3522,
    accuracy: 18,
    distance: 171,
    status: "present",
    createdAt: new Date("2026-06-17T08:03:00").toISOString(),
    device: "Safari on iPhone"
  }
];

export function distanceInMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const radius = 6371000;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  return 2 * radius * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function hasPresentRecordToday(records: AttendanceRecord[], userId: string, locationId: string) {
  const today = new Date().toDateString();

  return records.some(
    (record) =>
      record.userId === userId &&
      record.locationId === locationId &&
      record.status === "present" &&
      new Date(record.createdAt).toDateString() === today
  );
}

function timeToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function getMinutesInTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);

  return hour * 60 + minute;
}

export function isAttendanceWindowOpen(attendanceWindow: AttendanceWindow, now = new Date()) {
  if (!attendanceWindow.active) return true;

  const current = getMinutesInTimezone(now, attendanceWindow.timezone);
  const start = timeToMinutes(attendanceWindow.startTime);
  const end = timeToMinutes(attendanceWindow.endTime);

  if (start === end) return true;
  if (start < end) return current >= start && current <= end;

  return current >= start || current <= end;
}

export function formatAttendanceWindow(attendanceWindow: AttendanceWindow) {
  return `${attendanceWindow.startTime} - ${attendanceWindow.endTime} ${attendanceWindow.timezone.replace("_", " ")}`;
}

export function validateAttendance({
  latitude,
  longitude,
  accuracy,
  location,
  alreadyPresentToday,
  attendanceWindow,
  now = new Date()
}: {
  latitude: number;
  longitude: number;
  accuracy: number;
  location: Location;
  alreadyPresentToday: boolean;
  attendanceWindow?: AttendanceWindow;
  now?: Date;
}): ValidationResult {
  const distance = distanceInMeters(latitude, longitude, location.latitude, location.longitude);

  if (attendanceWindow && !isAttendanceWindowOpen(attendanceWindow, now)) {
    return {
      status: "rejected_window",
      distance,
      message: `Attendance is closed. The window is ${formatAttendanceWindow(attendanceWindow)}.`
    };
  }

  if (!location.active) {
    return {
      status: "rejected_distance",
      distance,
      message: `${location.name} is inactive. Ask an admin to enable this attendance location.`
    };
  }

  if (alreadyPresentToday) {
    return {
      status: "duplicate",
      distance,
      message: `You have already marked attendance at ${location.name} today.`
    };
  }

  if (accuracy > GPS_ACCURACY_LIMIT_METERS) {
    return {
      status: "rejected_accuracy",
      distance,
      message: `GPS accuracy is ${Math.round(accuracy)}m. Move to an open area and try again.`
    };
  }

  if (distance > location.radius) {
    return {
      status: "rejected_distance",
      distance,
      message: `You are ${Math.round(distance)}m away from ${location.name}, outside the ${location.radius}m geofence.`
    };
  }

  return {
    status: "present",
    distance,
    message: `Attendance marked at ${location.name}. Distance ${Math.round(distance)}m, accuracy ${Math.round(accuracy)}m.`
  };
}
