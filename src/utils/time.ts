const TZ = "America/Chicago";

export function formatGameTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function formatGameDayHeading(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const sameDay = (a: Date, b: Date) =>
    a.toLocaleDateString("en-US", { timeZone: TZ }) ===
    b.toLocaleDateString("en-US", { timeZone: TZ });
  if (sameDay(d, today)) return "Today";
  if (sameDay(d, tomorrow)) return "Tomorrow";
  return d.toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export function gameDayKey(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
}

export function formatGameDateTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const isToday =
    d.toLocaleDateString("en-US", { timeZone: TZ }) ===
    today.toLocaleDateString("en-US", { timeZone: TZ });
  const timeStr = d.toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  if (isToday) return `Today, ${timeStr}`;
  return d.toLocaleString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
