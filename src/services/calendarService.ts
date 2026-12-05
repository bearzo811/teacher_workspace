import {findNextTermSchoolDay} from '@/lib/next-term-school-day';
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { calendarDayOverrides, calendarEvents, homework, terms } from "@/db/schema";
import { daysBetween, formatDateInput, parseDateInput, todayDateString } from "@/lib/dates";
import { touchDisplayVersion } from "@/services/classSettingsService";
import {
  formatCalendarTimeLabel,
  isTimeHhMm,
  isDefaultHoliday,
  type CalendarCountdownItem,
  type CalendarEventView,
} from "@/types/calendar";

function toView(row: typeof calendarEvents.$inferSelect): CalendarEventView {
  return {
    id: row.id,
    date: row.date,
    title: row.title,
    allDay: row.allDay,
    startTime: row.startTime,
    endTime: row.endTime,
    sortOrder: row.sortOrder,
    timeLabel: formatCalendarTimeLabel({
      allDay: row.allDay,
      startTime: row.startTime,
      endTime: row.endTime,
    }),
  };
}

function sortEvents(a: CalendarEventView, b: CalendarEventView) {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
  if (!a.allDay && !b.allDay) {
    const sa = a.startTime ?? "";
    const sb = b.startTime ?? "";
    if (sa !== sb) return sa.localeCompare(sb);
  }
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return a.title.localeCompare(b.title, "zh-Hant");
}

export async function listCalendarEventsByDate(
  date: string,
): Promise<CalendarEventView[]> {
  parseDateInput(date);
  const rows = await db
    .select()
    .from(calendarEvents)
    .where(eq(calendarEvents.date, date))
    .orderBy(asc(calendarEvents.sortOrder), asc(calendarEvents.createdAt));
  return rows.map(toView).sort(sortEvents);
}

export async function listCalendarEventsInRange(
  from: string,
  to: string,
): Promise<CalendarEventView[]> {
  parseDateInput(from);
  parseDateInput(to);
  const rows = await db
    .select()
    .from(calendarEvents)
    .where(
      and(gte(calendarEvents.date, from), lte(calendarEvents.date, to)),
    )
    .orderBy(asc(calendarEvents.date), asc(calendarEvents.sortOrder));
  return rows.map(toView).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return sortEvents(a, b);
  });
}

function normalizeEventInput(input: {
  date: string;
  title: string;
  allDay: boolean;
  startTime?: string | null;
  endTime?: string | null;
  sortOrder?: number;
}) {
  parseDateInput(input.date);
  const title = input.title.trim();
  if (!title) throw new Error("請填寫活動名稱");

  if (input.allDay) {
    return {
      date: input.date,
      title,
      allDay: true as const,
      startTime: null,
      endTime: null,
      sortOrder: input.sortOrder ?? 0,
    };
  }

  const startTime = input.startTime?.trim() ?? "";
  const endTime = input.endTime?.trim() || null;
  if (!isTimeHhMm(startTime)) {
    throw new Error("開始時間格式須為 HH:MM");
  }
  if (endTime && !isTimeHhMm(endTime)) {
    throw new Error("結束時間格式須為 HH:MM");
  }
  if (endTime && endTime < startTime) {
    throw new Error("結束時間不可早於開始時間");
  }

  return {
    date: input.date,
    title,
    allDay: false as const,
    startTime,
    endTime,
    sortOrder: input.sortOrder ?? 0,
  };
}

export async function createCalendarEvent(input: {
  date: string;
  title: string;
  allDay: boolean;
  startTime?: string | null;
  endTime?: string | null;
  sortOrder?: number;
}): Promise<CalendarEventView> {
  const normalized = normalizeEventInput(input);
  const [row] = await db
    .insert(calendarEvents)
    .values(normalized)
    .returning();
  return toView(row);
}

export async function updateCalendarEvent(input: {
  id: string;
  date?: string;
  title?: string;
  allDay?: boolean;
  startTime?: string | null;
  endTime?: string | null;
  sortOrder?: number;
}): Promise<CalendarEventView> {
  const existing = await db
    .select()
    .from(calendarEvents)
    .where(eq(calendarEvents.id, input.id))
    .limit(1);
  if (existing.length === 0) throw new Error("找不到此活動");

  const current = existing[0];
  const allDay = input.allDay ?? current.allDay;
  const normalized = normalizeEventInput({
    date: input.date ?? current.date,
    title: input.title ?? current.title,
    allDay,
    startTime:
      input.startTime !== undefined ? input.startTime : current.startTime,
    endTime: input.endTime !== undefined ? input.endTime : current.endTime,
    sortOrder: input.sortOrder ?? current.sortOrder,
  });

  const [row] = await db
    .update(calendarEvents)
    .set(normalized)
    .where(eq(calendarEvents.id, input.id))
    .returning();
  return toView(row);
}

export async function deleteCalendarEvent(id: string) {
  const deleted = await db
    .delete(calendarEvents)
    .where(eq(calendarEvents.id, id))
    .returning({ id: calendarEvents.id });
  if (deleted.length === 0) throw new Error("找不到此活動");
}

/** 今天起（含今天）未來活動＋倒數天數 */
export async function listCalendarCountdown(options?: {
  fromDate?: string;
  limit?: number;
  withinDays?: number;
}): Promise<CalendarCountdownItem[]> {
  const fromDate = options?.fromDate ?? todayDateString();
  parseDateInput(fromDate);
  // 一個學年內的活動都應可在倒數區看到；120 天會漏掉下學期初的活動。
  const withinDays = options?.withinDays ?? 365;
  const limit = options?.limit ?? 12;
  const end = parseDateInput(fromDate);
  end.setDate(end.getDate() + withinDays);
  const toDate = formatDateInput(end);

  const events = await listCalendarEventsInRange(fromDate, toDate);
  return events.slice(0, limit).map((event) => ({
    ...event,
    daysUntil: daysBetween(fromDate, event.date),
  }));
}

