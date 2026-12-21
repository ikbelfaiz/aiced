import { useId, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';

export function CommercialFilters({ defaults, children }: {
  defaults: Record<string, string>;
  children: ReactNode;
}) {
  const [params] = useSearchParams();
  const [open, setOpen] = useState(false);
  const id = useId();
  const count = Object.entries(defaults).filter(([key, initial]) =>
    (params.get(key) ?? initial) !== initial
  ).length;
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <div className="commercial-filters">
      <button type="button" className="button" aria-expanded={open}
        aria-controls={id} onClick={() => setOpen(!open)}>
        {'ordering' in defaults ? 'Filtres et tri' : 'Filtres'} ({count}) <Icon size={16} aria-hidden="true" />
      </button>
      <div id={id} data-open={open}>{children}</div>
    </div>
  );
}
