// FGO's bar at the bottom of the screen on phones (@reavir/ui's BottomNav): its pages, and the filters.
import { BottomNav, FilterNavIcon, NavIcon, type BottomNavItem } from "@reavir/ui";
import type { Page } from "../index";

interface PhoneNavProps {
  page: Page;
  onGo: (page: Page) => void;
  /** How many game updates to look over; null leaves their page out. */
  updates: number | null;
  /** How many filters are set. */
  filters: number;
  onFilters: () => void;
}

const ICON: Record<Page, React.ReactNode> = {
  // The list: faces in a grid.
  servants: <NavIcon><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></NavIcon>,
  // The bond gem.
  bond: <NavIcon><path d="M12 3l8.5 9L12 21l-8.5-9L12 3ZM3.5 12h17M12 3v18" /></NavIcon>,
  party: <NavIcon><circle cx="12" cy="8" r="3" /><path d="M6.5 19.5c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5M5.5 11.5a2.3 2.3 0 1 1 1.2-4.3M18.5 11.5a2.3 2.3 0 1 0-1.2-4.3M2 17.5c0-1.7 1-3.2 2.5-3.8M22 17.5c0-1.7-1-3.2-2.5-3.8" /></NavIcon>,
  updates: <NavIcon><path d="M20 11.5A8 8 0 0 0 5.5 7.2L4 9M4 4.5V9h4.5M4 12.5a8 8 0 0 0 14.5 4.3L20 15M20 19.5V15h-4.5" /></NavIcon>,
};

export function PhoneNav({ page, onGo, updates, filters, onFilters }: PhoneNavProps) {
  const to = (target: Page, label: string, badge?: number): BottomNavItem => ({ label, icon: ICON[target], page: true, active: page === target, badge, onClick: () => onGo(target) });
  return (
    <BottomNav
      label="FGO"
      items={[
        to("servants", "Servants"),
        to("bond", "Bond CEs"),
        to("party", "Party"),
        ...(updates !== null ? [to("updates", "Updates", updates)] : []),
        { label: "Filters", icon: <FilterNavIcon />, badge: filters, onClick: onFilters },
      ]}
    />
  );
}
