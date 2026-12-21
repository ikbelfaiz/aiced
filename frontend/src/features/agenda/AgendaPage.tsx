import { useEffect, useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { AgendaSources, PartyPicker } from './AgendaSources';
import { VisitFields, visitPayload } from '../interactions/VisitReport';
import { Link, useSearchParams } from 'react-router-dom';
import { request,mutate } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { Badge,Button,StatePanel } from '../../components/ui';
import { DataEditor,type Field } from '../../components/DataEditor';
import { CalendarDays,ChevronLeft,ChevronRight,Plus } from 'lucide-react';

type Appointment={party_id?:string;party_name?:string;outcome?:{interaction_id?:string;state:string;at:string;reason?:string;summary?:string};id:string;organization_id:string;title:string;kind:string;notes:string;starts_at:string;ends_at:string;version:number;can_edit:boolean};
type Agenda={count:number;next:string|null;previous:string|null;results:Appointment[];days:Record<string,number>;month:string;business_timezone:string;business_date:string};
type Context={organizations:{id:string;name:string}[];business_timezone:string;business_date:string};
const kinds:Record<string,string>={call:'Appel / relance',email:'Email à préparer',meeting:'Rendez-vous',visit:'Visite',internal:'Réunion interne'};
function localParts(value:string,zone:string){const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));const get=(key:string)=>parts.find(p=>p.type===key)!.value;return {date:`${get('year')}-${get('month')}-${get('day')}`,time:`${get('hour')}:${get('minute')}`};}
function shiftDay(value:string,amount:number){const date=new Date(`${value}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+amount);return date.toISOString().slice(0,10);}
function weekDays(value:string){const day=new Date(`${value}T12:00:00Z`).getUTCDay();const start=shiftDay(value,-((day+6)%7));return Array.from({length:7},(_,index)=>shiftDay(start,index));}
function formatDay(value:string,options:Intl.DateTimeFormatOptions){return new Date(`${value}T12:00:00Z`).toLocaleDateString('fr-FR',{...options,timeZone:'UTC'});}
function minutes(time:string){const [hour,minute]=time.split(':').map(Number);return hour*60+minute;}
function arrange(items:Appointment[],zone:string){const lanes:number[]=[];return items.map(item=>{const start=minutes(localParts(item.starts_at,zone).time),end=minutes(localParts(item.ends_at,zone).time);let lane=lanes.findIndex(lastEnd=>lastEnd<=start);if(lane<0)lane=lanes.length;lanes[lane]=end;return {item,start,end,lane};}).map(item=>({...item,lanes:Math.min(3,lanes.length)}));}

export function AgendaPage(){
  const auth=useAuth();const cache=useQueryClient();const [params,setParams]=useSearchParams();
  const [editor,setEditor]=useState<Appointment|'new'|null>(null);
  const [closing,setClosing]=useState<{item:Appointment;action:'cancel'|'complete'|'absent'}>();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),30000);
    return ()=>window.clearInterval(timer);
  },[]);
  const archive=params.get('archive')==='true';
  const view=params.get('view')==='day'?'day':params.get('view')==='month'?'month':'week';
  function setView(mode:string){
    const next=new URLSearchParams(params);
    next.set('view',mode); next.delete('page');
    if(mode==='day') next.set('day',anchor);
    setParams(next);
  }
  async function refresh(){
    await Promise.all(['agenda','agenda-week','agenda-today','interactions','activity','dashboard'].map(key=>cache.invalidateQueries({queryKey:[key]})));
  }
  const allowed=auth.can('clients.view')&&auth.can('interactions.view');
  const filters=new URLSearchParams(params);
  if(view==='day'&&!params.has('day')&&params.has('month'))filters.set('day',params.get('month')+'-01');
  const query=useQuery({queryKey:['agenda',auth.identity?.session.id,params.toString()],queryFn:({signal})=>request<Agenda>(`/api/agenda/?${filters}`,{signal}),enabled:allowed,retry:false});
  const context=useQuery({queryKey:['agenda-context',auth.identity?.session.id],queryFn:({signal})=>request<Context>('/api/agenda/context/',{signal}),enabled:allowed,retry:false});
  const known=query.isError?undefined:query.data;
  const anchor=known?(filters.get('day')??(known.business_date.startsWith(known.month)?known.business_date:`${known.month}-01`)):'';
  const week=anchor?weekDays(anchor):[];
  const weekQuery=useQuery({queryKey:['agenda-week',auth.identity?.session.id,archive,week[0],params.get('search')??''],queryFn:({signal})=>Promise.all(week.map(day=>{const filter=new URLSearchParams({month:day.slice(0,7),day,archive:String(archive),page_size:'50'});if(params.get('search'))filter.set('search',params.get('search')!);return request<Agenda>(`/api/agenda/?${filter}`,{signal});})),enabled:allowed&&view==='week'&&week.length===7,retry:false});
  const todayQuery=useQuery({queryKey:['agenda-today',auth.identity?.session.id,known?.business_date,params.get('search')??''],queryFn:({signal})=>{const day=known!.business_date;const filter=new URLSearchParams({month:day.slice(0,7),day,page_size:'50'});if(params.get('search'))filter.set('search',params.get('search')!);return request<Agenda>(`/api/agenda/?${filter}`,{signal});},enabled:allowed&&!!known,retry:false});
  function filter(key:string,value:string){const next=new URLSearchParams(params);next.delete('page');if(key==='month'){
    if(view==='day'&&value)next.set('day',value+'-01');else next.delete('day');
  }if(value)next.set(key,value);else next.delete(key);setParams(next);}
  const zone=query.data?.business_timezone??context.data?.business_timezone??'Africa/Tunis';
  if(!allowed)return <StatePanel kind="denied" title="Agenda non autorisé">Les habilitations clients et interactions sont requises.</StatePanel>;
  if(query.isError||context.isError)return <StatePanel kind="error" title="Agenda inaccessible" retry={()=>{void query.refetch();void context.refetch();}}>{query.error?.message??context.error?.message}</StatePanel>;
  if(query.isPending||context.isPending)return <StatePanel kind="loading" title="Chargement de l’agenda…"/>;
  const data=query.data;const month=data.month;
  const [year,monthNumber]=month.split('-').map(Number);
  const length=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
  const offset=(new Date(Date.UTC(year,monthNumber-1,1)).getUTCDay()+6)%7;
  const fields:Field[]=[...(editor==='new'?[{name:'organization_id',label:'Organisation',required:true,options:context.data.organizations.map(o=>({value:o.id,label:o.name}))}]:[]),
    {name:'title',label:'Titre',required:true,maxLength:160},{name:'kind',label:'Type d’activité',options:Object.entries(kinds).map(([value,label])=>({value,label}))},
    {name:'date',label:'Date du rendez-vous',type:'date',required:true},{name:'start_time',label:'Heure de début',type:'time',required:true},{name:'end_time',label:'Heure de fin',type:'time',required:true},
    {name:'notes',label:'Notes personnelles',type:'textarea',maxLength:5000}];
  const current=editor&&editor!=='new'?editor:null;
  const start=current?localParts(current.starts_at,zone):null;const end=current?localParts(current.ends_at,zone):null;
  const allWeek=weekQuery.isError?[]:(weekQuery.data??[]).flatMap(day=>day.results);
  const firstHour=Math.min(9,...allWeek.map(item=>Math.floor(minutes(localParts(item.starts_at,zone).time)/60)));
  const lastHour=Math.max(18,...allWeek.map(item=>Math.ceil(minutes(localParts(item.ends_at,zone).time)/60)));
  const rowHeight=68, timelineHeight=(lastHour-firstHour)*rowHeight;
  const navigateWeek=(amount:number)=>{
    if(view==='month'){
      const adjacent=new Date(month+'-01T12:00:00Z');
      adjacent.setUTCMonth(adjacent.getUTCMonth()+amount);
      filter('month',adjacent.toISOString().slice(0,7));return;
    }
    const day=shiftDay(anchor,amount*(view==='day'?1:7));const next=new URLSearchParams(params);next.set('month',day.slice(0,7));next.set('day',day);next.delete('page');setParams(next);};
  return <>
    <div className="page-heading"><div><p className="page-eyebrow">AICED · ACTIVITÉ</p><h1>Agenda commercial</h1><p className="page-subtitle">Rendez-vous et activités planifiées personnels · {zone}</p></div><Button variant="primary" disabled={!context.data.organizations.length} onClick={()=>setEditor('new')}><Plus size={16}/>Nouveau rendez-vous</Button></div>
    <div className="agenda-toolbar"><div className="agenda-navigation"><Button onClick={()=>{const next=new URLSearchParams(params);next.set('month',data.business_date.slice(0,7));next.set('day',data.business_date);next.delete('page');setParams(next);}}>Aujourd’hui</Button><button type="button" className="agenda-arrow" aria-label={view==='day'?'Jour précédent':view==='month'?'Mois précédent':'Semaine précédente'} onClick={()=>navigateWeek(-1)}><ChevronLeft size={18}/></button><button type="button" className="agenda-arrow" aria-label={view==='day'?'Jour suivant':view==='month'?'Mois suivant':'Semaine suivante'} onClick={()=>navigateWeek(1)}><ChevronRight size={18}/></button><strong>{view==='day'?formatDay(anchor,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):view==='week'?`${formatDay(week[0],{day:'numeric',month:'long'})} – ${formatDay(week[6],{day:'numeric',month:'long',year:'numeric'})}`:formatDay(`${month}-01`,{month:'long',year:'numeric'})}</strong></div><div className="agenda-toolbar-end"><label className="agenda-month-label">Mois<input aria-label="Mois" type="month" min="1900-01" max="9998-12" value={month} onChange={e=>filter('month',e.target.value)}/></label><div className="agenda-view-switch" aria-label="Affichage de l’agenda"><button type="button" className={view==='day'?'selected':''} aria-pressed={view==='day'} onClick={()=>setView('day')}>Jour</button><button type="button" className={view==='week'?'selected':''} aria-pressed={view==='week'} onClick={()=>setView('week')}>Semaine</button><button type="button" className={view==='month'?'selected':''} aria-pressed={view==='month'} onClick={()=>setView('month')}>Mois</button></div></div></div>
    <div className="flex flex-wrap gap-3 items-center my-3">
      <Button variant={archive?'text':'primary'} onClick={()=>filter('archive','')}>Rendez-vous ouverts</Button>
      <Button variant={archive?'primary':'text'} onClick={()=>filter('archive','true')}>Historique</Button>
      <form className="agenda-search flex flex-wrap gap-2" key={params.get('search')} onSubmit={e=>{e.preventDefault();filter('search',String(new FormData(e.currentTarget).get('search')).trim());}}>
        <input name="search" aria-label="Rechercher dans l’agenda" defaultValue={params.get('search')??''} placeholder="Titre, notes ou dossier" maxLength={200}/>
        <Button type="submit">Rechercher</Button>
      </form>
    </div>
    <p className="availability-note">Rendez-vous privés. Les chevauchements sont autorisés. Aucun envoi automatique. Agenda d’équipe indisponible.</p>
    {view!=='day' && <div className="agenda-layout"><section className="card agenda-calendar" aria-label={view==='week'?'Calendrier hebdomadaire':'Calendrier mensuel'}>
      {view==='month'?<div className="agenda-grid">{['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(day=><strong key={day}>{day}</strong>)}{Array.from({length:offset},(_,i)=><span key={'blank'+i}/>)}{Array.from({length},(_,i)=>{const day=`${month}-${String(i+1).padStart(2,'0')}`;return <button key={day} className={params.get('day')===day?'agenda-selected':''} aria-label={`${day} : ${data.days[day]??0} rendez-vous`} aria-pressed={params.get('day')===day} onClick={()=>filter('day',day)}><span>{i+1}</span><small>{data.days[day]??0}</small></button>;})}</div>:
        weekQuery.isPending?<StatePanel kind="loading" title="Chargement de la semaine…"/>:weekQuery.isError?<StatePanel kind="error" title="Semaine inaccessible" retry={()=>void weekQuery.refetch()}>{weekQuery.error.message}</StatePanel>:<><p className="agenda-scroll-hint">Faites défiler horizontalement pour voir toute la semaine.</p><div className="agenda-week-scroll" tabIndex={0} aria-label="Calendrier hebdomadaire, défilement horizontal"><div className="agenda-week-table"><div className="agenda-week-header"><span/>{week.map(day=><button key={day} type="button" className={day===data.business_date?'today':''} onClick={()=>{const next=new URLSearchParams(params);next.set('month',day.slice(0,7));next.set('day',day);next.delete('page');setParams(next);}}>{formatDay(day,{weekday:'short',day:'numeric'})}</button>)}</div><div className="agenda-week-body" style={{height:timelineHeight}}><div className="agenda-hours">{Array.from({length:lastHour-firstHour},(_,i)=><span key={i} style={{top:i*rowHeight}}>{String(firstHour+i).padStart(2,'0')}:00</span>)}</div>{week.map((day,index)=>{const arranged=arrange(weekQuery.data[index].results,zone);const hidden=arranged.filter(item=>item.lane>=3).length;return <div className={`agenda-day-column ${day===data.business_date?'today':''}`} key={day} style={{backgroundSize:`100% ${rowHeight}px`}}>{arranged.filter(item=>item.lane<3).map(({item,start:begin,end:finish,lane,lanes})=><button type="button" key={item.id} className={`agenda-event agenda-event-${item.kind}`} disabled={!item.can_edit} aria-label={`${item.can_edit?'Modifier':'Voir'} ${item.title}`} onClick={()=>setEditor(item)} style={{top:(begin-firstHour*60)*rowHeight/60,height:Math.max(26,(finish-begin)*rowHeight/60),left:`calc(${lane*100/lanes}% + 3px)`,width:`calc(${100/lanes}% - 6px)`}}><span>{!item.outcome && Date.parse(item.ends_at)<=now?'Passé · à renseigner':kinds[item.kind]}</span><strong>{item.title}</strong><small>{localParts(item.starts_at,zone).time} – {localParts(item.ends_at,zone).time}</small></button>)}{(hidden>0||weekQuery.data[index].next)&&<button type="button" className="agenda-more" onClick={()=>{const next=new URLSearchParams(params);next.set('month',day.slice(0,7));next.set('day',day);next.delete('page');setParams(next);}}>{hidden>0?`${hidden} masqué(s) · `:''}{weekQuery.data[index].next?'Plus de 50 · ':''}Voir la liste</button>}</div>;})}</div></div></div><div className="agenda-legend"><span>Rendez-vous / visite</span><span>Appel / email</span><small>Horaires : {zone}</small></div></>}
    </section><aside className="agenda-sidebar"><section className="card agenda-side-card"><h2>À faire aujourd’hui</h2><p className="card-subtitle">{formatDay(data.business_date,{weekday:'long',day:'numeric',month:'long'})} · rendez-vous personnels</p>{todayQuery.isPending?<p className="muted">Chargement…</p>:todayQuery.isError?<p className="muted">Agenda du jour indisponible.</p>:todayQuery.data?.results.length?<div className="agenda-today-list">{todayQuery.data.results.map(item=><div key={item.id}><strong>{localParts(item.starts_at,zone).time}</strong><p>{item.title}</p><span>{kinds[item.kind]} · {localParts(item.ends_at,zone).time}</span></div>)}{todayQuery.data.next&&<p>Plus de 50 rendez-vous : consultez la liste.</p>}</div>:<p className="muted">Aucun rendez-vous aujourd’hui.</p>}</section><section className="card agenda-side-card"><h2><CalendarDays size={17}/> Votre mois</h2><strong className="agenda-month-total">{Object.values(data.days).reduce((total,value)=>total+value,0)} événements</strong><p className="muted">{archive?'Rendez-vous archivés':'Rendez-vous personnels planifiés'} · {formatDay(`${month}-01`,{month:'long',year:'numeric'})}</p></section></aside></div>}
    <div className="agenda-list-controls"><Button variant="text" onClick={()=>{
      const next=new URLSearchParams(params);next.delete('day');next.delete('page');next.set('view','month');setParams(next);
    }}>Tout le mois</Button></div>
    <section className="card workspace-card"><h2>{view==='day'?'Programme du jour':'Liste chronologique'}{params.get('day')?` · ${params.get('day')}`:''}</h2><p className="muted">{data.count} rendez-vous dans la sélection.</p>
    {!data.results.length?<StatePanel kind="empty" title="Aucun rendez-vous dans cette sélection"/>:<div className="workspace-activities">{data.results.map(item=>{const start=localParts(item.starts_at,zone),end=localParts(item.ends_at,zone);return <article key={item.id}><div><h3>{item.title}</h3>
      {!item.outcome && (Date.parse(item.ends_at)<=now
        ? <Badge tone="amber">Passé · à renseigner</Badge>
        : Date.parse(item.starts_at)<=now ? <Badge tone="green">En cours</Badge> : <Badge tone="blue">À venir</Badge>)}
      <p>{start.date.split('-').reverse().join('/')} · {start.time}–{end.time} · {kinds[item.kind]}</p><p className="history-notes">{item.notes}</p>
      {item.party_id && <Link className="text-link" to={'/clients/'+item.party_id+(item.outcome?.state==='completed'?'?onglet=interactions':'')+
        (item.kind==='visit'&&item.outcome?.interaction_id?'&visite='+item.outcome.interaction_id:'')}>{item.party_name}</Link>}
      {item.outcome && <p>{item.outcome.state==='completed'?'Réalisé':item.outcome.state==='absent'?'Absent':'Annulé'} · {new Date(item.outcome.at).toLocaleString('fr-FR',{timeZone:zone})} · {item.outcome.reason??item.outcome.summary??'Consulter les interactions de la fiche'}</p>}
      </div>{item.can_edit&&<div className="flex flex-wrap gap-2">
        <Button variant="text" onClick={()=>setEditor(item)} aria-label={`Modifier ${item.title}`}>Modifier</Button>
        <Button variant="text" onClick={()=>setClosing({item,action:'complete'})}>Terminer</Button>
        <Button variant="text" onClick={()=>setClosing({item,action:'cancel'})}>Annuler le rendez-vous</Button>
        {item.kind==='visit' && <Button variant="text" onClick={()=>setClosing({item,action:'absent'})}>Signaler une absence</Button>}
      </div>}</article>;})}</div>}
    <div className="pagination"><span>Page {Number(params.get('page')??1)}</span><div><Button disabled={!data.previous} onClick={()=>{const next=new URLSearchParams(params);next.set('page',String(Number(params.get('page')??1)-1));setParams(next);}}>Précédent</Button><Button disabled={!data.next} onClick={()=>{const next=new URLSearchParams(params);next.set('page',String(Number(params.get('page')??1)+1));setParams(next);}}>Suivant</Button></div></div></section>
    <AgendaSources period={{
      from:view==='week'?week[0]:view==='day'?anchor:month+'-01',
      to:view==='week'?week[6]:view==='day'?anchor:month+'-'+length,
      archive,mine:params.get('scope')!=='visible',search:params.get('search')??'',
    }} toggle={()=>filter('scope',params.get('scope')==='visible'?'':'visible')}/>
    {closing && <DataEditor title={closing.action==='absent'?'Signaler une absence':closing.action==='cancel'?'Annuler le rendez-vous':'Terminer le rendez-vous'}
      description={closing.action==='complete'&&closing.item.party_id?'Une interaction sera enregistrée sur la fiche à l’heure de début prévue.':'Le résultat restera dans votre historique personnel.'}
      fields={[{name:'summary',type:'textarea',required:true,label:closing.action==='absent'?'Motif de l’absence':closing.action==='cancel'?'Motif d’annulation':
        ({call:'Résumé de l’appel',email:'Résumé de l’e-mail',visit:'Rapport de visite'} as Record<string,string>)[closing.item.kind]??'Compte rendu'}]}
      close={()=>setClosing(undefined)} save={async values=>{
        const payload={...values,version:closing.item.version,action:closing.action};
        if(closing.action==='complete' && closing.item.kind==='visit') await visitPayload(payload);
        await mutate('/api/agenda/'+closing.item.id+'/',payload,'PATCH');
        await refresh();
      }}>
        {closing.action==='complete' && closing.item.kind==='visit' && <>
          <p>{closing.item.party_name??'Associez une fiche via Modifier avant de terminer la visite.'} · {new Date(closing.item.starts_at).toLocaleString('fr-FR',{timeZone:zone})}</p>
          <VisitFields title={closing.item.title}/>
        </>}
      </DataEditor>}
    {editor&&<DataEditor title={current?'Modifier un rendez-vous':'Nouveau rendez-vous'} description={`Heures locales ${zone}. Début et fin le même jour. Aucun participant ni rappel automatique.`} fields={fields} initial={{title:current?.title??'',kind:current?.kind??'meeting',notes:current?.notes??'',date:start?.date??params.get('day')??(data.business_date.startsWith(month)?data.business_date:month+'-01'),start_time:start?.time??'09:00',end_time:end?.time??'10:00'}} close={()=>setEditor(null)} save={async values=>{await mutate(current?`/api/agenda/${current.id}/`:'/api/agenda/',{...values,...(current?{version:current.version}:{})},current?'PATCH':'POST');await refresh();
    }}>{!current?.party_id && <PartyPicker/>}</DataEditor>}
  </>;
}
