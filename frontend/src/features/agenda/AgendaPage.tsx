import { useEffect, useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { AgendaSources } from './AgendaSources';
import { AppointmentEditor, agendaDay, kinds, useAgendaContext } from './AppointmentEditor';
import { VisitFields, visitPayload } from '../interactions/VisitReport';
import { interactionPath } from '../interactions/interactionPath';
import { Link, useSearchParams } from 'react-router-dom';
import { request,mutate } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { Badge,Button,StatePanel } from '../../components/ui';
import { DataEditor } from '../../components/DataEditor';
import { CalendarDays,Check,ChevronDown,ChevronUp,ChevronLeft,ChevronRight,Plus } from 'lucide-react';

import { WeeklyCalendar } from './WeeklyCalendar';
import { formatDay, localParts, type Appointment } from './calendar';
type Agenda={count:number;next:string|null;previous:string|null;results:Appointment[];days:Record<string,number>;month:string;business_timezone:string;business_date:string};
function shiftDay(value:string,amount:number){const date=new Date(`${value}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+amount);return date.toISOString().slice(0,10);}
function weekDays(value:string){const day=new Date(`${value}T12:00:00Z`).getUTCDay();const start=shiftDay(value,-((day+6)%7));return Array.from({length:7},(_,index)=>shiftDay(start,index));}
function jumpTo(id:string) {
  const target=document.getElementById(id);
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'start'});
}

export function AgendaPage(){
  const auth=useAuth();const cache=useQueryClient();const [params,setParams]=useSearchParams();
  const [editor,setEditor]=useState<Appointment|'new'|null>(null);
  const [saved,setSaved]=useState<{date:string;time:string}>();
  useEffect(()=>setSaved(undefined),[params]);
  const [closing,setClosing]=useState<{item:Appointment;action:'cancel'|'complete'|'absent'}>();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),30000);
    return ()=>window.clearInterval(timer);
  },[]);
  const [narrow,setNarrow]=useState(()=>window.matchMedia('(max-width: 999px)').matches);
  const [gridChoice,setGridChoice]=useState<boolean>();
  const [moreOptions,setMoreOptions]=useState(false);
  const optionsVisible=!narrow || moreOptions || !!params.get('search');
  useEffect(()=>{
    const media=window.matchMedia('(max-width: 999px)');
    const update=()=>setNarrow(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  const showGrid=gridChoice ?? (!narrow || params.get('view')==='week');
  const archive=params.get('archive')==='true';
  const view=params.get('view')==='day'?'day':params.get('view')==='month'?'month':'week';
  function setView(mode:string){
    const next=new URLSearchParams(params);
    setGridChoice(undefined);
    next.set('view',mode); next.delete('page');
    if(mode==='day') next.set('day',anchor);
    setParams(next);
  }
  async function refresh(){
    await Promise.all(['agenda','agenda-week','agenda-today','interactions','activity','dashboard'].map(key=>cache.invalidateQueries({queryKey:[key]})));
  }
  const allowed=auth.can('clients.view')&&auth.can('interactions.view');
  const filters=new URLSearchParams(params);
  // Week pagination applies to the combined list, never to the anchor day.
  if(view==='week') filters.delete('page');
  if(view==='day'&&!params.has('day')&&params.has('month'))filters.set('day',params.get('month')+'-01');
  const query=useQuery({queryKey:['agenda',auth.identity?.session.id,filters.toString()],queryFn:({signal})=>request<Agenda>(`/api/agenda/?${filters}`,{signal}),enabled:allowed,retry:false});
  const context=useAgendaContext(allowed);
  const known=query.isError?undefined:query.data;
  const anchor=known?(filters.get('day')??(known.business_date.startsWith(known.month)?known.business_date:`${known.month}-01`)):'';
  const week=anchor?weekDays(anchor):[];
  const weekQuery=useQuery({
    queryKey:['agenda-week',auth.identity?.session.id,archive,week[0],params.get('search')??''],
    enabled:allowed&&view==='week'&&week.length===7,retry:false,
    queryFn:({signal})=>Promise.all(week.map(async day=>{
      const filter=new URLSearchParams({month:day.slice(0,7),day,archive:String(archive),page_size:'50'});
      if(params.get('search')) filter.set('search',params.get('search')!);
      const read=()=>request<Agenda>('/api/agenda/?'+filter,{signal});
      let response=await read();
      const results=[...response.results];
      for(let page=2;response.next;page++){
        filter.set('page',String(page));
        response=await read();
        results.push(...response.results);
      }
      return {...response,results};
    })),
  });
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
  const current=editor&&editor!=='new'?editor:null;
  const start=current?localParts(current.starts_at,zone):null;const end=current?localParts(current.ends_at,zone):null;
  const allWeek=weekQuery.isError?[]:Array.from(new Map(
    (weekQuery.data??[]).flatMap(day=>day.results).map(item=>[item.id,item])
  ).values());
  const pageSize=50;
  const requestedPage=Math.max(1,Math.floor(Number(params.get('page')))||1);
  const page=view==='week'?Math.min(requestedPage,Math.ceil(allWeek.length/pageSize)||1):requestedPage;
  const list=view==='week'?{
    count:allWeek.length,results:allWeek.slice((page-1)*pageSize,page*pageSize),
    previous:page>1,next:page*pageSize<allWeek.length,
  }:data;
  const openDay=(day:string)=>{
    const next=new URLSearchParams(params);
    next.set('view','day');
    next.set('month',day.slice(0,7));
    next.set('day',day);
    next.delete('page');
    setParams(next);
  };
  const navigateWeek=(amount:number)=>{
    if(view==='month'){
      const adjacent=new Date(month+'-01T12:00:00Z');
      adjacent.setUTCMonth(adjacent.getUTCMonth()+amount);
      filter('month',adjacent.toISOString().slice(0,7));return;
    }
    const day=shiftDay(anchor,amount*(view==='day'?1:7));const next=new URLSearchParams(params);next.set('month',day.slice(0,7));next.set('day',day);next.delete('page');setParams(next);};
  function renderAppointment(item:Appointment,dismiss?:()=>void) {
      const start=localParts(item.starts_at,zone),end=localParts(item.ends_at,zone);
      const started=Date.parse(item.starts_at)<=now;
      const needsParty=item.kind==='visit'&&!item.party_id;
      return <article key={item.id}><div><h3>{item.title}</h3>
      {!item.outcome && (Date.parse(item.ends_at)<=now
        ? <Badge tone="amber">Passé · à renseigner</Badge>
        : Date.parse(item.starts_at)<=now ? <Badge tone="green">En cours</Badge> : <Badge tone="blue">À venir</Badge>)}
      <p>{start.date.split('-').reverse().join('/')} · {start.time}–{end.time} · {kinds[item.kind]}</p><p className="history-notes">{item.notes}</p>
      {item.party_id && <Link className="text-link" to={item.outcome?.state==='completed'
        ? interactionPath(item.party_id,item.kind,item.outcome.interaction_id)
        : '/clients/'+item.party_id}>{item.party_name}</Link>}
      {item.outcome && <p>{item.outcome.state==='completed'?'Réalisé':item.outcome.state==='absent'?'Absent':'Annulé'} · {new Date(item.outcome.at).toLocaleString('fr-FR',{timeZone:zone})} · {item.outcome.reason??item.outcome.summary??'Consulter les interactions de la fiche'}</p>}
      {item.can_edit && !started && <p className="muted">Clôture possible à partir de {start.time} le {start.date.split('-').reverse().join('/')}.</p>}
      {item.can_edit && needsParty && <p className="muted">Utilisez « Modifier » pour associer une fiche avant de rédiger le rapport de visite.</p>}
      </div>{item.can_edit&&<div className="flex flex-wrap gap-2" role="group"
        aria-label={`Actions · ${item.title} · ${formatDay(start.date,{dateStyle:'long'})} à ${start.time}`}>
        <Button variant="text" onClick={()=>{dismiss?.();setEditor(item);}} aria-label={`Modifier ${item.title}`}>Modifier</Button>
        <Button variant="text" disabled={!started||needsParty} onClick={()=>{dismiss?.();setClosing({item,action:'complete'});}}>Terminer</Button>
        <Button variant="text" onClick={()=>{dismiss?.();setClosing({item,action:'cancel'});}}>Annuler le rendez-vous</Button>
        {item.kind==='visit' && <Button variant="text" disabled={!started} onClick={()=>{dismiss?.();setClosing({item,action:'absent'});}}>Signaler une absence</Button>}
      </div>}</article>;
  }
  const weekReady=view==='week' && weekQuery.isSuccess;
  return <>
    <div className="page-heading agenda-heading"><div><p className="page-eyebrow">AICED · ACTIVITÉ</p><h1>Agenda commercial</h1><p className="page-subtitle">Agenda personnel · {zone}</p></div><Button variant="primary" disabled={!context.data.organizations.length} onClick={()=>setEditor('new')}><Plus size={16}/>Nouveau rendez-vous</Button></div>
    <nav className="agenda-shortcuts" aria-label="Accès rapide à l’agenda">
      <Button disabled={view==='week'&&!weekReady} onClick={()=>jumpTo('agenda-appointments')}>{narrow?'Liste':'Voir les rendez-vous'}</Button>
      <Button onClick={()=>jumpTo('agenda-reminders')}>{narrow?'Relances':'Voir les relances'}</Button>
      {weekReady && <Button aria-label={showGrid?'Masquer la grille':'Afficher la grille'} aria-expanded={showGrid} onClick={()=>setGridChoice(!showGrid)}>
        {narrow?<>{showGrid?<ChevronUp size={15}/>:<ChevronDown size={15}/>}Grille</>:showGrid?'Masquer la grille':'Afficher la grille'}
      </Button>}
    </nav>
    <div className="agenda-toolbar"><div className="agenda-navigation"><Button onClick={()=>{const next=new URLSearchParams(params);next.set('month',data.business_date.slice(0,7));next.set('day',data.business_date);next.delete('page');setParams(next);}}>Aujourd’hui</Button><button type="button" className="agenda-arrow" aria-label={view==='day'?'Jour précédent':view==='month'?'Mois précédent':'Semaine précédente'} onClick={()=>navigateWeek(-1)}><ChevronLeft size={18}/></button><button type="button" className="agenda-arrow" aria-label={view==='day'?'Jour suivant':view==='month'?'Mois suivant':'Semaine suivante'} onClick={()=>navigateWeek(1)}><ChevronRight size={18}/></button><strong>{view==='day'?formatDay(anchor,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):view==='week'?`${formatDay(week[0],{day:'numeric',month:'long'})} – ${formatDay(week[6],{day:'numeric',month:'long',year:'numeric'})}`:formatDay(`${month}-01`,{month:'long',year:'numeric'})}</strong></div><div className="agenda-toolbar-end">{!narrow && <label className="agenda-month-label">Mois<input aria-label="Mois" type="month" min="1900-01" max="9998-12" value={month} onChange={e=>filter('month',e.target.value)}/></label>}<div className="agenda-view-switch" aria-label="Affichage de l’agenda"><button type="button" className={view==='day'?'selected':''} aria-pressed={view==='day'} onClick={()=>setView('day')}>Jour</button><button type="button" className={view==='week'?'selected':''} aria-pressed={view==='week'} onClick={()=>setView('week')}>Semaine</button><button type="button" className={view==='month'?'selected':''} aria-pressed={view==='month'} onClick={()=>setView('month')}>Mois</button></div></div></div>
    {saved && <p role="status" className="availability-note">
      Rendez-vous enregistré le {formatDay(saved.date,{dateStyle:'long'})} à {saved.time}.{' '}
      <Link className="text-link" to={agendaDay(saved.date)}>Voir la journée sans filtres</Link>
    </p>}
    <div className="agenda-list-controls">
      {narrow && !params.get('search') && <Button aria-expanded={moreOptions} onClick={()=>setMoreOptions(!moreOptions)}>
        {moreOptions?'Masquer les filtres':'Filtres'}
      </Button>}
      {narrow && params.get('search') && <Button onClick={()=>filter('search','')}>Effacer la recherche</Button>}
      {view==='day' && <Button variant="text" onClick={()=>setView('week')}>Toute la semaine</Button>}
      <Button variant="text" onClick={()=>{
      const next=new URLSearchParams(params);next.delete('day');next.delete('page');next.set('view','month');setParams(next);
    }}>Tout le mois</Button></div>
    {narrow && optionsVisible && <label className="agenda-month-label">Mois<input aria-label="Mois" type="month" min="1900-01" max="9998-12" value={month} onChange={e=>filter('month',e.target.value)}/></label>}
    <div className="agenda-filters flex flex-wrap gap-3 items-center my-3">
      <Button aria-pressed={!archive} variant={archive?'text':'primary'} onClick={()=>filter('archive','')}>{!archive&&<Check size={15} aria-hidden="true"/>}Rendez-vous ouverts</Button>
      <Button aria-pressed={archive} variant={archive?'primary':'text'} onClick={()=>filter('archive','true')}>{archive&&<Check size={15} aria-hidden="true"/>}Historique</Button>
      <form className={optionsVisible?'agenda-search flex flex-wrap gap-2':'hidden'} key={params.get('search')} onSubmit={e=>{e.preventDefault();filter('search',String(new FormData(e.currentTarget).get('search')).trim());}}>
        <input name="search" aria-label="Rechercher dans l’agenda" defaultValue={params.get('search')??''} placeholder="Titre, notes ou dossier" maxLength={200}/>
        <Button type="submit">Rechercher</Button>
      </form>
    </div>
    {optionsVisible&&<p className="availability-note">Rendez-vous privés. Les chevauchements sont autorisés. Aucun envoi automatique. Agenda d’équipe indisponible.</p>}
    {(view==='month'||(view==='week'&&(!weekReady||showGrid))) && <div className="agenda-layout">
      <section className="card agenda-calendar" aria-label={view==='week'?'Calendrier hebdomadaire':'Calendrier mensuel'}>
      {view==='month'?<div className="agenda-grid">{['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(day=><strong key={day}>{day}</strong>)}{Array.from({length:offset},(_,i)=><span key={'blank'+i}/>)}{Array.from({length},(_,i)=>{const day=`${month}-${String(i+1).padStart(2,'0')}`;return <button key={day} className={params.get('day')===day?'agenda-selected':''} aria-label={`${day} : ${data.days[day]??0} rendez-vous`} aria-pressed={params.get('day')===day} onClick={()=>filter('day',day)}><span>{i+1}</span><small>{data.days[day]??0}</small></button>;})}</div>:
        weekQuery.isPending?<StatePanel kind="loading" title="Chargement de la semaine…"/>:
        weekQuery.isError?<StatePanel kind="error" title="Semaine inaccessible" retry={()=>void weekQuery.refetch()}>{weekQuery.error.message}</StatePanel>:
        <WeeklyCalendar week={week} days={weekQuery.data} today={data.business_date} zone={zone}
          now={now} openDay={openDay} renderAppointment={renderAppointment}/>}
    </section><aside className="agenda-sidebar"><section className="card agenda-side-card"><h2>{archive?'Aujourd’hui · hors historique':'À faire aujourd’hui'}</h2><p className="card-subtitle">{formatDay(data.business_date,{weekday:'long',day:'numeric',month:'long'})} · rendez-vous ouverts</p>{todayQuery.isPending?<p className="muted">Chargement…</p>:todayQuery.isError?<p className="muted">Agenda du jour indisponible.</p>:todayQuery.data?.results.length?<div className="agenda-today-list">{todayQuery.data.results.map(item=><div key={item.id}><strong>{localParts(item.starts_at,zone).time}</strong><p>{item.title}</p><span>{kinds[item.kind]} · {localParts(item.ends_at,zone).time}</span></div>)}{todayQuery.data.next&&<p>Plus de 50 rendez-vous : consultez la liste.</p>}</div>:<p className="muted">Aucun rendez-vous aujourd’hui.</p>}</section><section className="card agenda-side-card"><h2><CalendarDays size={17}/> Votre mois</h2><strong className="agenda-month-total">{Object.values(data.days).reduce((total,value)=>total+value,0)} événements</strong><p className="muted">{archive?'Rendez-vous archivés':'Rendez-vous personnels planifiés'} · {formatDay(`${month}-01`,{month:'long',year:'numeric'})}</p></section></aside></div>}
    {!(view==='week'&&(weekQuery.isPending||weekQuery.isError))&&<section className="card workspace-card">
      <h2 id="agenda-appointments" tabIndex={-1}>{view==='day'?'Programme du jour':'Liste chronologique'}
        {view==='week'
          ? ' · '+formatDay(week[0],{day:'numeric',month:'long'})+' – '+formatDay(week[6],{day:'numeric',month:'long',year:'numeric'})
          : (view==='day'||params.get('day'))?' · '+formatDay(anchor,{dateStyle:'long'}):''}
      </h2>
      <p className="muted">{list.count} rendez-vous dans la sélection.</p>
      {!list.results.length?<StatePanel kind="empty" title="Aucun rendez-vous dans cette sélection"/>:
        <div className="workspace-activities">{list.results.map(item=>renderAppointment(item))}</div>}
    <div className="pagination"><span>Page {page}</span><div><Button disabled={!list.previous} onClick={()=>{const next=new URLSearchParams(params);next.set('page',String(page-1));setParams(next);}}>Précédent</Button><Button disabled={!list.next} onClick={()=>{const next=new URLSearchParams(params);next.set('page',String(page+1));setParams(next);}}>Suivant</Button></div></div></section>}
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
    {editor&&<AppointmentEditor context={context.data} editing={!!current}
      linkedName={current?.party_id ? current.party_name || 'Fiche associée' : undefined}
      initial={{
        title:current?.title??'',kind:current?.kind??'meeting',notes:current?.notes??'',
        date:start?.date??anchor,start_time:start?.time??'09:00',end_time:end?.time??'10:00',
      }}
      close={()=>setEditor(null)} save={async values=>{
        await mutate(current?`/api/agenda/${current.id}/`:'/api/agenda/',
          {...values,...(current?{version:current.version}:{})},current?'PATCH':'POST');
        await refresh();
        setSaved({date:values.date,time:values.start_time});
      }}/>}
  </>;
}
