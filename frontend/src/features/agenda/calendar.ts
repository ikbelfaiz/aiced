export type Appointment = {
  id: string;
  organization_id: string;
  party_id?: string;
  party_name?: string;
  title: string;
  kind: string;
  notes: string;
  starts_at: string;
  ends_at: string;
  version: number;
  can_edit: boolean;
  outcome?: {interaction_id?: string; state: string; at: string; reason?: string; summary?: string};
};

export function formatDay(value: string, options: Intl.DateTimeFormatOptions) {
  return new Date(value+'T12:00:00Z').toLocaleDateString('fr-FR', {...options, timeZone:'UTC'});
}

export function localParts(value: string, zone: string) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23',
  }).formatToParts(new Date(value));
  const get = (key: string) => parts.find(p => p.type === key)!.value;
  return {date:`${get('year')}-${get('month')}-${get('day')}`, time:`${get('hour')}:${get('minute')}`};
}

function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export const hourHeight = 96;
const minimumMinutes = 24 * 60 / hourHeight;

type Block = {
  start: number;
  end: number;
  startLabel: string;
  endLabel: string;
  bottom: number;
  items: Appointment[];
};

// Keep actual times for display. Merge only intersecting hit areas, so a busy
// interval never shrinks the other appointments in its column.
export function calendarBlocks(items: Appointment[], zone: string) {
  const blocks: Block[] = [];
  for (const item of [...items].sort((a,b) => Date.parse(a.starts_at)-Date.parse(b.starts_at))) {
    const startLabel = localParts(item.starts_at, zone).time;
    const endLabel = localParts(item.ends_at, zone).time;
    const start = minutes(startLabel);
    const end = minutes(endLabel);
    const bottom = Math.max(end, start + minimumMinutes);
    const previous = blocks[blocks.length-1];
    if (!previous || start >= previous.bottom) {
      blocks.push({start, end, startLabel, endLabel, bottom, items:[item]});
    } else {
      previous.items.push(item);
      previous.bottom = Math.max(previous.bottom, bottom);
      if (end > previous.end) {
        previous.end = end;
        previous.endLabel = endLabel;
      }
    }
  }
  return blocks;
}
