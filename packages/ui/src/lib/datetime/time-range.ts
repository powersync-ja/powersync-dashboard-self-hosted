import type { TimeRangeOption, TimeRange, RawTimeRange, StringTimeRange } from '@/lib/datetime/types';
import dayjs from 'dayjs';
import { DateTimeFormats } from '@/lib/datetime/format';

const DATETIME_RANGE_REGEX = /^now$|^now(\-|\+)(\d{1,10})([wdhmsM])$/;

export const isRelativeTime = (v: Date | string) => {
  if (typeof v === 'string') {
    return v.indexOf('now') >= 0;
  }
  return false;
};

export const isRelativeTimeRange = (range: RawTimeRange): boolean => {
  return (
    typeof range.from === 'string' &&
    typeof range.to === 'string' &&
    isRelativeTime(range.from) &&
    isRelativeTime(range.to)
  );
};

const unitInSeconds: Record<string, number> = {
  M: 30 * 24 * 60 * 60,
  w: 7 * 24 * 60 * 60,
  d: 24 * 60 * 60,
  h: 60 * 60,
  m: 60,
  s: 1
};

/**
 * Converts a relative time expression (e.g. `now-7d`) into the number of seconds it
 * reaches back from `now`. Expressions pointing into the future (e.g. `now+1h`) yield a
 * negative value, and unparseable input yields `0`.
 */
export const relativeTimeToSeconds = (relative: string): number => {
  const match = DATETIME_RANGE_REGEX.exec(relative);

  if (!match || match.length !== 4) {
    return 0;
  }

  const [, sign, value, unit] = match;
  if (!value) {
    return 0;
  }
  const parsed = parseInt(value, 10);

  if (isNaN(parsed)) {
    return 0;
  }
  if (unit === undefined || !(unit in unitInSeconds)) {
    return 0;
  }

  const seconds = parsed * unitInSeconds[unit]!;
  return sign === '+' ? seconds * -1 : seconds;
};

export const relativeTimeToDate = (relative: string): Date => {
  const seconds = relativeTimeToSeconds(relative);
  return dayjs().subtract(seconds, 'second').toDate();
};

export const findRangeInOptions = (range: RawTimeRange, options: TimeRangeOption[]) => {
  return options.find((option) => option.from === range.from && option.to === range.to);
};

export const toTimeRangeDisplay = (range: TimeRange, rangeOptions: TimeRangeOption[]): string => {
  if (isRelativeTimeRange(range.raw)) {
    const option = findRangeInOptions(range.raw, rangeOptions);
    if (option) {
      return option.display;
    }
  }
  return `${dayjs(range.from).format(DateTimeFormats.DATE_AND_TIME_SECONDS)} to ${dayjs(range.to).format(DateTimeFormats.DATE_AND_TIME_SECONDS)}`;
};

export const mapTimeRangeOptionToTimeRange = (option: TimeRangeOption): TimeRange => {
  return {
    from: relativeTimeToDate(option.from),
    to: relativeTimeToDate(option.to),
    raw: {
      from: option.from,
      to: option.to
    }
  };
};

export const mapStringTimeRangeToTimeRange = (value: StringTimeRange): TimeRange => {
  if (isRelativeTimeRange(value)) {
    return {
      to: relativeTimeToDate(value.to),
      from: relativeTimeToDate(value.from),
      raw: {
        from: value.from,
        to: value.to
      }
    };
  }
  const toDate = new Date(value.to);
  const fromDate = new Date(value.from);
  return {
    to: toDate,
    from: fromDate,
    raw: {
      from: fromDate,
      to: toDate
    }
  };
};

export const mapTimeRangeToStringTimeRange = (value: TimeRange): StringTimeRange => {
  if (typeof value.raw.to === 'string' && typeof value.raw.from === 'string') {
    return { from: value.raw.from, to: value.raw.to };
  }
  return { from: value.from.toISOString(), to: value.to.toISOString() };
};
