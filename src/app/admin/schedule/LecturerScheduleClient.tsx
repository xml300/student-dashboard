"use client";
import React, { useState } from "react";
import {
  CalendarIcon,
  ListBulletIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  CalendarDaysIcon,
  ClockIcon,
  MapPinIcon,
  AcademicCapIcon,
} from "@heroicons/react/24/outline";
import { ScheduleEvent } from "@/types/data";

interface LecturerScheduleClientProps {
  initialEvents: ScheduleEvent[];
}

const LecturerScheduleClient: React.FC<LecturerScheduleClientProps> = ({ initialEvents }) => {
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [filterType, setFilterType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [scheduleEvents] = useState<ScheduleEvent[]>(initialEvents);

  const eventTypes = [
    "all",
    ...Array.from(new Set(scheduleEvents.map((e) => e.type?.toLowerCase()).filter(Boolean))),
  ] as string[];

  const filteredEvents = scheduleEvents.filter((event) => {
    const typeFilter = filterType === "all" || event.type?.toLowerCase() === filterType;
    const q = searchQuery.trim().toLowerCase();
    const searchFilter =
      !q ||
      event.title?.toLowerCase().includes(q) ||
      (event.location && event.location.toLowerCase().includes(q)) ||
      (event.courseCode && event.courseCode.toLowerCase().includes(q));
    return typeFilter && searchFilter;
  });

  const getDaysInMonth = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  const getFirstDayOfMonth = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), 1).getDay();

  const prevMonth = () =>
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));

  const nextMonth = () =>
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));

  const goToday = () => setCurrentMonth(new Date());

  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const today = new Date();
  const daysInCurrentMonth = getDaysInMonth(currentMonth);
  const firstDayOfMonth = getFirstDayOfMonth(currentMonth);
  const currentMonthEvents = filteredEvents.filter((event) => {
    const d = new Date(event.date);
    return (
      d.getMonth() === currentMonth.getMonth() &&
      d.getFullYear() === currentMonth.getFullYear()
    );
  });

  const getEventsForDay = (day: number) => {
    const dateString = `${currentMonth.getFullYear()}-${String(
      currentMonth.getMonth() + 1
    ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return currentMonthEvents.filter((event) => event.date === dateString);
  };

  const sortedEventsForList = [...filteredEvents].sort(
    (a, b) =>
      new Date(a.date + "T" + a.startTime).getTime() -
      new Date(b.date + "T" + b.startTime).getTime()
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Schedule
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            View upcoming lectures, lab sessions, and office hours.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
          <input
            type="text"
            placeholder="Search course, title, or room..."
            className="admin-input pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* View Toggle & Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="inline-flex items-center p-1 rounded-lg bg-surface-subtle border border-border-color self-start">
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 text-xs font-medium transition-all cursor-pointer ${
              viewMode === "calendar"
                ? "bg-card-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarIcon className="h-4 w-4" />
            Calendar
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 text-xs font-medium transition-all cursor-pointer ${
              viewMode === "list"
                ? "bg-card-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ListBulletIcon className="h-4 w-4" />
            List
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {eventTypes.length > 1 && (
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="admin-input w-auto capitalize"
            >
              {eventTypes.map((t) => (
                <option key={t} value={t}>
                  {t === "all" ? "All Types" : t}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={goToday}
            className="btn-secondary text-xs py-2 px-3"
          >
            Today
          </button>
        </div>
      </div>

      {/* Calendar View */}
      {viewMode === "calendar" && (
        <div className="admin-card overflow-hidden">
          <div className="px-5 py-4 flex justify-between items-center border-b border-border-color">
            <button
              type="button"
              onClick={prevMonth}
              className="p-2 rounded-lg hover:bg-surface-subtle text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
            <h2 className="font-display font-semibold text-lg text-foreground">
              {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              className="p-2 rounded-lg hover:bg-surface-subtle text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRightIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-7 border-b border-border-color bg-surface-subtle/50">
            {daysOfWeek.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: firstDayOfMonth }, (_, i) => (
              <div
                key={`empty-${i}`}
                className="min-h-[108px] p-2.5 border-r border-b border-border-color bg-surface-subtle/25"
              />
            ))}
            {Array.from({ length: daysInCurrentMonth }, (_, day) => {
              const dayNumber = day + 1;
              const eventsOnDay = getEventsForDay(dayNumber);
              const isToday =
                dayNumber === today.getDate() &&
                currentMonth.getMonth() === today.getMonth() &&
                currentMonth.getFullYear() === today.getFullYear();

              return (
                <div
                  key={`day-${dayNumber}`}
                  className="min-h-[108px] p-2.5 border-r border-b border-border-color hover:bg-surface-subtle/30 transition-colors"
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-mono font-semibold ${
                        isToday
                          ? "bg-primary-accent text-white"
                          : "text-foreground/80"
                      }`}
                    >
                      {dayNumber}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {eventsOnDay.slice(0, 2).map((event) => (
                      <div
                        key={event.id}
                        className="text-[11px] bg-primary-accent/10 text-primary-accent px-2 py-0.5 rounded-md truncate font-medium"
                        title={`${event.title} (${event.startTime} - ${event.endTime})`}
                      >
                        {event.title}
                      </div>
                    ))}
                    {eventsOnDay.length > 2 && (
                      <div className="text-[11px] text-muted-foreground pl-1">
                        +{eventsOnDay.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List View */}
      {viewMode === "list" && (
        <div className="space-y-4">
          {sortedEventsForList.length > 0 ? (
            sortedEventsForList.map((event) => (
              <div key={event.id} className="admin-card p-5 hover:border-primary-accent/40 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-semibold text-base text-foreground">{event.title}</h3>
                    {event.type && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-primary-accent/10 text-primary-accent text-xs font-medium capitalize">
                        {event.type}
                      </span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-border-color text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <CalendarDaysIcon className="h-4 w-4 shrink-0" />
                    <span className="font-mono text-foreground">
                      {new Date(event.date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <ClockIcon className="h-4 w-4 shrink-0" />
                    <span className="font-mono text-foreground">
                      {event.startTime} – {event.endTime}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPinIcon className="h-4 w-4 shrink-0" />
                    <span className="text-foreground">{event.location || "TBA"}</span>
                  </div>
                  {event.courseCode && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <AcademicCapIcon className="h-4 w-4 shrink-0" />
                      <span className="font-mono text-foreground">{event.courseCode}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="admin-card p-10 text-center text-sm text-muted-foreground">
              No scheduled sessions found matching your filter.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LecturerScheduleClient;
