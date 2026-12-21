import { useCommercialRoutes } from '../../components/layout/Navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { mutate, request } from '../../lib/api';
import { Button, StatePanel } from '../../components/ui';
import { DataEditor, type Field } from '../../components/DataEditor';
import { useAuth } from '../auth/AuthProvider';
import { Renewals } from '../clients/Renewals';

const states: Record<string,string> = {planned:'Planifiée', today:'À échéance', late:'En retard', completed:'Réalisée', cancelled:'Annulée'};
const kinds: Record<string,string> = {call:'Appel', conversion:'Conversion', opportunity:'Conclusion de l’opportunité', other:'Autre'};
const actions = {create:'Planifier une relance', edit:'Modifier', attempt:'Sans réponse', call:'Appel réalisé', complete:'Clôturer', cancel:'Annuler la relance'};
type Action = keyof typeof actions;
const events: Record<string,string> = {create:'Création', edit:'Modification', attempt:'Sans réponse', call:'Appel réalisé', complete:'Clôture', cancel:'Annulation'};
const fields = z.object({objective:z.string(), due:z.string(), owner:z.string()});
const taskSchema = fields.extend({
  id:z.string(), kind:z.string(), state:z.string(),
  history:z.array(fields.extend({action:z.string(), reason:z.string(), at:z.string(), actor:z.string()})),
});
type Task = z.infer<typeof taskSchema>;
export const pageSchema = z.object({
  count:z.number(), previous:z.string().nullable(), next:z.string().nullable(),
  results:z.array(z.object({
    id:z.string(), version:z.number(), can_edit:z.boolean(), tasks:z.array(taskSchema),
    party_id:z.string().optional(), party_name:z.string().optional(), title:z.string().optional(), display_name:z.string().optional(),
  })),
});
type Parent = {id:string; version:number; party_id?:string};
const day = (date:string) => date.split('-').reverse().join('/');
const root = '/prospects/relances';
const destination = (opportunity:boolean) => root+'?suivi='+(opportunity?'opportunites':'prospects');

function TaskDialog({row,action,task,close,closed=false,objective='',due=''}:{
  row:Parent; action:Action; task?:Task; close:()=>void; closed?:boolean; objective?:string; due?:string;
}) {
  const cache = useQueryClient();
  const [version] = useState(row.version);
  const navigate = useNavigate();
  const options = row.party_id ? ['opportunity'] : ['conversion','call'];
  const form: Field[] = [];
  if(action==='create') form.push({name:'kind',label:'Type de relance',
    options:['other',...options.filter(k=>!closed || k==='call')].map(value=>({value,label:kinds[value]}))});
  if(action==='create' || action==='edit') {
    form.push({name:'objective',label:'Objectif',required:true},
      {name:'due',label:'Échéance',type:'date',required:true},
      {name:'owner',label:'Responsable',options:[
        ...(task ? [{value:'',label:'Conserver le responsable actuel'}] : []),
        {value:'me',label:'Moi'}, {value:'parent',label:'Responsable de la fiche'},
      ]});
  } else {
    form.push({name:'reason',label:action==='call'?'Résumé de l’appel':'Motif',required:true,maxLength:500});
    if(action==='attempt') form.push({name:'due',label:'Nouvelle échéance (facultatif)',type:'date'});
  }
  return <DataEditor title={actions[action]} fields={form} close={close}
    description={task?.objective ?? 'Seul le type choisi détermine la clôture automatique. Les autres relances restent ouvertes.'}
    initial={{objective:task?.objective ?? objective, due:action==='attempt'?'':task?.due ?? due}}
    save={async values=>{
      const path = row.party_id ? `/api/clients/${row.party_id}/opportunities/${row.id}/` : `/api/prospects/${row.id}/`;
      const data = Object.fromEntries(Object.entries(values).filter(([,v])=>v!==''));
      await mutate(path,{version,followup:{action,id:task?.id,...data}},'PATCH');
      // Keep the source list mounted until it has refreshed the parent version.
      // Navigating first can cancel its request and reopen a stale task editor on return.
      const affected=['agenda-tasks','followup-tasks','prospect-followups','prospects','opportunities','opportunity-pipeline','interactions'];
      await Promise.all(affected.map(key=>cache.invalidateQueries({queryKey:[key]})));
      if(action==='create') navigate(destination(!!row.party_id));
    }}/>;
}

export function NewFollowup(props:{row:Parent; closed:boolean; objective?:string; due?:string}) {
  const [open,setOpen] = useState(false);
  return <><Button variant="text" onClick={()=>setOpen(true)}>{actions.create}</Button>
    {open && <TaskDialog {...props} action="create" close={()=>setOpen(false)}/>}</>;
}

export function TaskCard({row,task}:{row:Parent & {can_edit:boolean};task:Task}) {
  const auth = useAuth();
  const [action,setAction] = useState<Action>();
  const buttons:Action[] = ['edit'];
  if(task.kind==='other') buttons.push('complete');
  if(task.kind==='call') {
    buttons.push('attempt');
    if(auth.can('interactions.view') && auth.can('interactions.manage')) buttons.push('call');
  }
  buttons.push('cancel');
  return <article className="card p-4 my-3 break-words">
    <div className="flex flex-wrap justify-between gap-2"><strong>{task.objective}</strong>
      <strong className={task.state==='late'?'text-red-700':''}>{states[task.state]}</strong></div>
    <p className="muted">{kinds[task.kind]} · {day(task.due)} · {task.owner}</p>
    {row.can_edit && !['completed','cancelled'].includes(task.state) &&
      <div className="flex flex-wrap gap-2">{buttons.map(k=><Button key={k} variant="text" onClick={()=>setAction(k)}>{actions[k]}</Button>)}</div>}
    <details><summary className="cursor-pointer">Historique ({task.history.length})</summary>
      <ol>{task.history.map((h,i)=><li className="my-2" key={i}>
        {new Date(h.at).toLocaleString('fr-FR',{timeZone:'Africa/Tunis'})} · {h.actor} · {events[h.action]} {h.reason && '— '+h.reason}
        <p className="muted">{h.objective} · {day(h.due)} · {h.owner}</p>
      </li>)}</ol></details>
    {action && <TaskDialog row={row} action={action} task={task} close={()=>setAction(undefined)}/>}
  </article>;
}

