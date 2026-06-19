import { createClient } from "@supabase/supabase-js";
import {
  AttendanceWindow,
  AttendanceRecord,
  DEMO_USER_ID,
  DEMO_USER_NAME,
  Location,
  demoAttendanceWindow,
  demoLocations,
  demoRecords
} from "@/lib/attendance";

const globalForDemo = globalThis as typeof globalThis & {
  __geoAttendLocations?: Location[];
  __geoAttendRecords?: AttendanceRecord[];
  __geoAttendWindow?: AttendanceWindow;
};

function getDemoLocations() {
  globalForDemo.__geoAttendLocations ??= [...demoLocations];
  return globalForDemo.__geoAttendLocations;
}

function getDemoRecords() {
  globalForDemo.__geoAttendRecords ??= [...demoRecords];
  return globalForDemo.__geoAttendRecords;
}

function getDemoAttendanceWindow() {
  globalForDemo.__geoAttendWindow ??= { ...demoAttendanceWindow };
  return globalForDemo.__geoAttendWindow;
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

function mapLocation(row: Record<string, unknown>): Location {
  return {
    id: String(row.id),
    name: String(row.name),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    radius: Number(row.radius),
    active: Boolean(row.active)
  };
}

function mapRecord(row: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    user: String(row.user_name ?? DEMO_USER_NAME),
    locationId: String(row.location_id),
    locationName: String(row.location_name ?? "Attendance location"),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    accuracy: Number(row.accuracy),
    distance: Number(row.distance_from_location),
    status: row.status as AttendanceRecord["status"],
    createdAt: String(row.created_at),
    device: String(row.device_info ?? "")
  };
}

function mapAttendanceWindow(row: Record<string, unknown>): AttendanceWindow {
  return {
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    timezone: String(row.timezone),
    active: Boolean(row.active)
  };
}

export async function listLocations() {
  const supabase = getSupabaseAdmin();

  if (!supabase) return getDemoLocations();

  const { data, error } = await supabase
    .from("locations")
    .select("id,name,latitude,longitude,radius,active")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []).map(mapLocation);
}

export async function listAttendanceRecords() {
  const supabase = getSupabaseAdmin();

  if (!supabase) return getDemoRecords();

  const { data, error } = await supabase
    .from("attendance_with_details")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapRecord);
}

export async function getAttendanceWindow() {
  const supabase = getSupabaseAdmin();

  if (!supabase) return getDemoAttendanceWindow();

  const { data, error } = await supabase
    .from("attendance_settings")
    .select("start_time,end_time,timezone,active")
    .eq("id", "default")
    .single();

  if (error) throw error;
  return data ? mapAttendanceWindow(data) : demoAttendanceWindow;
}

export async function updateAttendanceWindow(input: AttendanceWindow) {
  const supabase = getSupabaseAdmin();
  const nextWindow = {
    startTime: input.startTime,
    endTime: input.endTime,
    timezone: input.timezone,
    active: input.active
  };

  if (!supabase) {
    globalForDemo.__geoAttendWindow = nextWindow;
    return nextWindow;
  }

  const { data, error } = await supabase
    .from("attendance_settings")
    .upsert({
      id: "default",
      start_time: nextWindow.startTime,
      end_time: nextWindow.endTime,
      timezone: nextWindow.timezone,
      active: nextWindow.active
    })
    .select("start_time,end_time,timezone,active")
    .single();

  if (error) throw error;
  return mapAttendanceWindow(data);
}

export async function getLocation(locationId: string) {
  const supabase = getSupabaseAdmin();

  if (!supabase) {
    return getDemoLocations().find((location) => location.id === locationId) ?? null;
  }

  const { data, error } = await supabase
    .from("locations")
    .select("id,name,latitude,longitude,radius,active")
    .eq("id", locationId)
    .single();

  if (error) throw error;
  return data ? mapLocation(data) : null;
}

export async function createLocation(input: Omit<Location, "id" | "active"> & { active?: boolean }) {
  const supabase = getSupabaseAdmin();
  const nextLocation: Location = {
    id: crypto.randomUUID(),
    name: input.name,
    latitude: input.latitude,
    longitude: input.longitude,
    radius: input.radius,
    active: input.active ?? true
  };

  if (!supabase) {
    getDemoLocations().unshift(nextLocation);
    return nextLocation;
  }

  const { data, error } = await supabase
    .from("locations")
    .insert({
      id: nextLocation.id,
      name: nextLocation.name,
      latitude: nextLocation.latitude,
      longitude: nextLocation.longitude,
      radius: nextLocation.radius,
      active: nextLocation.active
    })
    .select("id,name,latitude,longitude,radius,active")
    .single();

  if (error) throw error;
  return mapLocation(data);
}

export async function updateLocationStatus(locationId: string, active: boolean) {
  const supabase = getSupabaseAdmin();

  if (!supabase) {
    const locations = getDemoLocations();
    const index = locations.findIndex((location) => location.id === locationId);
    if (index === -1) return null;
    locations[index] = { ...locations[index], active };
    return locations[index];
  }

  const { data, error } = await supabase
    .from("locations")
    .update({ active })
    .eq("id", locationId)
    .select("id,name,latitude,longitude,radius,active")
    .single();

  if (error) throw error;
  return data ? mapLocation(data) : null;
}

export async function hasPresentToday(userId: string, locationId: string) {
  const supabase = getSupabaseAdmin();
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  if (!supabase) {
    return getDemoRecords().some(
      (record) =>
        record.userId === userId &&
        record.locationId === locationId &&
        record.status === "present" &&
        new Date(record.createdAt) >= start
    );
  }

  const { count, error } = await supabase
    .from("attendance")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("location_id", locationId)
    .eq("status", "present")
    .gte("created_at", start.toISOString());

  if (error) throw error;
  return Boolean(count);
}

export async function createAttendanceRecord(record: Omit<AttendanceRecord, "id" | "createdAt">) {
  const supabase = getSupabaseAdmin();
  const createdAt = new Date().toISOString();

  if (!supabase) {
    const nextRecord: AttendanceRecord = {
      ...record,
      id: crypto.randomUUID(),
      createdAt
    };
    getDemoRecords().unshift(nextRecord);
    return nextRecord;
  }

  const { data, error } = await supabase
    .from("attendance")
    .insert({
      user_id: record.userId,
      location_id: record.locationId,
      latitude: record.latitude,
      longitude: record.longitude,
      accuracy: record.accuracy,
      distance_from_location: record.distance,
      status: record.status,
      device_info: record.device
    })
    .select(
      "id,user_id,location_id,latitude,longitude,accuracy,distance_from_location,status,device_info,created_at"
    )
    .single();

  if (error) throw error;

  return {
    ...record,
    id: String(data.id),
    createdAt: String(data.created_at)
  };
}

export function getDemoUser() {
  return {
    id: DEMO_USER_ID,
    name: DEMO_USER_NAME
  };
}
