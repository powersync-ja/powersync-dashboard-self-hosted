import { isRelativeTimeRange } from '@/lib/datetime/time-range';
import type { RawTimeRange, TimeRangeOption } from '@/lib/datetime/types';
import { useMemo } from 'react';

export const useTimeRangeOption = (raw: RawTimeRange, quickOptions: TimeRangeOption[]): TimeRangeOption | undefined => {
  return useMemo(() => {
    if (!isRelativeTimeRange(raw)) {
      return;
    }
    return quickOptions.find((option) => {
      return option.from === raw.from && option.to === raw.to;
    });
  }, [raw, quickOptions]);
};