export function FollowupWorkspace({legacy}:{legacy:React.ReactNode}) {
  const auth = useAuth();
  const [params] = useSearchParams();
  const routes=useCommercialRoutes();
  const source = params.get('suivi');
  const prospect = auth.can('clients.view') && auth.can('prospects.view');
  const opportunity = auth.can('clients.view') && auth.can('opportunities.view');
  const renewals = auth.can('clients.view') && auth.can('clients.view_financial');
  const links = [
    ...(prospect ? [['','Prochaines actions'],['prospects','Suivi des prospects']] : []),
    ...(opportunity ? [['opportunites','Suivi des opportunités']] : []),
    ...(renewals ? [['renouvellements','Renouvellements']] : []),
  ];
  return <>
    <nav className="flex flex-wrap gap-2 mb-4" aria-label="Vues des relances">
      {links.map(([key,label])=><Link key={key} className={key===(source||'')?'button button-primary':'button'}
        aria-current={key===(source||'')?'page':undefined} to={routes.followups(key)}>{label}</Link>)}
    </nav>
    {!source ? legacy : source==='renouvellements' && renewals ? <Renewals/> :
      links.some(([key])=>key===source) ? <Tasks opportunity={source==='opportunites'}/> :
      <StatePanel kind="denied" title="Relances non autorisées"/>}
  </>;
}

function Tasks({opportunity}:{opportunity:boolean}) {
  const auth = useAuth();
  const [params,setParams] = useSearchParams();
  const routes=useCommercialRoutes();
  const source = opportunity?'opportunites':'prospects';
  const page = Number(params.get('page'))||1;
  const query = useQuery({queryKey:['followup-tasks',auth.identity?.session.id,params.toString()],
    queryFn:async({signal})=>{
      const filters = new URLSearchParams({tasks:'true',page:String(page)});
      for(const key of ['task_state','task_owner','task_from','task_to']){
        const value=params.get(key);
        if(value) filters.set(key,value);
      }
      const path=opportunity?'/api/opportunities/':'/api/prospects/follow-ups/';
      return pageSchema.parse(await request(path+'?'+filters,{signal}));
    },retry:false,refetchInterval:60000});
  function go(n:number){
    const next=new URLSearchParams(params);
    next.set('page',String(n));
    setParams(next);
  }
  return <>
    <div className="page-heading"><h1>{opportunity?'Suivi des opportunités':'Suivi des prospects'}</h1>
      <Link className="text-link" to={opportunity?routes.pipeline:routes.followups('')}>{opportunity?'Ouvrir le pipeline':'Voir les prochaines actions'}</Link></div>
    <form className="client-filters history-filters" key={params.toString()} onSubmit={e=>{
      e.preventDefault();
      const next=new URLSearchParams({suivi:source});
      new FormData(e.currentTarget).forEach((v,k)=>{if(String(v).trim()) next.set(k,String(v).trim());});
      setParams(next);
    }}>
      <div className="history-filter-fields">
        <label>Statut<select name="task_state" defaultValue={params.get('task_state')||''}>
          <option value="">Tous les statuts</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>Responsable<input name="task_owner" maxLength={150} defaultValue={params.get('task_owner')||''}/></label>
        <label>Depuis le<input type="date" name="task_from" defaultValue={params.get('task_from')||''}/></label>
        <label>Jusqu’au<input type="date" name="task_to" defaultValue={params.get('task_to')||''}/></label>
        <Button type="submit">Filtrer</Button><Link className="text-link" to={destination(opportunity)}>Réinitialiser</Link>
      </div>
      <p className="muted">Échéances et historique en heure de Tunis. Les prochaines actions restent indépendantes des relances.</p>
    </form>
    {query.isPending?<StatePanel kind="loading" title="Chargement des relances…"/>:
      query.isError?<StatePanel kind="error" title="Impossible de charger les relances" retry={()=>void query.refetch()}/>:
      !query.data.count?<StatePanel kind="empty" title="Aucune relance dans cette sélection">
        Utilisez « Planifier une relance » depuis {opportunity?'le pipeline':'les prochaines actions'}.</StatePanel>:<>
        {query.data.results.map(row=><section className="my-5" key={row.id}>
          <h2>{row.display_name ?? row.party_name+' · '+row.title}</h2>
          {opportunity
            ? row.party_id && <Link className="text-link" to={`/clients/${row.party_id}?onglet=opportunities&opportunite=${row.id}`}>Ouvrir l’opportunité</Link>
            : <Link className="text-link" to={`/clients/${row.id}`}>Ouvrir la fiche du prospect</Link>}
          {row.tasks.map(task=><TaskCard key={task.id} task={task} row={row}/>)}
        </section>)}
        <div className="pagination"><span>{query.data.count} fiche(s) · page {page}</span>
          <Button disabled={!query.data.previous} onClick={()=>go(page-1)}>Précédent</Button>
          <Button disabled={!query.data.next} onClick={()=>go(page+1)}>Suivant</Button></div>
      </>}
  </>;
}
