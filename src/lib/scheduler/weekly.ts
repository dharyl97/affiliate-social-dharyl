export const WEEKDAYS = [
  { id: 1, label: "Monday" },
  { id: 2, label: "Tuesday" },
  { id: 3, label: "Wednesday" },
  { id: 4, label: "Thursday" },
  { id: 5, label: "Friday" },
  { id: 6, label: "Saturday" },
  { id: 0, label: "Sunday" },
] as const;

export const DEFAULT_BATCH_TIMES = ["07:00", "13:00", "21:00"];
export const DEFAULT_STAGGER_HOURS = 2;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export type PlannedSchedule = {
  scheduledAt: string;
  groupIds: string[];
  publishPage: boolean;
};

function manilaParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    weekday: WEEKDAY_INDEX[get("weekday")] ?? 0,
  };
}

export function manilaWeekday(iso: string) {
  return manilaParts(new Date(iso)).weekday;
}

export function manilaTime(iso: string) {
  const parts = manilaParts(new Date(iso));
  return `${parts.hour}:${parts.minute}`;
}

export function weekdayLabel(weekday: number) {
  return WEEKDAYS.find((day) => day.id === weekday)?.label ?? "Day";
}

function manilaDateTimeToIso(year: string, month: string, day: string, time: string) {
  return new Date(`${year}-${month}-${day}T${time}:00+08:00`).toISOString();
}

function addManilaDays(year: string, month: string, day: string, days: number) {
  const utc = new Date(`${year}-${month}-${day}T00:00:00+08:00`);
  utc.setUTCDate(utc.getUTCDate() + days);
  return manilaParts(utc);
}

export function nextManilaOccurrence(weekday: number, time: string, from = new Date()) {
  const start = manilaParts(from);
  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = addManilaDays(start.year, start.month, start.day, offset);
    if (candidate.weekday !== weekday) continue;
    const iso = manilaDateTimeToIso(candidate.year, candidate.month, candidate.day, time);
    if (new Date(iso).getTime() > from.getTime()) return iso;
  }
  const fallback = addManilaDays(start.year, start.month, start.day, 7);
  return manilaDateTimeToIso(fallback.year, fallback.month, fallback.day, time);
}

export function addHoursIso(iso: string, hours: number) {
  return new Date(new Date(iso).getTime() + hours * 60 * 60 * 1000).toISOString();
}

export function manilaDayRange(iso: string) {
  const parts = manilaParts(new Date(iso));
  const start = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00+08:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function splitEvenly<T>(items: T[], parts: number) {
  const buckets = Array.from({ length: Math.max(parts, 1) }, () => [] as T[]);
  items.forEach((item, index) => {
    buckets[index % buckets.length].push(item);
  });
  return buckets;
}

export function splitHalf<T>(items: T[]) {
  const midpoint = Math.ceil(items.length / 2);
  return [items.slice(0, midpoint), items.slice(midpoint)] as const;
}

export function planWeeklySchedules(params: {
  weekdays: number[];
  batchTimes: string[];
  groupIds: string[];
  staggerHours: number;
  from?: Date;
}) {
  const weekdays = [...new Set(params.weekdays)].sort((a, b) => a - b);
  const batchTimes = [...new Set(params.batchTimes)].sort();
  const planned: PlannedSchedule[] = [];

  for (const weekday of weekdays) {
    if (params.groupIds.length === 0) {
      planned.push({
        scheduledAt: nextManilaOccurrence(weekday, batchTimes[0], params.from),
        groupIds: [],
        publishPage: true,
      });
      continue;
    }

    const batches = splitEvenly(params.groupIds, batchTimes.length);
    const daySlots: PlannedSchedule[] = [];

    batchTimes.forEach((time, index) => {
      const batchGroups = batches[index] ?? [];
      if (batchGroups.length === 0) return;
      const firstAt = nextManilaOccurrence(weekday, time, params.from);
      const waves = params.staggerHours > 0 ? splitHalf(batchGroups) : [batchGroups, [] as string[]];

      if (waves[0].length > 0) {
        daySlots.push({ scheduledAt: firstAt, groupIds: waves[0], publishPage: false });
      }
      if (waves[1].length > 0) {
        daySlots.push({
          scheduledAt: addHoursIso(firstAt, params.staggerHours),
          groupIds: waves[1],
          publishPage: false,
        });
      }
    });

    const byDay = new Map<string, PlannedSchedule[]>();
    for (const slot of daySlots) {
      const dayKey = manilaDayRange(slot.scheduledAt).start;
      const current = byDay.get(dayKey) ?? [];
      current.push(slot);
      byDay.set(dayKey, current);
    }
    for (const slots of byDay.values()) {
      slots.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
      if (slots[0]) slots[0].publishPage = true;
      planned.push(...slots);
    }
  }

  return planned;
}
