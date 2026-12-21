import { useMemo, useState, type ReactNode } from 'react';
import { Dialog } from '../../components/ui';
import { kinds } from './AppointmentEditor';
import { calendarBlocks, formatDay, hourHeight, localParts, type Appointment } from './calendar';

type Props = {
  week: string[];
  days: { results: Appointment[] }[];
  zone: string;
  today: string;
  now: number;
  openDay: (day: string) => void;
  renderAppointment: (item: Appointment, close: () => void) => ReactNode;
};

export function WeeklyCalendar({week, days, zone, today, now, openDay, renderAppointment}: Props) {
  const [selected, select] = useState<string>();
  const columns = useMemo(() => days.map(day => calendarBlocks(day.results, zone)), [days, zone]);
  const blocks = columns.flat();
  const first = Math.min(9, ...blocks.map(block => Math.floor(block.start/60)));
  const last = Math.max(18, ...blocks.map(block => Math.ceil(block.end/60)));
  // Look up the preview in the current response. Never keep a private record
  // in dialog state after a refetch removes it from the authorized results.
  const preview = blocks.find(block => block.items[0].id === selected);
  const close = () => select(undefined);
  const dateLabel = (day: string) => formatDay(day, {weekday:'long', day:'numeric', month:'long'});

  return <>
    <p className="agenda-scroll-hint">Faites défiler horizontalement pour voir toute la semaine.</p>
    <div className="agenda-week-scroll" tabIndex={0} role="group" aria-label="Grille de la semaine">
      <div className="agenda-week-table">
        <div className="agenda-week-header">
          <span aria-hidden="true"/>
          {week.map(day => <button key={day} type="button" className={day===today?'today':''}
            aria-current={day===today?'date':undefined} aria-label={'Voir le '+dateLabel(day)}
            onClick={()=>openDay(day)}>
            {formatDay(day,{weekday:'short',day:'numeric'})}
          </button>)}
        </div>
        {!!blocks.length && <div className="agenda-week-body" style={{height:(last-first)*hourHeight}}>
          <div className="agenda-hours">
            {Array.from({length:last-first}, (_,i)=>
              <span key={i} style={{top:i*hourHeight}}>{String(first+i).padStart(2,'0')}:00</span>)}
          </div>
          {columns.map((column,i)=><div key={week[i]} className={'agenda-day-column'+(week[i]===today?' today':'')}
            style={{backgroundSize:`100% ${hourHeight}px`}}>
            {column.map(block=>{
              const item = block.items[0];
              const grouped = block.items.length > 1;
              const height = (block.bottom-block.start)*hourHeight/60;
              const title = grouped ? block.items.length+' rendez-vous' : item.title;
              const time = block.startLabel+' – '+block.endLabel;
              const label = dateLabel(week[i])+' · '+time+' · '+title;
              return <button type="button" key={item.id} aria-haspopup="dialog"
                className={'agenda-event agenda-event-'+(grouped?'group':item.kind)}
                style={{top:(block.start-first*60)*hourHeight/60,height}}
                title={label} aria-label={'Voir '+label} onClick={()=>select(item.id)}>
                <strong>{height<48 && (block.startLabel+' ')}{height<48 && grouped?'×'+block.items.length:title}</strong>
                {height>=48 && <small>{time}</small>}
                {height>=72 && <span>{grouped?'Voir la liste':
                  !item.outcome && Date.parse(item.ends_at)<=now?'Passé · à renseigner':kinds[item.kind]}</span>}
              </button>;
            })}
          </div>)}
        </div>}
      </div>
    </div>
    {blocks.length ? <p className="agenda-legend">Heure locale · {zone} · Sélectionnez un créneau pour voir les détails.</p>
      : <p className="muted">Aucun rendez-vous cette semaine.</p>}
    {preview && <Dialog title={dateLabel(localParts(preview.items[0].starts_at,zone).date)+' · '+preview.startLabel+' – '+preview.endLabel}
      onClose={close}>
      <div className="workspace-activities agenda-preview">
        {preview.items.map(item=>renderAppointment(item,close))}
      </div>
    </Dialog>}
  </>;
}
