import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from './shadcn/dropdown-menu';
import { Badge } from './shadcn/badge';
import { Button } from './shadcn/button';
import { cn } from '@/lib/utils';
import { ChevronDown, X } from 'lucide-react';
import * as React from 'react';

export interface MultipleSelectOption {
  label: string;
  value: string;
  disabled?: boolean;
  group?: string;
}

interface MultipleSelectProps {
  options: MultipleSelectOption[];
  disabled?: boolean;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
  maxDisplay?: number;
}

export function MultipleSelect({
  options,
  disabled = false,
  value,
  onChange,
  placeholder = 'Select items...',
  className,
  maxDisplay = 3
}: MultipleSelectProps) {
  const handleToggle = (optionValue: string) => {
    const newValue = value.includes(optionValue) ? value.filter((v) => v !== optionValue) : [...value, optionValue];
    onChange(newValue);
  };

  const handleRemove = (optionValue: string, e: React.MouseEvent | React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onChange(value.filter((v) => v !== optionValue));
  };

  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayedOptions = selectedOptions.slice(0, maxDisplay);
  const remainingCount = selectedOptions.length - maxDisplay;

  // Group options by their group property
  const groupedOptions = React.useMemo(() => {
    const ungrouped: MultipleSelectOption[] = [];
    const grouped = new Map<string, MultipleSelectOption[]>();

    options.forEach((option) => {
      if (!option.group) {
        ungrouped.push(option);
      } else {
        if (!grouped.has(option.group)) {
          grouped.set(option.group, []);
        }
        grouped.get(option.group)!.push(option);
      }
    });

    return { ungrouped, grouped };
  }, [options]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            'flex h-10 cursor-pointer w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
            className
          )}>
          <div className="flex flex-1 flex-wrap items-center gap-1.5 overflow-hidden">
            {selectedOptions.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              <>
                {displayedOptions.map((option) => (
                  <Badge
                    key={option.value}
                    variant="secondary"
                    className="gap-1 pr-1 cursor-default"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}>
                    <span className="max-w-[100px] truncate">{option.label}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onPointerDown={(e) => handleRemove(option.value, e)}
                      className="h-4 w-4 rounded-sm hover:bg-secondary-foreground/10">
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
                {remainingCount > 0 && <Badge variant="secondary">+{remainingCount} more</Badge>}
              </>
            )}
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)]" align="start">
        {/* Render ungrouped options first */}
        {groupedOptions.ungrouped.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={value.includes(option.value)}
            onCheckedChange={() => handleToggle(option.value)}
            onSelect={(e) => e.preventDefault()}
            disabled={option.disabled}>
            {option.label}
          </DropdownMenuCheckboxItem>
        ))}

        {/* Add separator if there are ungrouped options and grouped options */}
        {groupedOptions.ungrouped.length > 0 && groupedOptions.grouped.size > 0 && <DropdownMenuSeparator />}

        {/* Render grouped options with labels */}
        {Array.from(groupedOptions.grouped.entries()).map(([groupName, groupOptions], index) => (
          <React.Fragment key={groupName}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel>{groupName}</DropdownMenuLabel>
            {groupOptions.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={value.includes(option.value)}
                onCheckedChange={() => handleToggle(option.value)}
                onSelect={(e) => e.preventDefault()}
                disabled={option.disabled}>
                {option.label}
              </DropdownMenuCheckboxItem>
            ))}
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
