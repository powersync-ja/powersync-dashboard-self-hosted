import type { TimeRangeOption } from '@/lib/datetime/types';

export const LAST_15_MINUTES: TimeRangeOption = {
  display: 'Last 15 minutes',
  to: 'now',
  from: 'now-15m'
};

export const LAST_30_MINUTES: TimeRangeOption = {
  display: 'Last 30 minutes',
  to: 'now',
  from: 'now-30m'
};

export const LAST_HOUR: TimeRangeOption = {
  display: 'Last hour',
  to: 'now',
  from: 'now-1h'
};

export const LAST_3_HOURS: TimeRangeOption = {
  display: 'Last 3 hours',
  to: 'now',
  from: 'now-3h'
};

export const LAST_DAY: TimeRangeOption = {
  display: 'Last day',
  to: 'now',
  from: 'now-1d'
};

export const LAST_2_DAYS: TimeRangeOption = {
  display: 'Last 2 days',
  to: 'now',
  from: 'now-2d'
};

export const LAST_3_DAYS: TimeRangeOption = {
  display: 'Last 3 days',
  to: 'now',
  from: 'now-3d'
};

export const LAST_WEEK: TimeRangeOption = {
  display: 'Last week',
  to: 'now',
  from: 'now-7d'
};

export const LAST_MONTH: TimeRangeOption = {
  display: 'Last month',
  to: 'now',
  from: 'now-1M'
};

export const TIME_RANGE_OPTIONS: TimeRangeOption[] = [
  LAST_15_MINUTES,
  LAST_30_MINUTES,
  LAST_HOUR,
  LAST_3_HOURS,
  LAST_DAY,
  LAST_2_DAYS,
  LAST_3_DAYS,
  LAST_WEEK,
  LAST_MONTH
];
