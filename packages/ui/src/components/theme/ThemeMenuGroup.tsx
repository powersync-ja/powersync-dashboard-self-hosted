/**
 * @fileoverview The theme choice, as a group inside a dropdown menu
 * @module components/theme/ThemeMenuGroup
 *
 * Each app's profile menu places it among its own items.
 */

import { Monitor, Moon, Palette, Sun, type LucideIcon } from 'lucide-react';
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem
} from '@/components/shadcn/dropdown-menu';
import { useTheme } from '@/components/theme/ThemeProvider';
import { themes, type ThemeValue } from '@/lib/themes';

const THEME_ICONS = { light: Sun, dark: Moon, system: Monitor } satisfies Record<ThemeValue, LucideIcon>;

const isThemeValue = (value: string): value is ThemeValue => themes.some((theme) => theme.value === value);

/** A Theme label over System, Dark and Light, applying the choice at once. */
export function ThemeMenuGroup() {
  const { theme, setTheme } = useTheme();

  const handleThemeChange = (value: string) => {
    if (isThemeValue(value)) {
      setTheme(value);
    }
  };

  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>
        <div className="flex items-center gap-2">
          <Palette className="size-4 text-muted-foreground" />
          Theme
        </div>
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup value={theme} onValueChange={handleThemeChange}>
        {themes.map(({ name, value }) => {
          const Icon = THEME_ICONS[value];
          return (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon className="text-muted-foreground" />
              {name}
            </DropdownMenuRadioItem>
          );
        })}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}
