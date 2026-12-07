import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  FieldDescription,
  FieldSet,
  FieldTitle,
  InfoTooltip
} from '@powersync-dashboard/ui';
import { ChevronDown, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface ParameterGroupProps {
  legend: string;
  /** What the rows are, shown under the legend. */
  description: ReactNode;
  /** Where the values come from, shown beside the legend. */
  tooltip: ReactNode;
  /** The docs on these values, linked at the end of the tooltip. */
  docsUrl: string;
  /** What one row is, such as "Connection Parameter", which names the Add button and the count. */
  itemName: string;
  count: number;
  /** The two column headings over the rows. */
  columns: [string, string];
  disabled?: boolean;
  onAdd: () => void;
  /** The rows, under the column headings. */
  children: ReactNode;
}

/**
 * A heading for rows of keys and values, with an Add button beside it. Once there are rows, a count
 * after the legend folds them, so hundreds of them don't push the rest of the form away.
 */
export function ParameterGroup({
  legend,
  description,
  tooltip,
  docsUrl,
  itemName,
  count,
  columns,
  disabled,
  onAdd,
  children
}: ParameterGroupProps) {
  const [isOpen, setIsOpen] = useState(true);

  const handleAdd = () => {
    setIsOpen(true);
    onAdd();
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} asChild>
      <FieldSet aria-label={legend} className="gap-3">
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <FieldTitle className="gap-1.5">
              {legend}
              <InfoTooltip label={`About ${legend}`} docsUrl={docsUrl}>
                {tooltip}
              </InfoTooltip>
              {/* After the legend, so nothing moves when the first row brings it in. */}
              {count > 0 && (
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`${count} ${count === 1 ? itemName : `${itemName}s`}`}
                    className="group -my-1 text-muted-foreground">
                    {count}
                    <ChevronDown className="transition-transform group-data-[state=closed]:-rotate-90" />
                  </Button>
                </CollapsibleTrigger>
              )}
            </FieldTitle>
            <FieldDescription>{description}</FieldDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Add ${itemName}`}
            disabled={disabled}
            onClick={handleAdd}>
            <Plus />
            Add
          </Button>
        </div>
        {count > 0 && (
          <CollapsibleContent className="flex flex-col gap-2">
            {/* The inputs carry their own labels, so these only head the columns. */}
            <div aria-hidden className="flex gap-2 text-sm font-medium">
              <span className="w-44 flex-none">{columns[0]}</span>
              <span>{columns[1]}</span>
            </div>
            {children}
          </CollapsibleContent>
        )}
      </FieldSet>
    </Collapsible>
  );
}
