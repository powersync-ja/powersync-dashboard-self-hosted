import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  ThemeMenuGroup
} from '@powersync-dashboard/ui';
import { Settings2 } from 'lucide-react';

/**
 * Where the web app's profile menu sits. With no signed-in user, it holds the viewer's own choices,
 * such as the theme; the instance's settings stay on the Settings page.
 */
export function PreferencesDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm" className="rounded-full" aria-label="Preferences">
          <Settings2 />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end">
        <ThemeMenuGroup />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
