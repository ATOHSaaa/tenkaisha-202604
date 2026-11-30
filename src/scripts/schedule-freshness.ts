import {
  calendarDayKeyInJST,
} from '../utils/schedule';
import {
  hasAnyUpcomingScheduleDay,
  pickNextScheduleSlot,
  type ScheduleDaySlot,
} from '../utils/schedule-freshness';

function hideElement(el: HTMLElement): void {
  el.hidden = true;
}

function parseScheduleSlots(raw: string | null): ScheduleDaySlot[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScheduleDaySlot =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ScheduleDaySlot).dayKey === 'string' &&
        typeof (item as ScheduleDaySlot).label === 'string',
    );
  } catch {
    return [];
  }
}

function refreshScheduleDayElements(todayKey: string): void {
  document.querySelectorAll<HTMLElement>('[data-schedule-day]').forEach((el) => {
    const dayKey = el.getAttribute('data-schedule-day');
    if (!dayKey) return;
    if (dayKey < todayKey) hideElement(el);
  });
}

function refreshScheduleCards(todayKey: string): void {
  document.querySelectorAll<HTMLElement>('[data-schedule-card]').forEach((card) => {
    const daysRaw = card.getAttribute('data-schedule-days');
    const dayKeys =
      daysRaw
        ?.split(',')
        .map((key) => key.trim())
        .filter(Boolean) ?? [];

    if (dayKeys.length > 0 && !hasAnyUpcomingScheduleDay(dayKeys, todayKey)) {
      hideElement(card);
      return;
    }

    const nextBlock = card.querySelector('.card__next');
    if (!nextBlock) return;

    const visibleDates = [...nextBlock.querySelectorAll<HTMLElement>('[data-schedule-day]')].filter(
      (el) => !el.hidden,
    );
    if (visibleDates.length === 0) {
      hideElement(card);
    }
  });
}

function refreshMarqueeLinks(todayKey: string): void {
  document.querySelectorAll<HTMLElement>('[data-schedule-marquee]').forEach((link) => {
    const slots = parseScheduleSlots(link.getAttribute('data-schedule-slots'));
    if (slots.length === 0) return;

    const next = pickNextScheduleSlot(slots, todayKey);
    if (!next) {
      hideElement(link);
      return;
    }

    const dateEl = link.querySelector<HTMLElement>('.home-hero__marquee-date');
    if (dateEl) dateEl.textContent = next.label;
    link.setAttribute('data-schedule-day', next.dayKey);
  });

  document.querySelectorAll<HTMLElement>('.home-hero__marquee').forEach((nav) => {
    const links = [...nav.querySelectorAll<HTMLElement>('[data-schedule-marquee]')];
    if (links.length > 0 && links.every((link) => link.hidden)) {
      hideElement(nav);
    }
  });
}

function refreshTicketButtons(todayKey: string): void {
  document.querySelectorAll<HTMLElement>('[data-schedule-ticket]').forEach((el) => {
    const dayKey = el.getAttribute('data-schedule-day');
    if (dayKey && dayKey < todayKey) hideElement(el);
  });

  const ticketWrap = document.querySelector<HTMLElement>('.perf__ticket');
  if (!ticketWrap) return;
  const buttons = [...ticketWrap.querySelectorAll<HTMLElement>('[data-schedule-ticket]')];
  if (buttons.length > 0 && buttons.every((btn) => btn.hidden)) {
    hideElement(ticketWrap);
  }
}

function refreshEmptyPlaceholders(): void {
  document.querySelectorAll<HTMLElement>('[data-schedule-current-grid]').forEach((grid) => {
    const cards = [...grid.querySelectorAll<HTMLElement>('[data-schedule-card]')];
    const hasVisible = cards.some((card) => !card.hidden);
    const empty = grid.parentElement?.querySelector<HTMLElement>(
      '[data-schedule-stages-empty]',
    );
    if (empty) empty.hidden = hasVisible;
    if (!hasVisible) hideElement(grid);
  });
}

/** 静的 HTML の公演日表示を、閲覧時点の JST 暦日で整える */
export function initScheduleFreshness(): void {
  const todayKey = calendarDayKeyInJST();
  refreshScheduleDayElements(todayKey);
  refreshScheduleCards(todayKey);
  refreshMarqueeLinks(todayKey);
  refreshTicketButtons(todayKey);
  refreshEmptyPlaceholders();
}