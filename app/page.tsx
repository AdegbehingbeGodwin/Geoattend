"use client";

import Link from "next/link";
import { CSSProperties, useEffect } from "react";

const steps = [
  ["01", "Set your place", "Choose the office, class, training hall, or event venue where attendance is allowed."],
  ["02", "Open the window", "Decide when people can mark attendance, so late or early attempts are handled clearly."],
  ["03", "Review the record", "See who was present and export attendance when needed."]
];

function revealStyle(index: number): CSSProperties {
  return { "--index": index } as CSSProperties;
}

export default function LandingPage() {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-visible", "true");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="minimal-page min-h-dvh overflow-x-clip">
      <div className="minimal-texture" aria-hidden="true" />

      <header className="minimal-nav">
        <nav className="minimal-container flex items-center justify-between py-4">
          <Link href="/" className="minimal-brand">
            <GeoAttendLogo />
            <span>
              <span className="block text-sm font-semibold">GeoAttend</span>
              <span className="block text-xs text-[var(--minimal-muted)]">Attendance people can trust</span>
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm font-medium text-[var(--minimal-muted)] md:flex">
            <a href="#how">How it works</a>
            <a href="#pilot">Pilot</a>
          </div>

          <Link href="/app" className="minimal-button">
            Open demo
          </Link>
        </nav>
      </header>

      <section className="minimal-container grid gap-12 py-24 lg:grid-cols-[1.02fr_0.98fr] lg:py-32">
        <div data-reveal className="flex flex-col justify-center">
          <p className="minimal-tag">No paper sheets. No proxy attendance.</p>
          <h1 className="minimal-hero mt-7 max-w-4xl">Know who was really present.</h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-[var(--minimal-muted)]">
            GeoAttend helps schools, churches, NGOs, training centers, and teams confirm attendance only when people are at the approved place.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/app" className="minimal-button minimal-button-large">
              Try GeoAttend
            </Link>
            <a href="#how" className="minimal-button-secondary">
              See how it works
            </a>
          </div>
        </div>

        <AttendancePanel />
      </section>

      <section id="how" className="minimal-section">
        <div className="minimal-container">
          <div data-reveal className="max-w-3xl">
            <p className="minimal-kicker">How it works</p>
            <h2 className="minimal-heading mt-4">A calm attendance flow in three steps.</h2>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {steps.map(([number, title, text], index) => (
              <article key={title} data-reveal style={revealStyle(index)} className="minimal-card">
                <p className="minimal-number">{number}</p>
                <h3 className="mt-8 text-xl font-semibold tracking-[-0.02em]">{title}</h3>
                <p className="mt-4 text-sm leading-6 text-[var(--minimal-muted)]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="pilot" className="minimal-section minimal-section-line">
        <div className="minimal-container grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div data-reveal className="minimal-ink-card">
            <p className="minimal-kicker minimal-kicker-light">Built for everyday organizations</p>
            <h2 className="minimal-heading mt-4 text-white">Useful from the first pilot.</h2>
            <p className="mt-6 leading-7 text-[#d8d4cc]">
              Start with one office, one class, or one event. Set the rules, ask people to sign in on site, and review the record after.
            </p>
          </div>

          <div data-reveal className="minimal-cta">
            <div>
              <p className="minimal-kicker">Try it now</p>
              <h2 className="minimal-heading mt-4">Set your office and test the flow.</h2>
              <p className="mt-5 max-w-xl leading-7 text-[var(--minimal-muted)]">
                Use the demo with your current office location and see how the attendance check feels before rolling it out.
              </p>
            </div>
            <Link href="/app" className="minimal-button minimal-button-large">
              Open GeoAttend
            </Link>
          </div>
        </div>
      </section>

      <footer className="minimal-footer">
        <div className="minimal-container flex flex-col gap-4 py-6 text-sm text-[var(--minimal-muted)] md:flex-row md:items-center md:justify-between">
          <p>GeoAttend. Attendance people can trust.</p>
          <div className="flex gap-5">
            <a href="#how">How it works</a>
            <a href="#pilot">Pilot</a>
          </div>
        </div>
      </footer>
    </main>
  );
}

function GeoAttendLogo() {
  return (
    <span className="minimal-logo" aria-hidden="true">
      <svg viewBox="0 0 64 64" role="img">
        <path
          className="minimal-logo-pin"
          d="M32 4C20.9 4 12 12.8 12 23.7c0 14.6 20 36.3 20 36.3s20-21.7 20-36.3C52 12.8 43.1 4 32 4Zm0 30.4c-6 0-10.8-4.8-10.8-10.7S26 13 32 13s10.8 4.8 10.8 10.7S38 34.4 32 34.4Z"
        />
        <path
          className="minimal-logo-person"
          d="M20.8 43V28.5c0-3.1 2.4-5.4 5.3-5.4 2.1 0 3.8 1.1 4.7 2.9l4.2 7.6 11.4-14.3"
        />
        <circle className="minimal-logo-head" cx="29.2" cy="16.9" r="4.7" />
      </svg>
    </span>
  );
}

function AttendancePanel() {
  return (
    <aside data-reveal className="minimal-window">
      <div className="minimal-window-bar">
        <span />
        <span />
        <span />
      </div>

      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-5">
          <div>
            <p className="minimal-kicker">Today</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em]">Main Office</h2>
          </div>
          <span className="minimal-status">Open</span>
        </div>

        <div className="mt-8 minimal-status-card">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--minimal-muted)]">Attendance status</p>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-3xl font-semibold tracking-[-0.03em]">Ready to submit</p>
              <p className="mt-2 text-sm leading-6 text-[var(--minimal-muted)]">You are at the approved office location.</p>
            </div>
            <div className="minimal-check" aria-hidden="true">
              <span />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <MiniPanel label="Place" value="Approved" />
          <MiniPanel label="Time" value="Open now" />
          <MiniPanel label="Record" value="Ready" />
        </div>

        <button className="minimal-submit mt-4">Mark attendance</button>
      </div>
    </aside>
  );
}

function MiniPanel({ label, value }: { label: string; value: string }) {
  return (
    <div className="minimal-mini">
      <p>{label}</p>
      <strong>{value}</strong>
    </div>
  );
}
