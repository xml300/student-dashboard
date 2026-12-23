import React, { useState, useMemo, useEffect } from "react";
import Link from "@/components/Link";
import {
  Calendar,
  List,
  ChevronLeft,
  ChevronRight,
  Search,
  CalendarDays,
  Clock,
  GraduationCap,
  ArrowRight,
} from "lucide-react";
import type { ScheduleEvent } from "@attendiq/shared";
import Pagination from "@/components/Pagination";
import {
  SectionHeader,
  StatusBadge,
  EmptyState,
} from "@/components/CivicPrimitives";
import { useSlotRegistry } from "@/hooks/useSlots";

interface LecturerScheduleClientProps {
  initialEvents: ScheduleEvent[];
  isAdmin: boolean;
}

const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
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
const AGENDA_PAGE_SIZE = 12;

export default function LecturerScheduleClient({
  initialEvents,
  isAdmin,
}: LecturerScheduleClientProps) {
  const { isEnabled } = useSlotRegistry();
  const hasAttendance = isEnabled("attendance");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [filterCourse, setFilterCourse] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const courseCodes = useMemo(
    () => [
      "all",
      ...Array.from(
        new Set(initialEvents.map((e) => e.courseCode).filter(Boolean))
      ).sort(),
    ],
    [initialEvents]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialEvents.filter((event) => {
      const courseMatch =
        filterCourse === "all" || event.courseCode === filterCourse;
      const queryMatch =
        !q ||
        event.title?.toLowerCase().includes(q) ||
        event.courseCode?.toLowerCase().includes(q) ||
        event.location?.toLowerCase().includes(q);
      return courseMatch && queryMatch;
    });
  }, [initialEvents, filterCourse, searchQuery]);

  const sortedEventsForList = useMemo(() => {
    return [...filteredEvents].sort((a, b) => {
      const ta = new Date(`${a.date}T${a.startTime || "00:00"}`).getTime() || 0;
      const tb = new Date(`${b.date}T${b.startTime || "00:00"}`).getTime() || 0;
      return tb - ta;
    });
  }, [filteredEvents]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterCourse, searchQuery]);

  const totalAgendaPages = Math.max(
    1,
    Math.ceil(sortedEventsForList.length / AGENDA_PAGE_SIZE)
  );
  const safeAgendaPage = Math.min(currentPage, totalAgendaPages);
  const paginatedEvents = sortedEventsForList.slice(
    (safeAgendaPage - 1) * AGENDA_PAGE_SIZE,
    safeAgendaPage * AGENDA_PAGE_SIZE
  );

  const today = new Date();
  const daysInCurrentMonth = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + 1,
    0
  ).getDate();
  const firstDayOfMonth = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth(),
    1
  ).getDay();

  const makeDayKey = (day: number) =>
    `${currentMonth.getFullYear()}-${String(
      currentMonth.getMonth() + 1
    ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const getEventsForDay = (day: number) => {
    const dateString = makeDayKey(day);
    return filteredEvents.filter((event) => event.date === dateString);
  };

  const selectedDayEvents = useMemo(() => {
    if (!selectedDayKey) return [];
    return filteredEvents.filter((event) => event.date === selectedDayKey);
  }, [filteredEvents, selectedDayKey]);

  const formatTimeWindow = (event: ScheduleEvent) => {
    if (!event.startTime && !event.endTime) return "Time TBA";
    if (event.startTime && event.endTime) {
      return `${event.startTime} – ${event.endTime} UTC`;
    }
    return `${event.startTime || event.endTime} UTC`;
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Admin · Academic Calendar" : "Staff Portal · Teaching Timetable"}
        title={isAdmin ? "Campus Master Schedule" : "My Teaching Schedule"}
        subtitle={
          isAdmin
            ? "All scheduled and recorded lecture sessions across every department and course."
            : "Lectures and attendance windows scoped strictly to your assigned courses."
        }
      />

      {/* Controls Bar */}
      <div className="ledger-surface p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          <div
            role="group"
            aria-label="Schedule view mode"
            className="w-full grid grid-cols-2 sm:w-auto sm:inline-flex items-center p-1 rounded-[6px] bg-surface-muted border border-border"
          >
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] flex items-center justify-center gap-1.5 text-xs font-medium ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                viewMode === "list"
                  ? "bg-surface text-foreground border border-border"
                  : "text-muted-foreground hover:text-foreground border border-transparent"
              }`}
            >
              <List className="h-4 w-4" />
              Agenda
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "calendar"}
              onClick={() => setViewMode("calendar")}
              className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-[4px] flex items-center justify-center gap-1.5 text-xs font-medium ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                viewMode === "calendar"
                  ? "bg-surface text-foreground border border-border"
                  : "text-muted-foreground hover:text-foreground border border-transparent"
              }`}
            >
              <Calendar className="h-4 w-4" />
              Month
            </button>
          </div>

          {courseCodes.length > 1 && (
            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              aria-label="Filter by course"
              className="admin-input w-full sm:w-auto sm:min-w-[140px] font-mono-tabular"
            >
              {courseCodes.map((code) => (
                <option key={code} value={code}>
                  {code === "all" ? "All Courses" : code}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
          <input
            type="search"
            aria-label="Search scheduled courses or sessions"
            placeholder="Search course or session..."
            className="admin-input pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Empty State */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={<CalendarDays />}
          title="No lecture sessions found"
          description={
            isAdmin
              ? "Try adjusting your filter or initiating a session from a course workspace."
              : "No sessions are currently scheduled for your assigned courses."
          }
        />
      ) : viewMode === "list" ? (
        /* Agenda / List View */
        <div className="space-y-4">
          <div className="ledger-surface divide-y divide-border overflow-hidden">
            {paginatedEvents.map((event) => {
              const d = event.date ? new Date(`${event.date}T00:00:00`) : null;
              const dateLabel =
                d && !Number.isNaN(d.getTime())
                  ? d.toLocaleDateString("en-US", {
                      weekday: "short",
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "Date TBA";
              return (
                <div
                  key={event.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {event.courseCode && (
                        <span className="font-mono-tabular text-[11px] font-medium text-primary px-2 py-0.5 rounded-[4px] bg-primary-soft border border-primary/20">
                          {event.courseCode}
                        </span>
                      )}
                      <StatusBadge status={event.type || "scheduled"} size="sm" />
                    </div>
                    <h2 className="font-display text-lg font-medium text-foreground truncate">
                      {event.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground font-mono-tabular">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {dateLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTimeWindow(event)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <GraduationCap className="h-3.5 w-3.5" />
                        Session #{event.id}
                      </span>
                    </div>
                  </div>

                  {hasAttendance && event.courseCode && (
                    <Link
                      href={`/admin/courses/${encodeURIComponent(event.courseCode)}/sessions/${event.id}`}
                      className="btn-secondary min-h-[44px] self-start sm:self-center text-xs shrink-0"
                    >
                      View session
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>

          {totalAgendaPages > 1 && (
            <Pagination
              currentPage={safeAgendaPage}
              totalPages={totalAgendaPages}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      ) : (
        /* Month Calendar View */
        <div className="space-y-4">
          <div className="ledger-surface overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 flex justify-between items-center border-b border-border bg-surface-muted/40">
              <button
                type="button"
                onClick={() => {
                  setSelectedDayKey(null);
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1)
                  );
                }}
                className="h-11 w-11 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-3">
                <h2 className="font-display font-medium text-lg text-foreground">
                  {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDayKey(null);
                    setCurrentMonth(new Date());
                  }}
                  className="btn-secondary min-h-[44px] sm:min-h-[36px] px-2.5 text-xs hidden sm:inline-flex"
                >
                  Today
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedDayKey(null);
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1)
                  );
                }}
                className="h-11 w-11 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 border-b border-border bg-surface-muted">
              {DAYS_SHORT.map((day) => (
                <div
                  key={day}
                  className="py-2 text-center text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {Array.from({ length: firstDayOfMonth }, (_, i) => (
                <div
                  key={`empty-${i}`}
                  className="min-h-[56px] md:min-h-[96px] p-1.5 md:p-2 border-r border-b border-border bg-surface-muted/30"
                />
              ))}
              {Array.from({ length: daysInCurrentMonth }, (_, dayIdx) => {
                const dayNumber = dayIdx + 1;
                const dayKey = makeDayKey(dayNumber);
                const eventsOnDay = getEventsForDay(dayNumber);
                const isSelected = selectedDayKey === dayKey;
                const isToday =
                  dayNumber === today.getDate() &&
                  currentMonth.getMonth() === today.getMonth() &&
                  currentMonth.getFullYear() === today.getFullYear();

                return (
                  <div
                    key={`day-${dayNumber}`}
                    className={`min-h-[56px] md:min-h-[96px] p-1.5 md:p-2 border-r border-b border-border ledger-motion ${
                      isSelected
                        ? "bg-primary-soft/45"
                        : "bg-surface hover:bg-surface-muted/30"
                    }`}
                  >
                    {/* Mobile compact clickable day button */}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedDayKey(isSelected ? null : dayKey)
                      }
                      aria-pressed={isSelected}
                      aria-label={`${dayKey}, ${eventsOnDay.length} sessions`}
                      className="md:hidden w-full h-full min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-[4px] cursor-pointer"
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[4px] font-mono-tabular text-xs font-medium ${
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : isSelected
                              ? "text-primary font-semibold"
                              : "text-foreground"
                        }`}
                      >
                        {dayNumber}
                      </span>
                      {eventsOnDay.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-tabular text-primary">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          {eventsOnDay.length}
                        </span>
                      )}
                    </button>

                    {/* Desktop day cell */}
                    <div className="hidden md:block">
                      <button
                        type="button"
                        onClick={() =>
                          eventsOnDay.length > 0 &&
                          setSelectedDayKey(isSelected ? null : dayKey)
                        }
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[4px] font-mono-tabular text-xs font-medium mb-1 ${
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : isSelected
                              ? "bg-primary-soft text-primary"
                              : "text-muted-foreground"
                        } ${eventsOnDay.length > 0 ? "cursor-pointer hover:text-foreground" : "cursor-default"}`}
                      >
                        {dayNumber}
                      </button>
                      <div className="space-y-1">
                        {eventsOnDay.slice(0, 2).map((event) =>
                          hasAttendance && event.courseCode ? (
                            <Link
                              key={event.id}
                              href={`/admin/courses/${encodeURIComponent(event.courseCode)}/sessions/${event.id}`}
                              className="block text-[11px] font-mono-tabular bg-primary-soft text-primary border border-primary/20 px-1.5 py-0.5 rounded-[4px] truncate hover:bg-primary/15"
                              title={`${event.courseCode} — ${event.title} (${event.startTime})`}
                            >
                              {event.courseCode || event.title}
                            </Link>
                          ) : (
                            <span
                              key={event.id}
                              className="block text-[11px] font-mono-tabular bg-primary-soft text-primary border border-primary/20 px-1.5 py-0.5 rounded-[4px] truncate"
                              title={`${event.courseCode} — ${event.title} (${event.startTime})`}
                            >
                              {event.courseCode || event.title}
                            </span>
                          )
                        )}
                        {eventsOnDay.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedDayKey(isSelected ? null : dayKey)
                            }
                            className="text-[10px] font-mono-tabular text-primary hover:underline pl-1 cursor-pointer"
                          >
                            {isSelected
                              ? "Hide list"
                              : `+${eventsOnDay.length - 2} more`}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {selectedDayKey && (
            <section className="ledger-surface overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-surface-muted/50 flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-medium text-foreground">
                  Sessions on {selectedDayKey} ({selectedDayEvents.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedDayKey(null)}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Close
                </button>
              </div>
              {selectedDayEvents.length === 0 ? (
                <p className="p-4 text-xs text-muted-foreground">
                  No lecture sessions scheduled for this date.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {selectedDayEvents.map((event) => (
                    <li
                      key={event.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {event.courseCode && (
                            <span className="font-mono-tabular text-[11px] font-medium text-primary px-1.5 py-0.5 rounded-[4px] bg-primary-soft border border-primary/20">
                              {event.courseCode}
                            </span>
                          )}
                          <StatusBadge
                            status={event.type || "scheduled"}
                            size="sm"
                          />
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          {event.title}
                        </p>
                        <p className="font-mono-tabular text-xs text-muted-foreground">
                          {formatTimeWindow(event)} · Session #{event.id}
                        </p>
                      </div>
                      {hasAttendance && event.courseCode && (
                        <Link
                          href={`/admin/courses/${encodeURIComponent(event.courseCode)}/sessions/${event.id}`}
                          className="btn-secondary min-h-[40px] text-xs self-start sm:self-center shrink-0"
                        >
                          View session
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
