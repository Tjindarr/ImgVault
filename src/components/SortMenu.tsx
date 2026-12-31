import { ArrowUpDown } from 'lucide-react';
import { SORT_OPTIONS } from '@/lib/photo-sort';

interface SortMenuProps {
  value: string;
  onChange: (value: string) => void;
}

/** Compact sort picker for the library grid. Native <select> for reliable mobile UX. */
export default function SortMenu({ value, onChange }: SortMenuProps) {
  return (
    <label className="flex items-center gap-1.5 h-[38px] shrink-0 px-2.5 rounded-lg border border-border bg-surface focus-within:border-primary/40">
      <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      <select
        aria-label="Sort photos"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-xs text-foreground outline-none cursor-pointer max-w-[7.5rem] sm:max-w-none"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value} className="bg-surface text-foreground">
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
