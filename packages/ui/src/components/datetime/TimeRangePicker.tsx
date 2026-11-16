/**
 * Adapted from Supabase Studio - Date Picker Component
 * Source: https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Settings/Logs/Logs.DatePickers.tsx
 * Copyright (c) Supabase, Inc.
 * Licensed under Apache License 2.0
 */

import dayjs from 'dayjs';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, HistoryIcon } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import DatePicker from 'react-datepicker';

import { TimeSplitInput } from '@/components/datetime/TimeSplitInput';
import { copyToClipboard } from '@/lib/clipboard';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';
import { Button } from '@/components/shadcn/button';
import type { TimeRange, TimeRangeOption } from '@/lib/datetime/types';
import { TimeRangeOptionList } from '@/components/datetime/TimeRangeOptionList';
import { mapTimeRangeOptionToTimeRange, toTimeRangeDisplay } from '@/lib/datetime/time-range';
import { useTimeRangeOption } from '@/hooks/useTimeRangeOption';
import { TIME_RANGE_OPTIONS } from '@/lib/datetime/options';

interface TimeRangePickerProps {
  value: TimeRange;
  rangeOptions?: TimeRangeOption[];
  onChange: (timeRange: TimeRange) => void;
  popoverContentProps?: React.ComponentProps<typeof PopoverContent>;
}

export const TimeRangePicker: React.FC<TimeRangePickerProps> = ({
  value,
  onChange: onSubmit,
  rangeOptions = TIME_RANGE_OPTIONS,
  popoverContentProps
}) => {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Clock size={12} className={'text-muted-foreground'} />
          {toTimeRangeDisplay(value, rangeOptions)}
        </Button>
      </PopoverTrigger>
      {open ? (
        <PopoverContent className="flex w-full p-0" side="bottom" align="start" {...popoverContentProps}>
          <TimeRangePickerContent
            value={value}
            onChange={onSubmit}
            rangeOptions={rangeOptions}
            onOpenChange={setOpen}
          />
        </PopoverContent>
      ) : null}
    </Popover>
  );
};

function getInitialDraftState(value: TimeRange) {
  return {
    startDate: value.from,
    endDate: value.to,
    startTime: {
      HH: value.from ? value.from.getHours().toString().padStart(2, '0') : '00',
      mm: value.from ? value.from.getMinutes().toString().padStart(2, '0') : '00',
      ss: value.from ? value.from.getSeconds().toString().padStart(2, '0') : '00'
    },
    endTime: {
      HH: value.to ? value.to.getHours().toString().padStart(2, '0') : '23',
      mm: value.to ? value.to.getMinutes().toString().padStart(2, '0') : '59',
      ss: value.to ? value.to.getSeconds().toString().padStart(2, '0') : '59'
    }
  };
}

type TimeRangePickerContentProps = {
  onChange: (timeRange: TimeRange) => void;
  onOpenChange: (open: boolean) => void;
  rangeOptions: TimeRangeOption[];
  value: TimeRange;
};

