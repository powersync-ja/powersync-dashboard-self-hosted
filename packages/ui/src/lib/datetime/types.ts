export interface StringTimeRange {
  from: string;
  to: string;
}

export interface TimeRangeOption extends StringTimeRange {
  display: string;
  disabled?: boolean;
  disabledText?: string;
}

export interface RawTimeRange {
  from: Date | string;
  to: Date | string;
}

export interface TimeRange {
  from: Date;
  to: Date;
  raw: RawTimeRange;
}

/**
 * Type to describe relative time to now in seconds.
 */
export interface RelativeTimeRange {
  from: number;
  to: number;
}

export type Time = {
  HH: string;
  mm: string;
  ss: string;
};

export type TimeType = 'HH' | 'mm' | 'ss';
