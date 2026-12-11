const EMPTY_DATE = '—';
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;

function parseDate(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  if (typeof value === 'string') {
    const dateOnly = DATE_ONLY.exec(value);
    if (dateOnly) {
      const [, year, month, day] = dateOnly;
      const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
      return date.getUTCFullYear() === Number(year)
        && date.getUTCMonth() === Number(month) - 1
        && date.getUTCDate() === Number(day)
        ? date
        : null;
    }

    const localDateTime = LOCAL_DATE_TIME.exec(value);
    if (localDateTime) {
      const [, year, month, day, hour, minute, second = '0', fraction = '0'] = localDateTime;
      const date = new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second),
        Number(fraction.padEnd(3, '0')),
      );
      return date.getFullYear() === Number(year)
        && date.getMonth() === Number(month) - 1
        && date.getDate() === Number(day)
        && date.getHours() === Number(hour)
        && date.getMinutes() === Number(minute)
        && date.getSeconds() === Number(second)
        ? date
        : null;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isDateOnly(value) {
  return typeof value === 'string' && DATE_ONLY.test(value);
}

export function getLocalDateString(value = new Date()) {
  const date = parseDate(value);
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(value) {
  const date = parseDate(value);
  if (!date) return EMPTY_DATE;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(isDateOnly(value) ? { timeZone: 'UTC' } : {}),
  }).format(date);
}

export function formatTime(value) {
  const date = parseDate(value);
  if (!date || isDateOnly(value)) return EMPTY_DATE;
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return EMPTY_DATE;
  if (isDateOnly(value)) return formatDate(value);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