function TimeRangePickerContent({
  value,
  onChange: onSubmit,
  rangeOptions,
  onOpenChange
}: TimeRangePickerContentProps) {
  const todayButtonRef = useRef<HTMLButtonElement>(null);
  const [startDate, setStartDate] = useState<Date | null>(value.from);
  const [endDate, setEndDate] = useState<Date | null>(value.to);
  const [startTime, setStartTime] = useState(() => getInitialDraftState(value).startTime);
  const [endTime, setEndTime] = useState(() => getInitialDraftState(value).endTime);
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState(false);

  const lastSubmittedValueRef = useRef(getInitialDraftState(value));
  const timeOption = useTimeRangeOption(value.raw, rangeOptions);

  const onChangeTimeOption = (selectedOption: TimeRangeOption) => {
    if (onSubmit && selectedOption) {
      const { from: fromDate, to: toDate } = mapTimeRangeOptionToTimeRange(selectedOption);

      // Update the last submitted value with helper-selected dates
      lastSubmittedValueRef.current = {
        startDate: fromDate,
        endDate: toDate,
        startTime: {
          HH: fromDate?.getHours().toString().padStart(2, '0') || '00',
          mm: fromDate?.getMinutes().toString().padStart(2, '0') || '00',
          ss: fromDate?.getSeconds().toString().padStart(2, '0') || '00'
        },
        endTime: {
          HH: toDate?.getHours().toString().padStart(2, '0') || '23',
          mm: toDate?.getMinutes().toString().padStart(2, '0') || '59',
          ss: toDate?.getSeconds().toString().padStart(2, '0') || '59'
        }
      };

      onSubmit({
        to: toDate,
        from: fromDate,
        raw: {
          to: selectedOption.to,
          from: selectedOption.from
        }
      });
    }

    onOpenChange(false);
  };

  function handleDatePickerChange(dates: [from: Date | null, to: Date | null]) {
    const [from, to] = dates;

    setStartDate(from);
    setEndDate(to);
  }

  function handleApply() {
    const from = startDate || new Date();
    const to = endDate || new Date();

    // Add Time to the dates
    const finalFrom = new Date(from.setHours(+startTime.HH, +startTime.mm, +startTime.ss));
    const finalTo = new Date(to.setHours(+endTime.HH, +endTime.mm, +endTime.ss));

    // Update the last submitted value before calling onSubmit
    lastSubmittedValueRef.current = {
      startDate: from,
      endDate: to,
      startTime: { ...startTime },
      endTime: { ...endTime }
    };

    onSubmit({
      from: finalFrom,
      to: finalTo,
      raw: { from: finalFrom, to: finalTo }
    });

    onOpenChange(false);
  }

  useEffect(() => {
    if (copied) {
      const timeout = window.setTimeout(() => {
        setCopied(false);
      }, 2000);

      return () => window.clearTimeout(timeout);
    }
  }, [copied]);

  function handlePaste() {
    navigator.clipboard
      .readText()
      .then((text) => {
        try {
          const json = JSON.parse(text);

          if (!json.from || !json.to) {
            console.warn('Invalid date range format in clipboard');
            return;
          }

          const fromDate = new Date(json.from);
          const toDate = new Date(json.to);

          // Check if dates are valid
          if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
            console.warn('Invalid date values in clipboard');
            return;
          }

          setStartDate(fromDate);
          setEndDate(toDate);

          // Update time states
          setStartTime({
            HH: fromDate.getHours().toString(),
            mm: fromDate.getMinutes().toString(),
            ss: fromDate.getSeconds().toString()
          });

          setEndTime({
            HH: toDate.getHours().toString(),
            mm: toDate.getMinutes().toString(),
            ss: toDate.getSeconds().toString()
          });

          setPasted(true);
        } catch (error) {
          console.warn('Failed to parse clipboard content as date range:', error);
        }
      })
      .catch((error) => {
        console.warn('Failed to read clipboard:', error);
      });
  }

  function handleCopy() {
    if (!startDate || !endDate) return;

    const fromDate = new Date(startDate);
    const toDate = new Date(endDate);

    // Add time from time states
    fromDate.setHours(+startTime.HH, +startTime.mm, +startTime.ss);
    toDate.setHours(+endTime.HH, +endTime.mm, +endTime.ss);

    copyToClipboard(
      JSON.stringify({
        from: fromDate.toISOString(),
        to: toDate.toISOString()
      })
    );

    setCopied(true);
  }

  useEffect(() => {
    if (pasted) {
      const timeout = window.setTimeout(() => {
        setPasted(false);
      }, 2000);

      return () => window.clearTimeout(timeout);
    }
  }, [pasted]);

  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    document.addEventListener('copy', handleCopy);

    return () => {
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('copy', handleCopy);
    };
  }, [startDate, endDate]);

  return (
    <>
      <TimeRangeOptionList value={timeOption} options={rangeOptions} onChange={onChangeTimeOption} />
      <div>
        <div className="flex p-2 gap-2 items-center">
          <div className="flex grow *:grow gap-2 items-center font-mono">
            <TimeSplitInput
              type="start"
              startTime={startTime}
              endTime={endTime}
              time={startTime}
              setTime={setStartTime}
              setStartTime={setStartTime}
              setEndTime={setEndTime}
              startDate={startDate}
              endDate={endDate}
            />
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <TimeSplitInput
              type="end"
              startTime={startTime}
              endTime={endTime}
              time={endTime}
              setTime={setEndTime}
              setStartTime={setStartTime}
              setEndTime={setEndTime}
              startDate={startDate}
              endDate={endDate}
            />
          </div>
          <div className="shrink">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7"
              onClick={() => {
                setStartDate(lastSubmittedValueRef.current.startDate);
                setEndDate(lastSubmittedValueRef.current.endDate);
                setStartTime({ ...lastSubmittedValueRef.current.startTime });
                setEndTime({ ...lastSubmittedValueRef.current.endTime });
              }}>
              <HistoryIcon size={8} />
            </Button>
          </div>
        </div>
        <div className="p-2 border-t">
          <DatePicker
            inline
            selectsRange
            onChange={(dates) => {
              handleDatePickerChange(dates);
            }}
            dateFormat="MMMM d, yyyy h:mm aa"
            dayClassName={() => 'cursor-pointer'}
            startDate={startDate}
            endDate={endDate}
            renderCustomHeader={({
              date,
              decreaseMonth,
              increaseMonth,
              prevMonthButtonDisabled,
              nextMonthButtonDisabled
            }) => (
              <div className="flex items-center justify-between">
                <div className="flex w-full items-center justify-between">
                  <Button onClick={decreaseMonth} disabled={prevMonthButtonDisabled} variant="ghost" className="size-7">
                    {<ChevronLeft className="" />}
                  </Button>
                  <span className="text-sm text-foreground-light">{dayjs(date).format('MMMM YYYY')}</span>
                  <Button onClick={increaseMonth} disabled={nextMonthButtonDisabled} variant="ghost" className="size-7">
                    {<ChevronRight />}
                  </Button>
                </div>
              </div>
            )}
          />
        </div>
        <div className="flex items-center justify-end gap-2 p-2 border-t">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (todayButtonRef.current) {
                todayButtonRef.current.click();
              }
              const date = new Date();
              setStartDate(date);
              setEndDate(date);
            }}>
            Today
          </Button>
          <Button onClick={handleApply} size="sm">
            Apply
          </Button>
        </div>
      </div>
    </>
  );
}
