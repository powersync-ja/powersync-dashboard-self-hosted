import React from 'react';
import type { TimeRangeOption } from '@/lib/datetime/types';
import { RadioGroup, RadioGroupItem } from '@/components/shadcn/radio-group';
import { Label } from '@/components/shadcn/label';
import { Badge } from '@/components/shadcn/badge';
import { cn } from '@/lib/utils';

export interface TimeRangeOptionListProps {
  value?: TimeRangeOption;
  options: TimeRangeOption[];
  onChange: (option: TimeRangeOption) => void;
}

export const TimeRangeOptionList: React.FC<TimeRangeOptionListProps> = ({ value, options, onChange }) => {
  const handleRangeOptionChange = (selectedDisplay: string) => {
    const selectedOption = options.find((option) => option.display === selectedDisplay);
    if (selectedOption) {
      onChange(selectedOption);
    }
  };

  return (
    <RadioGroup
      value={value?.display || ''}
      onValueChange={handleRangeOptionChange}
      className="border-r p-2 flex flex-col gap-px">
      {options.map((option) => (
        <Label
          key={`${option.display}-label`}
          className={cn(
            '[&:has([data-state=checked])]:bg-accent hover:bg-accent px-4 py-1.5 text-foreground-light flex items-center gap-2 transition-all rounded-sm text-xs w-full',
            {
              'cursor-not-allowed pointer-events-none opacity-50': option.disabled
            }
          )}>
          <RadioGroupItem
            hidden
            key={`${option.display}`}
            value={option.display}
            disabled={option.disabled}
            aria-disabled={option.disabled}></RadioGroupItem>
          {option.display}{' '}
          {option.disabledText && (
            <Badge className="ml-auto text-xs text-white bg-success">{option.disabledText}</Badge>
          )}
        </Label>
      ))}
    </RadioGroup>
  );
};