/** 區間內的放假覆寫（僅有手動設定的日期） */
export async function listHolidayOverridesInRange(
  from: string,
  to: string,
): Promise<Record<string, boolean>> {
  parseDateInput(from);
  parseDateInput(to);
  const rows = await db
    .select()
    .from(calendarDayOverrides)
    .where(
      and(
        gte(calendarDayOverrides.date, from),
        lte(calendarDayOverrides.date, to),
      ),
    );
  const map: Record<string, boolean> = {};
  for (const row of rows) {
    map[row.date] = row.isHoliday;
  }
  return map;
}

export async function getHolidayOverride(
  date: string,
): Promise<boolean | null> {
  parseDateInput(date);
  const rows = await db
    .select()
    .from(calendarDayOverrides)
    .where(eq(calendarDayOverrides.date, date))
    .limit(1);
  return rows[0]?.isHoliday ?? null;
}

/** 返校日是特別的試用／返校日期，不會影響學期上課日、週次或值日。 */
export async function isReturnDay(date: string): Promise<boolean> {
  parseDateInput(date);
  const rows = await db
    .select({ isReturnDay: calendarDayOverrides.isReturnDay })
    .from(calendarDayOverrides)
    .where(eq(calendarDayOverrides.date, date))
    .limit(1);
  return rows[0]?.isReturnDay ?? false;
}

export async function listReturnDaysInRange(
  from: string,
  to: string,
): Promise<Record<string, boolean>> {
  parseDateInput(from);
  parseDateInput(to);
  const rows = await db
    .select({ date: calendarDayOverrides.date, isReturnDay: calendarDayOverrides.isReturnDay })
    .from(calendarDayOverrides)
    .where(and(gte(calendarDayOverrides.date, from), lte(calendarDayOverrides.date, to), eq(calendarDayOverrides.isReturnDay, true)));
  return Object.fromEntries(rows.map((row) => [row.date, true]));
}

export async function setReturnDay(input: {
  date: string;
  isReturnDay: boolean;
}): Promise<{ date: string; isReturnDay: boolean }> {
  parseDateInput(input.date);
  const existing = await db
    .select()
    .from(calendarDayOverrides)
    .where(eq(calendarDayOverrides.date, input.date))
    .limit(1);
  const row = existing[0];

  if (row) {
    const defaultHoliday = isDefaultHoliday(input.date);
    if (!input.isReturnDay && row.isHoliday === defaultHoliday) {
      await db.delete(calendarDayOverrides).where(eq(calendarDayOverrides.id, row.id));
    } else {
      await db
        .update(calendarDayOverrides)
        .set({ isReturnDay: input.isReturnDay })
        .where(eq(calendarDayOverrides.id, row.id));
    }
  } else if (input.isReturnDay) {
    await db.insert(calendarDayOverrides).values({
      date: input.date,
      isHoliday: isDefaultHoliday(input.date),
      isReturnDay: true,
    });
  }
  // 大屏只在版本變動時重抓完整資料；返校日也必須立刻通知它更新。
  await touchDisplayVersion();
  return { date: input.date, isReturnDay: input.isReturnDay };
}

/**
 * 設定某日是否放假。
 * 若與預設相同（六日／七八月放假、其餘上課），刪除覆寫列以保持乾淨。
 */
export async function setDayHoliday(input: {
  date: string;
  isHoliday: boolean;
}): Promise<{ date: string; isHoliday: boolean; overridden: boolean; rescheduled:number }> {
  parseDateInput(input.date);
  const defaultHoliday = isDefaultHoliday(input.date);
  const rescheduled=await db.transaction(async tx=>{
    const [term]=await tx.select().from(terms).where(eq(terms.isActive,true)).for('update');
    await tx.insert(calendarDayOverrides).values({date:input.date,isHoliday:input.isHoliday})
      .onConflictDoUpdate({target:calendarDayOverrides.date,set:{isHoliday:input.isHoliday}});
    if(input.isHoliday===defaultHoliday){
      await tx.delete(calendarDayOverrides).where(and(eq(calendarDayOverrides.date,input.date),eq(calendarDayOverrides.isReturnDay,false)));
    }
    // Only move today's/future due dates that have just become holidays.
    // Keep past checks/rewards and do not pull work earlier when a holiday is cancelled.
    if(!input.isHoliday||input.date<todayDateString()||!term)return 0;
    const affected=await tx.select({id:homework.id}).from(homework).where(and(eq(homework.date,input.date),gte(homework.contactBookDate,term.startsOn),lte(homework.contactBookDate,term.endsOn)));
    if(!affected.length)return 0;
    const days=await tx.select().from(calendarDayOverrides).where(and(gte(calendarDayOverrides.date,input.date),lte(calendarDayOverrides.date,term.endsOn)));
    const next=findNextTermSchoolDay(input.date,term,Object.fromEntries(days.map(d=>[d.date,d.isHoliday])));
    if(!next)throw new Error('學期內沒有下一個可繳交日，請先調整作業繳交日');
    for(const item of affected)await tx.update(homework).set({date:next}).where(eq(homework.id,item.id));
    return affected.length;
  });
  await touchDisplayVersion();
  return {date:input.date,isHoliday:input.isHoliday,overridden:input.isHoliday!==defaultHoliday,rescheduled};
}
