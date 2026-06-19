"use client";

import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  HelpCircle,
  Home,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Target,
  Trophy,
  UserPlus,
  Users
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Map as LeafletMap } from "leaflet";
import {
  AttendanceRecord,
  AttendanceWindow,
  DEMO_USER_NAME,
  GPS_ACCURACY_LIMIT_METERS,
  Location,
  OFFICE_LOCATION_ID,
  demoAttendanceWindow,
  demoLocations,
  demoRecords,
  formatAttendanceWindow,
  isAttendanceWindowOpen
} from "@/lib/attendance";

type Role = "admin" | "user";
type ActiveView = "dashboard" | "attendance" | "locations" | "records";
type Notice = {
  tone: "success" | "error";
  title: string;
  message: string;
};
type UserPosition = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

function formatTime(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short"
  }).format(new Date(date));
}

export default function HomePage() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [role, setRole] = useState<Role>("user");
  const [activeView, setActiveView] = useState<ActiveView>("dashboard");
  const [locations, setLocations] = useState<Location[]>(demoLocations);
  const [selectedLocationId, setSelectedLocationId] = useState(demoLocations[0].id);
  const [records, setRecords] = useState<AttendanceRecord[]>(demoRecords);
  const [attendanceWindow, setAttendanceWindow] = useState<AttendanceWindow>(demoAttendanceWindow);
  const [checkState, setCheckState] = useState<"idle" | "checking" | "success" | "error">("idle");
  const [checkMessage, setCheckMessage] = useState("Your current GPS position will be checked against the saved office geofence.");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [userPosition, setUserPosition] = useState<UserPosition | null>(null);
  const [hasRequestedLiveLocation, setHasRequestedLiveLocation] = useState(false);
  const [form, setForm] = useState({
    name: "",
    latitude: "6.5244",
    longitude: "3.3792",
    radius: "120"
  });

  const selectedLocation = locations.find((location) => location.id === selectedLocationId) ?? locations[0];
  const userRecords = records.filter((record) => record.user === DEMO_USER_NAME);
  const presentToday = userRecords.some(
    (record) =>
      record.status === "present" &&
      new Date(record.createdAt).toDateString() === new Date().toDateString()
  );
  const activeLocations = locations.filter((location) => location.active).length;
  const approvalRate = records.length
    ? Math.round((records.filter((record) => record.status === "present").length / records.length) * 100)
    : 0;

  const distancePreview = useMemo(() => {
    if (!selectedLocation) return "No location selected";
    return `${selectedLocation.radius}m allowed radius`;
  }, [selectedLocation]);

  function handleLogin(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setIsSignedIn(true);
  }

  function showNotice(nextNotice: Notice) {
    setNotice(nextNotice);
  }

  function requestCurrentLocation({ silent = false }: { silent?: boolean } = {}) {
    if (!navigator.geolocation) {
      const message = "This browser does not support location access.";
      setCheckState("error");
      setCheckMessage(message);
      showNotice({
        tone: "error",
        title: "Location unavailable",
        message
      });
      return;
    }

    if (!silent) {
      setCheckState("checking");
      setCheckMessage("Updating your current GPS position...");
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        };

        setUserPosition(nextPosition);
        if (!silent) {
          setCheckState("idle");
          setCheckMessage(
            `Your current location is on the map. GPS accuracy ${Math.round(nextPosition.accuracy)}m.`
          );
        }
      },
      () => {
        const message = "Location permission was denied or your position could not be read.";
        setCheckState("error");
        setCheckMessage(message);
        showNotice({
          tone: "error",
          title: "Location unavailable",
          message
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }

  useEffect(() => {
    if (isSignedIn && activeView === "attendance" && !hasRequestedLiveLocation) {
      setHasRequestedLiveLocation(true);
      requestCurrentLocation({ silent: true });
    }
  }, [activeView, hasRequestedLiveLocation, isSignedIn]);

  function refreshServerState() {
    Promise.all([
      fetch("/api/locations").then((response) => response.json()),
      fetch("/api/attendance/records").then((response) => response.json()),
      fetch("/api/attendance-window").then((response) => response.json())
    ])
      .then(([locationsPayload, recordsPayload, windowPayload]) => {
        if (Array.isArray(locationsPayload.locations)) {
          setLocations(locationsPayload.locations);
        }
        if (Array.isArray(recordsPayload.records)) {
          setRecords(recordsPayload.records);
        }
        if (windowPayload.attendanceWindow) {
          setAttendanceWindow(windowPayload.attendanceWindow);
        }
      })
      .catch(() => {
        showNotice({
          tone: "error",
          title: "Sync failed",
          message: "The app could not refresh server data. The local demo data is still available."
        });
      });
  }

  useEffect(() => {
    if (isSignedIn) {
      refreshServerState();
    }
  }, [isSignedIn]);

  function markAttendance() {
    if (!selectedLocation) return;

    if (selectedLocation.id !== OFFICE_LOCATION_ID) {
      const officeLocation =
        locations.find((location) => location.id === OFFICE_LOCATION_ID) ?? selectedLocation;
      const message = `You selected ${selectedLocation.name}. Choose ${officeLocation.name} to mark office attendance.`;
      setCheckState("error");
      setCheckMessage(message);
      showNotice({
        tone: "error",
        title: "Not at the office",
        message
      });
      return;
    }

    setCheckState("checking");
    setCheckMessage("Requesting browser location permission...");

    if (!navigator.geolocation) {
      setCheckState("error");
      setCheckMessage("This browser does not support location access.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        setUserPosition({ latitude, longitude, accuracy });

        try {
          const response = await fetch("/api/attendance/mark", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              locationId: selectedLocation.id,
              latitude,
              longitude,
              accuracy,
              device: navigator.userAgent
            })
          });
          const payload = (await response.json()) as {
            record?: AttendanceRecord;
            message?: string;
            allowed?: boolean;
            error?: string;
          };

          if (!response.ok || !payload.record) {
            throw new Error(payload.error ?? "Attendance could not be recorded.");
          }

          setRecords((current) => [payload.record as AttendanceRecord, ...current]);
          setCheckState(payload.allowed ? "success" : "error");
          setCheckMessage(payload.message ?? "Attendance response received.");

          if (payload.allowed) {
            showNotice({
              tone: "success",
              title: "Attendance marked",
              message: payload.message ?? `You checked in successfully at ${selectedLocation.name}.`
            });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : "Attendance could not be recorded.";
          setCheckState("error");
          setCheckMessage(message);
          showNotice({
            tone: "error",
            title: "Attendance failed",
            message
          });
        }
      },
      () => {
        setCheckState("error");
        const message = "Location permission was denied or your position could not be read.";
        showNotice({
          tone: "error",
          title: "Location unavailable",
          message
        });
        setCheckMessage(message);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }

  async function addLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await fetch("/api/locations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: form.name || "New attendance location",
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          radius: Number(form.radius)
        })
      });
      const payload = (await response.json()) as { location?: Location; error?: string };

      if (!response.ok || !payload.location) {
        throw new Error(payload.error ?? "Location could not be created.");
      }

      setLocations((current) => [payload.location as Location, ...current]);
      setSelectedLocationId(payload.location.id);
      setForm({ name: "", latitude: "6.5244", longitude: "3.3792", radius: "120" });
      showNotice({
        tone: "success",
        title: "Location created",
        message: `${payload.location.name} is ready for attendance checks.`
      });
    } catch (error) {
      showNotice({
        tone: "error",
        title: "Location failed",
        message: error instanceof Error ? error.message : "Location could not be created."
      });
    }
  }

  function fillLocationFormFromCurrentGps() {
    if (!navigator.geolocation) {
      showNotice({
        tone: "error",
        title: "Location unavailable",
        message: "This browser does not support location access."
      });
      return;
    }

    showNotice({
      tone: "success",
      title: "Reading current GPS",
      message: "Allow location access so GeoAttend can use this position as the office geofence."
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((current) => ({
          ...current,
          name: current.name || "Office",
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
          radius: current.radius || "120"
        }));
        setUserPosition({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
        showNotice({
          tone: "success",
          title: "Office coordinates filled",
          message: `GPS accuracy is ${Math.round(position.coords.accuracy)}m. Review the radius, then add the geofence.`
        });
      },
      () => {
        showNotice({
          tone: "error",
          title: "Location unavailable",
          message: "Location permission was denied or your current position could not be read."
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }

  function exportCsv() {
    const header = "User,Location,Status,Latitude,Longitude,Accuracy,Distance,Timestamp,Device";
    const rows = records.map((record) =>
      [
        record.user,
        record.locationName,
        record.status,
        record.latitude.toFixed(6),
        record.longitude.toFixed(6),
        Math.round(record.accuracy),
        Math.round(record.distance),
        record.createdAt,
        `"${record.device.replaceAll('"', '""')}"`
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "geoattend-records.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!isSignedIn) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#f3f7f4] px-4 py-10">
        <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-md">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-lg bg-emerald-600 text-lg font-black text-white">
              GA
            </div>
            <div>
              <h1 className="text-2xl font-black text-balance">GeoAttend</h1>
              <p className="text-sm text-slate-500 text-pretty">Geofenced attendance for approved locations.</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                defaultValue="godwin@example.com"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="role" className="mb-2 block text-sm font-semibold text-slate-700">
                Demo role
              </label>
              <select
                id="role"
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => handleLogin()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/20"
            >
              <LogIn className="size-4" />
              Login
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f3f7f4] text-slate-950">
      <div className="grid min-h-dvh lg:grid-cols-[296px_1fr]">
        <Sidebar activeView={activeView} setActiveView={setActiveView} role={role} onLogout={() => setIsSignedIn(false)} />

        <section className="min-w-0">
          <Topbar role={role} attendanceWindow={attendanceWindow} />

          <div className="mx-auto max-w-[1640px] px-4 py-6 sm:px-8 lg:px-10">
            {notice && <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />}

            <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-3xl font-black text-balance">Good morning, Godwin</h1>
                <p className="mt-2 text-sm text-slate-600 text-pretty">Week of 15 Jun - 19 Jun 2026</p>
              </div>
              <button
                onClick={() => setActiveView("attendance")}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/20"
              >
                <Plus className="size-4" />
                Mark attendance
              </button>
            </div>

            <StatusWindow
              presentToday={presentToday}
              activeLocations={activeLocations}
              attendanceWindow={attendanceWindow}
            />

            {activeView === "dashboard" && (
              <Dashboard
                records={records}
                userRecords={userRecords}
                activeLocations={activeLocations}
                approvalRate={approvalRate}
                role={role}
                setActiveView={setActiveView}
              />
            )}

            {activeView === "attendance" && (
              <AttendancePanel
                locations={locations}
                selectedLocationId={selectedLocationId}
                setSelectedLocationId={setSelectedLocationId}
                selectedLocation={selectedLocation}
                checkState={checkState}
                checkMessage={checkMessage}
                distancePreview={distancePreview}
                userPosition={userPosition}
                onRefreshLocation={() => requestCurrentLocation()}
                markAttendance={markAttendance}
              />
            )}

            {activeView === "locations" && (
              <LocationsPanel
                locations={locations}
                form={form}
                setForm={setForm}
                addLocation={addLocation}
                fillFromCurrentGps={fillLocationFormFromCurrentGps}
                setLocations={setLocations}
                attendanceWindow={attendanceWindow}
                setAttendanceWindow={setAttendanceWindow}
                showNotice={showNotice}
              />
            )}

            {activeView === "records" && (
              <RecordsPanel records={records} locations={locations} exportCsv={exportCsv} />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Sidebar({
  activeView,
  setActiveView,
  role,
  onLogout
}: {
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  role: Role;
  onLogout: () => void;
}) {
  const userItems = [
    { id: "dashboard" as const, label: "Dashboard", icon: Home },
    { id: "attendance" as const, label: "Attendance", icon: MapPin },
    { id: "records" as const, label: "History", icon: CalendarDays }
  ];
  const adminItems = [
    { id: "locations" as const, label: "Locations", icon: Target },
    { id: "records" as const, label: "Reports", icon: BarChart3 }
  ];

  return (
    <aside className="sticky top-0 hidden h-dvh border-r border-slate-200 bg-white lg:flex lg:flex-col">
      <div className="border-b border-slate-100 px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-lg bg-emerald-600 text-sm font-black text-white">
            GA
          </div>
          <div>
            <p className="text-lg font-black">GeoAttend</p>
            <p className="text-[11px] font-medium text-slate-500">Geofence Attendance</p>
          </div>
        </div>
      </div>

      <div className="px-4 py-4">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
          <Search className="size-4" />
          Search platform...
        </div>
      </div>

      <nav className="flex-1 space-y-7 px-4">
        <NavGroup title="My Work" items={userItems} activeView={activeView} setActiveView={setActiveView} />
        {role === "admin" && (
          <NavGroup title="Team" items={adminItems} activeView={activeView} setActiveView={setActiveView} />
        )}
        <div>
          <p className="mb-3 px-2 text-[11px] font-bold uppercase text-slate-400">System</p>
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700">
            <HelpCircle className="size-5 text-slate-500" />
            Help & FAQ
          </button>
        </div>
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-600 text-sm font-black text-white">
            GA
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">Godwin Adegbehingbe</p>
            <p className="text-xs capitalize text-slate-500">{role}</p>
          </div>
          <button onClick={onLogout} aria-label="Logout" className="rounded-lg p-2 text-slate-500 hover:bg-white">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

function NavGroup({
  title,
  items,
  activeView,
  setActiveView
}: {
  title: string;
  items: { id: ActiveView; label: string; icon: typeof Home }[];
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
}) {
  return (
    <div>
      <p className="mb-3 px-2 text-[11px] font-bold uppercase text-slate-400">{title}</p>
      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-semibold",
                activeView === item.id
                  ? "bg-emerald-50 text-emerald-800"
                  : "text-slate-700 hover:bg-slate-50"
              )}
            >
              <Icon className="size-5" />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Topbar({ role, attendanceWindow }: { role: Role; attendanceWindow: AttendanceWindow }) {
  const windowOpen = isAttendanceWindowOpen(attendanceWindow);

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
      <div>
        <p className="text-xl font-black">Dashboard</p>
        <p className="text-sm text-slate-500">Your attendance at a glance</p>
      </div>
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "hidden items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold sm:inline-flex",
            windowOpen ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          )}
        >
          <span className={cn("size-2 rounded-full", windowOpen ? "bg-emerald-600" : "bg-red-500")} />
          {windowOpen ? "Window open" : "Window closed"}
        </span>
        <button aria-label="Toggle theme" className="rounded-lg border border-slate-200 p-3 text-slate-700">
          <Moon className="size-4" />
        </button>
        <button aria-label="Notifications" className="rounded-lg border border-slate-200 p-3 text-slate-700">
          <Bell className="size-4" />
        </button>
        <div className="flex size-11 items-center justify-center rounded-lg bg-emerald-600 text-sm font-black text-white">
          {role === "admin" ? "AD" : "GA"}
        </div>
      </div>
    </header>
  );
}

function StatusWindow({
  presentToday,
  activeLocations,
  attendanceWindow
}: {
  presentToday: boolean;
  activeLocations: number;
  attendanceWindow: AttendanceWindow;
}) {
  const windowOpen = isAttendanceWindowOpen(attendanceWindow);

  return (
    <section className="mb-5 rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-5">
          <div className="flex size-14 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            {presentToday || windowOpen ? <CheckCircle2 className="size-7 text-emerald-700" /> : <AlertTriangle className="size-7" />}
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Attendance window</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span className={cn("rounded-full px-3 py-1 font-bold", windowOpen ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
                {windowOpen ? (presentToday ? "Submitted today" : "Window open") : "Window closed"}
              </span>
              <span>{formatAttendanceWindow(attendanceWindow)}</span>
            </div>
          </div>
        </div>
        <p className="font-mono text-xl font-bold text-amber-700 tabular-nums">
          {activeLocations} active geofence{activeLocations === 1 ? "" : "s"}
        </p>
      </div>
    </section>
  );
}

function NoticeBanner({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  return (
    <section
      className={cn(
        "mb-5 flex flex-col gap-3 rounded-lg border p-4 shadow-md shadow-slate-200/70 sm:flex-row sm:items-center sm:justify-between",
        notice.tone === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-red-200 bg-red-50 text-red-900"
      )}
      role="status"
      aria-live="polite"
    >
      <div className="flex gap-3">
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg bg-white",
            notice.tone === "success" ? "text-emerald-700" : "text-red-600"
          )}
        >
          {notice.tone === "success" ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
        </div>
        <div>
          <p className="font-bold">{notice.title}</p>
          <p className="mt-1 text-sm text-pretty">{notice.message}</p>
        </div>
      </div>
      <button
        onClick={onDismiss}
        className="self-start rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-700 sm:self-center"
      >
        Dismiss
      </button>
    </section>
  );
}

function Dashboard({
  records,
  userRecords,
  activeLocations,
  approvalRate,
  role,
  setActiveView
}: {
  records: AttendanceRecord[];
  userRecords: AttendanceRecord[];
  activeLocations: number;
  approvalRate: number;
  role: Role;
  setActiveView: (view: ActiveView) => void;
}) {
  const submittedToday = userRecords.some(
    (record) =>
      record.status === "present" &&
      new Date(record.createdAt).toDateString() === new Date().toDateString()
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="My check-ins" value={userRecords.length} detail="Personal attendance records" icon={Clock3} tone="green" />
        <MetricCard label="Today status" value={submittedToday ? "Present" : "Pending"} detail="Latest verification result" icon={ShieldCheck} tone="blue" />
        <MetricCard label="Active locations" value={activeLocations} detail="Approved attendance areas" icon={Target} tone="amber" />
        <MetricCard label="Records" value={records.length} detail="Total submissions logged" icon={Trophy} tone="violet" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-bold text-balance">Team submission rate</h2>
            <p className="text-sm text-slate-500">Week of 15 Jun - 19 Jun 2026</p>
          </div>
          <div className="flex items-end gap-4">
            <p className="text-5xl font-black tabular-nums">{approvalRate}%</p>
            <p className="pb-2 text-sm text-slate-500">{records.filter((record) => record.status === "present").length} of {records.length} approved</p>
          </div>
          <div className="mt-5 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-emerald-700" style={{ width: `${approvalRate}%` }} />
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-bold text-balance">Quick actions</h2>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">MVP ready</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ActionButton icon={MapPin} label="Mark attendance" onClick={() => setActiveView("attendance")} />
            {role === "admin" && (
              <ActionButton icon={Target} label="Manage locations" onClick={() => setActiveView("locations")} />
            )}
            <ActionButton icon={CalendarDays} label="View history" onClick={() => setActiveView("records")} />
            <ActionButton icon={Download} label="Export reports" onClick={() => setActiveView("records")} />
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <RecentActivity records={records.slice(0, 4)} />
        <Leaderboard />
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof Home;
  tone: "green" | "blue" | "amber" | "violet";
}) {
  const tones = {
    green: "text-emerald-700",
    blue: "text-blue-600",
    amber: "text-amber-600",
    violet: "text-violet-600"
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
      <div className="flex items-start justify-between">
        <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
        <Icon className={cn("size-5", tones[tone])} />
      </div>
      <p className="mt-3 text-4xl font-black tabular-nums">{value}</p>
      <p className="mt-3 text-sm text-slate-500 text-pretty">{detail}</p>
    </section>
  );
}

function ActionButton({ icon: Icon, label, onClick }: { icon: typeof Home; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-left text-sm font-bold hover:bg-emerald-50 hover:text-emerald-800">
      <Icon className="size-5" />
      {label}
    </button>
  );
}

function AttendancePanel({
  locations,
  selectedLocationId,
  setSelectedLocationId,
  selectedLocation,
  checkState,
  checkMessage,
  distancePreview,
  userPosition,
  onRefreshLocation,
  markAttendance
}: {
  locations: Location[];
  selectedLocationId: string;
  setSelectedLocationId: (id: string) => void;
  selectedLocation?: Location;
  checkState: "idle" | "checking" | "success" | "error";
  checkMessage: string;
  distancePreview: string;
  userPosition: UserPosition | null;
  onRefreshLocation: () => void;
  markAttendance: () => void;
}) {
  const displayLocation = selectedLocation;

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
        <h2 className="text-xl font-black text-balance">Mark attendance</h2>
        <p className="mt-2 text-sm text-slate-500 text-pretty">Choose the office location, then verify your live GPS against the saved office geofence.</p>

        <div className="mt-6 space-y-4">
          <label htmlFor="location" className="block text-sm font-bold text-slate-700">
            Attendance location
          </label>
          <select
            id="location"
            value={selectedLocationId}
            onChange={(event) => setSelectedLocationId(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
          >
            {locations.filter((location) => location.active).map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>

          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase text-slate-500">Validation rules</p>
            <div className="mt-3 grid gap-3 text-sm text-slate-700">
              <div className="flex items-center justify-between">
                <span>Office source</span>
                <strong>Saved geofence</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>GPS accuracy</span>
                <strong className="font-mono tabular-nums">20m max</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Geofence radius</span>
                <strong className="font-mono tabular-nums">{distancePreview}</strong>
              </div>
            </div>
          </div>

          {userPosition && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-bold">Current GPS position</p>
              <p className="mt-1 font-mono text-xs tabular-nums">
                {userPosition.latitude.toFixed(6)}, {userPosition.longitude.toFixed(6)} - accuracy{" "}
                {Math.round(userPosition.accuracy)}m
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onRefreshLocation}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800"
          >
            <Target className="size-4" />
            Show my current location on map
          </button>

          <button
            onClick={markAttendance}
            disabled={checkState === "checking" || !selectedLocation}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/20 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            <MapPin className="size-4" />
            {checkState === "checking" ? "Checking GPS..." : "Verify and mark attendance"}
          </button>

          <div
            className={cn(
              "rounded-lg border p-4 text-sm font-medium",
              checkState === "success" && "border-emerald-200 bg-emerald-50 text-emerald-800",
              checkState === "error" && "border-red-200 bg-red-50 text-red-700",
              (checkState === "idle" || checkState === "checking") && "border-slate-200 bg-slate-50 text-slate-600"
            )}
          >
            {checkMessage}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
        <h2 className="text-xl font-black text-balance">Selected geofence</h2>
        {displayLocation && (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold">{displayLocation.name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {displayLocation.id === OFFICE_LOCATION_ID
                      ? "Saved office geofence"
                      : "Active attendance area"}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Active</span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <Coordinate label="Latitude" value={displayLocation.latitude.toFixed(6)} />
                <Coordinate label="Longitude" value={displayLocation.longitude.toFixed(6)} />
                <Coordinate label="Radius" value={`${displayLocation.radius}m`} />
              </div>
            </div>

            <GeofenceMap location={displayLocation} userPosition={userPosition} />
          </div>
        )}
      </section>
    </div>
  );
}

function GeofenceMap({ location, userPosition }: { location: Location; userPosition: UserPosition | null }) {
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;

    async function mountMap() {
      if (!mapElementRef.current) return;

      try {
        setMapError(null);
        const L = await import("leaflet");
        if (disposed || !mapElementRef.current) return;

        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const mapCenter: [number, number] = userPosition
          ? [userPosition.latitude, userPosition.longitude]
          : [location.latitude, location.longitude];
        const map = L.map(mapElementRef.current, {
          center: mapCenter,
          zoom: location.radius <= 120 ? 17 : 16,
          scrollWheelZoom: false
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19
        }).addTo(map);

        L.circle([location.latitude, location.longitude], {
          radius: location.radius,
          color: "#047857",
          fillColor: "#10b981",
          fillOpacity: 0.14,
          weight: 2
        }).addTo(map);

        L.circleMarker([location.latitude, location.longitude], {
          radius: 7,
          color: "#ffffff",
          fillColor: "#047857",
          fillOpacity: 1,
          weight: 3
        })
          .bindPopup(`${location.name}<br>${location.radius}m attendance radius`)
          .addTo(map);

        if (userPosition) {
          L.circleMarker([userPosition.latitude, userPosition.longitude], {
            radius: 9,
            color: "#ffffff",
            fillColor: "#2563eb",
            fillOpacity: 1,
            weight: 3
          })
            .bindPopup(`You are here<br>Accuracy ${Math.round(userPosition.accuracy)}m`)
            .addTo(map);

          L.circle([userPosition.latitude, userPosition.longitude], {
            radius: userPosition.accuracy,
            color: "#2563eb",
            fillColor: "#3b82f6",
            fillOpacity: 0.08,
            weight: 1
          }).addTo(map);

          const bounds = L.latLngBounds([
            [location.latitude, location.longitude],
            [userPosition.latitude, userPosition.longitude]
          ]);
          map.fitBounds(bounds.pad(0.2), {
            maxZoom: 17
          });
        }

        window.setTimeout(() => map.invalidateSize(), 150);
        mapRef.current = map;
      } catch {
        setMapError("OpenStreetMap could not load. Check your connection and refresh the map.");
      }
    }

    mountMap();

    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [location, userPosition]);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      {mapError && (
        <div className="border-b border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700" role="status">
          {mapError}
        </div>
      )}
      <div ref={mapElementRef} className="h-[360px] w-full" aria-label={`${location.name} OpenStreetMap geofence`} />
    </div>
  );
}

function Coordinate({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-white p-3">
      <p className="text-xs font-bold uppercase text-slate-400">{label}</p>
      <p className="mt-1 font-mono text-sm font-bold tabular-nums">{value}</p>
    </div>
  );
}

function LocationsPanel({
  locations,
  form,
  setForm,
  addLocation,
  fillFromCurrentGps,
  setLocations,
  attendanceWindow,
  setAttendanceWindow,
  showNotice
}: {
  locations: Location[];
  form: { name: string; latitude: string; longitude: string; radius: string };
  setForm: (form: { name: string; latitude: string; longitude: string; radius: string }) => void;
  addLocation: (event: FormEvent<HTMLFormElement>) => void;
  fillFromCurrentGps: () => void;
  setLocations: React.Dispatch<React.SetStateAction<Location[]>>;
  attendanceWindow: AttendanceWindow;
  setAttendanceWindow: (attendanceWindow: AttendanceWindow) => void;
  showNotice: (notice: Notice) => void;
}) {
  async function saveAttendanceWindow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await fetch("/api/attendance-window", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(attendanceWindow)
      });
      const payload = (await response.json()) as { attendanceWindow?: AttendanceWindow; error?: string };

      if (!response.ok || !payload.attendanceWindow) {
        throw new Error(payload.error ?? "Attendance window could not be saved.");
      }

      setAttendanceWindow(payload.attendanceWindow);
      showNotice({
        tone: "success",
        title: "Attendance window saved",
        message: `Attendance is now ${payload.attendanceWindow.active ? "limited to" : "not limited by"} ${formatAttendanceWindow(payload.attendanceWindow)}.`
      });
    } catch (error) {
      showNotice({
        tone: "error",
        title: "Window not saved",
        message: error instanceof Error ? error.message : "Attendance window could not be saved."
      });
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
        <h2 className="text-xl font-black text-balance">Create location</h2>
        <form onSubmit={addLocation} className="mt-5 space-y-4">
          <Field label="Location name" value={form.name} onChange={(name) => setForm({ ...form, name })} placeholder="Lekki Training Hall" />
          <button
            type="button"
            onClick={fillFromCurrentGps}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-800"
          >
            <Target className="size-4" />
            Use current GPS as office
          </button>
          <Field label="Latitude" value={form.latitude} onChange={(latitude) => setForm({ ...form, latitude })} />
          <Field label="Longitude" value={form.longitude} onChange={(longitude) => setForm({ ...form, longitude })} />
          <Field label="Radius in meters" value={form.radius} onChange={(radius) => setForm({ ...form, radius })} />
          <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/20">
            <Plus className="size-4" />
            Add geofence
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70 xl:col-start-1">
        <h2 className="text-xl font-black text-balance">Attendance window</h2>
        <p className="mt-2 text-sm text-slate-500 text-pretty">
          Set when users are allowed to mark attendance. The server rejects check-ins outside this window.
        </p>
        <form onSubmit={saveAttendanceWindow} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="window-start" className="mb-2 block text-sm font-bold text-slate-700">
                Start time
              </label>
              <input
                id="window-start"
                type="time"
                value={attendanceWindow.startTime}
                onChange={(event) => setAttendanceWindow({ ...attendanceWindow, startTime: event.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="window-end" className="mb-2 block text-sm font-bold text-slate-700">
                End time
              </label>
              <input
                id="window-end"
                type="time"
                value={attendanceWindow.endTime}
                onChange={(event) => setAttendanceWindow({ ...attendanceWindow, endTime: event.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="window-timezone" className="mb-2 block text-sm font-bold text-slate-700">
              Timezone
            </label>
            <select
              id="window-timezone"
              value={attendanceWindow.timezone}
              onChange={(event) => setAttendanceWindow({ ...attendanceWindow, timezone: event.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
            >
              <option value="Africa/Lagos">Africa/Lagos</option>
              <option value="UTC">UTC</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
            </select>
          </div>

          <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={attendanceWindow.active}
              onChange={(event) => setAttendanceWindow({ ...attendanceWindow, active: event.target.checked })}
              className="size-4"
            />
            Enforce attendance window
          </label>

          <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/20">
            <Clock3 className="size-4" />
            Save Window
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
        <h2 className="text-xl font-black text-balance">Attendance locations</h2>
        <div className="mt-5 space-y-3">
          {locations.map((location) => (
            <div key={location.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold">{location.name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {location.latitude}, {location.longitude} - {location.radius}m radius
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const nextActive = !location.active;
                    try {
                      const response = await fetch(`/api/locations/${location.id}`, {
                        method: "PATCH",
                        headers: {
                          "Content-Type": "application/json"
                        },
                        body: JSON.stringify({ active: nextActive })
                      });
                      const payload = (await response.json()) as { location?: Location; error?: string };

                      if (!response.ok || !payload.location) {
                        throw new Error(payload.error ?? "Location could not be updated.");
                      }

                      setLocations((current) =>
                        current.map((item) =>
                          item.id === location.id ? (payload.location as Location) : item
                        )
                      );
                    } catch {
                      setLocations((current) =>
                        current.map((item) =>
                          item.id === location.id ? { ...item, active: location.active } : item
                        )
                      );
                    }
                  }}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold",
                    location.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"
                  )}
                >
                  {location.active ? "Active" : "Inactive"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const id = label.toLowerCase().replaceAll(" ", "-");

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
      />
    </div>
  );
}

function RecordsPanel({
  records,
  locations,
  exportCsv
}: {
  records: AttendanceRecord[];
  locations: Location[];
  exportCsv: () => void;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-black text-balance">Attendance records</h2>
          <p className="mt-1 text-sm text-slate-500">{locations.length} locations configured</p>
        </div>
        <button onClick={exportCsv} className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white">
          <Download className="size-4" />
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-separate border-spacing-y-2 text-left text-sm">
          <thead>
            <tr className="text-xs uppercase text-slate-400">
              <th className="px-4 py-2">User</th>
              <th className="px-4 py-2">Location</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Accuracy</th>
              <th className="px-4 py-2">Distance</th>
              <th className="px-4 py-2">Time</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id} className="bg-slate-50">
                <td className="rounded-l-lg px-4 py-4 font-bold">{record.user}</td>
                <td className="px-4 py-4 text-slate-600">{record.locationName}</td>
                <td className="px-4 py-4">
                  <StatusPill status={record.status} />
                </td>
                <td className="px-4 py-4 font-mono tabular-nums">{Math.round(record.accuracy)}m</td>
                <td className="px-4 py-4 font-mono tabular-nums">{Math.round(record.distance)}m</td>
                <td className="rounded-r-lg px-4 py-4 text-slate-600">{formatTime(record.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: AttendanceRecord["status"] }) {
  const label = {
    present: "Approved",
    rejected_accuracy: "Poor GPS",
    rejected_distance: "Outside",
    rejected_window: "Closed",
    duplicate: "Duplicate"
  }[status];

  return (
    <span
      className={cn(
        "rounded-full px-3 py-1 text-xs font-bold",
        status === "present" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
      )}
    >
      {label}
    </span>
  );
}

function RecentActivity({ records }: { records: AttendanceRecord[] }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-bold text-balance">Recent activity</h2>
        <span className="text-sm font-bold text-emerald-700">View all</span>
      </div>
      <div className="space-y-3">
        {records.map((record) => (
          <div key={record.id} className="flex items-center gap-4 rounded-lg bg-slate-50 p-4">
            <div className="flex size-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-700">
              <MapPin className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{record.locationName}</p>
              <p className="truncate text-sm text-slate-500">{record.user}</p>
            </div>
            <p className="font-mono text-sm font-bold tabular-nums">{Math.round(record.distance)}m</p>
            <StatusPill status={record.status} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Leaderboard() {
  const people = [
    { name: "Godwin Adegbehingbe", initials: "GA", count: 12, color: "bg-emerald-600" },
    { name: "Adedoyin Akinpelu", initials: "AA", count: 10, color: "bg-red-500" },
    { name: "Adetokunbo Adeyanju", initials: "AA", count: 8, color: "bg-cyan-500" }
  ];

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/70">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-bold text-balance">
          <Trophy className="size-5 text-amber-500" />
          Attendance leaderboard
        </h2>
        <span className="text-sm font-bold text-emerald-700">Full view</span>
      </div>
      <div className="space-y-3">
        {people.map((person, index) => (
          <div key={person.name} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="w-6 text-center font-mono font-bold text-amber-600 tabular-nums">{index + 1}</span>
            <span className={cn("flex size-9 items-center justify-center rounded-full text-xs font-black text-white", person.color)}>
              {person.initials}
            </span>
            <span className="min-w-0 flex-1 truncate font-bold">{person.name}</span>
            <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">{person.count}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
