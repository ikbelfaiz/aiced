import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, StatePanel } from '../../components/ui';
import { DataEditor, type Field } from '../../components/DataEditor';
import { request, mutate, type Page } from '../../lib/api';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuth } from '../auth/AuthProvider';

const api = '/api/clients/renewals/';
const labels = {planned:'Prévu', due:'À renouveler', late:'En retard', renewed:'Renouvelé', declined:'Non renouvelé'};
const actions = {create:'Nouvel engagement', edit:'Modifier', renew:'Renouveler', decline:'Ne pas renouveler'};
const events = {create:'Création', edit:'Modification', renew:'Renouvellement', decline:'Non-renouvellement'};
type Action = keyof typeof actions;
type Snapshot = {product:string; owner:string; due:string; reminder:string; effective:string|null};
type Renewal = Snapshot & {
  id:string; party_id:string; party_name:string; reference:string; account:string|null;
  status:keyof typeof labels; version:number; can_edit:boolean;
  reminder_state:'late'|'planned'|'due'|'completed'|'cancelled';
  history:(Snapshot & {actor:string; at:string; action:Action; reason:string})[];
};
type Results = Page<Renewal> & {cohort:{due:number;renewed:number;rate:number|null};business_date:string};
type Period = {from:string;to:string;mine:boolean;archive:boolean;search:string};
type Editor = {action:'create';party:string}|{action:Exclude<Action,'create'>;row:Renewal};
const day = (value:string)=>value.split('-').reverse().join('/');

function AccountPicker({party}:{party:string}){
  const auth=useAuth();
  const [source,setSource]=useState('');
  const [page,setPage]=useState(1);
  const query=useQuery({
    queryKey:['renewal-accounts',auth.identity?.session.id,party,source,page],
    enabled:!!source,retry:false,
    queryFn:async({signal})=>{
      const data=source==='account_id'?await workspaceApi.accounts(party,page,signal)
        :await workspaceApi.operationalAccounts(party,page,signal);
      return {...data,options:data.results.map(a=>({id:a.id,label:'external_id' in a?a.external_id:a.source_id}))};
    },
  });
  return <div className="col-span-full">
    <label>Rattachement<select value={source} onChange={e=>{setSource(e.target.value);setPage(1);}}>
      <option value="">Client uniquement</option>
      <option value="account_id">Compte financier</option>
      <option value="operational_id">Compte importé</option>
    </select></label>
    {source && <>
      <label>Compte<select required name={source} key={source+page} defaultValue="">
        <option value="">{query.isError?'Comptes indisponibles':query.isPending?'Chargement…':
          query.data.options.length?'Choisir un compte':'Aucun compte disponible'}</option>
        {!query.isError && query.data?.options.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
      </select></label>
      {(query.data?.previous||query.data?.next) && <>
        <Button type="button" disabled={!query.data.previous} onClick={()=>setPage(page-1)}>Précédent</Button>
        <Button type="button" disabled={!query.data.next} onClick={()=>setPage(page+1)}>Suivant</Button>
      </>}
    </>}
  </div>;
}

function RenewalEditor({editor,close}:{editor:Editor;close:()=>void}){
  const cache=useQueryClient();
  const {action}=editor;
  const row=editor.action==='create'?undefined:editor.row;
  const fields:Field[]=[];
  if(action==='create') fields.push({name:'reference',label:'Référence de l’engagement',required:true,maxLength:100});
  if(action==='edit'||action==='create'){
    fields.push({name:'product',label:'Produit',required:true},
      {name:'due',label:'Échéance contractuelle',type:'date',required:true},
      {name:'reminder',label:'Date de relance',type:'date',required:!!row},
      {name:'owner',label:'Responsable',options:[
        ...(row?[{value:'',label:'Conserver le responsable actuel'}]:[]),
        {value:'me',label:'Moi'},{value:'party',label:'Responsable de la fiche'},
      ]});
  } else if(action==='renew') fields.push({name:'effective',label:'Date effective du renouvellement',type:'date',required:true});
  else fields.push({name:'reason',label:'Motif du non-renouvellement',type:'textarea',required:true,maxLength:500});
  return <DataEditor title={actions[action]} close={close} fields={fields}
    description={action==='create'?'Référence : numéro de contrat ou code unique pour ce client (ex. ENG-001). Indiquez le nom du produit séparément. Sans date de relance, l’échéance est utilisée.':
      action==='edit'?'La date de relance est indépendante de l’échéance contractuelle.':
      'La clôture est définitive et concerne uniquement la relance de cet engagement. Aucune opération financière ne sera exécutée.'}
    initial={row?{product:row.product,due:row.due,reminder:row.reminder}:{}}
    save={async values=>{
      const fields=Object.fromEntries(Object.entries(values).filter(([,value])=>value!==''));
      if(editor.action==='create') await mutate(api,{...fields,party_id:editor.party});
      else await mutate(api+editor.row.id+'/',{...fields,version:editor.row.version,action},'PATCH');
      await cache.invalidateQueries({queryKey:['renewals']});
    }}>
    {editor.action==='create' && <AccountPicker party={editor.party}/>}
  </DataEditor>;
}

export function Renewals({party,canCreate=false,period}:{party?:string;canCreate?:boolean;period?:Period}){
  const auth=useAuth();
  const [params,setParams]=useSearchParams();
  const [editor,setEditor]=useState<Editor>();
  const [agendaPage,setAgendaPage]=useState(1);
  const page=period?agendaPage:Math.max(1,Number(params.get('ren_page'))||1);
  const filters=new URLSearchParams({page:String(page)});
  if(party) filters.set('party_id',party);
  if(period){
    filters.set('reminder_from',period.from);
    filters.set('reminder_to',period.to);
    filters.set('archive',String(period.archive));
    filters.set('mine',String(period.mine));
    if(period.search) filters.set('search',period.search);
  }else for(const key of ['date_from','date_to','search','due_only']){
    const value=params.get('ren_'+key);
    if(value) filters.set(key,value);
  }
  const allowed=auth.can('clients.view')&&auth.can('clients.view_financial');
  const query=useQuery({queryKey:['renewals',auth.identity?.session.id,filters.toString()],
    queryFn:({signal})=>request<Results>(api+'?'+filters,{signal}),enabled:allowed,retry:false,refetchInterval:60000});
  if(!allowed)return null;
  function go(n:number){
    if(period) return setAgendaPage(n);
    const next=new URLSearchParams(params);
    next.set('ren_page',String(n));setParams(next);
  }
  function apply(data?:FormData){
    const next=new URLSearchParams(params);
    next.delete('ren_page');
    for(const key of ['date_from','date_to','search','due_only']){
      const v=String(data?.get(key)??'').trim();
      if(v)next.set('ren_'+key,v);else next.delete('ren_'+key);
    }
    setParams(next);
  }
  const result=query.data;
  return <section className={period?'min-w-0':'card workspace-card'} aria-label="Renouvellements">
    <div className="flex flex-wrap gap-3 justify-between items-center">
      <h2>Renouvellements</h2>
      {party && canCreate && <Button variant="primary" onClick={()=>setEditor({action:'create',party})}>Nouvel engagement</Button>}
    </div>
    {!period && <>
      <p className="muted">Seuls les engagements saisis sont suivis. Aucun renouvellement automatique.</p>
      <form className="history-filter-fields my-4" key={params.toString()} onSubmit={e=>{e.preventDefault();apply(new FormData(e.currentTarget));}}>
        <label>Recherche<input name="search" maxLength={200} defaultValue={params.get('ren_search')??''} placeholder="Client, produit ou référence"/></label>
        <label>Échéance du<input name="date_from" type="date" defaultValue={params.get('ren_date_from')??''}/></label>
        <label>Au<input name="date_to" type="date" defaultValue={params.get('ren_date_to')??''}/></label>
        <label>Suivi<select name="due_only" defaultValue={params.get('ren_due_only')??''}>
          <option value="">Tous</option><option value="true">À renouveler ou en retard</option>
        </select></label>
        <Button type="submit">Filtrer</Button><Button type="button" variant="text" onClick={()=>apply()}>Réinitialiser</Button>
      </form>
    </>}
    {query.isError?<StatePanel kind="error" title="Renouvellements indisponibles" retry={()=>page>1?go(1):void query.refetch()}>{query.error.message}</StatePanel>:
      !result?<p>Chargement…</p>:<>
        {!period && <p className="mb-4" aria-live="polite"><strong>Taux de renouvellement · {result.cohort.rate===null?'N/A':
          result.cohort.rate.toLocaleString('fr-FR',{maximumFractionDigits:2})+' %'}</strong> · {result.cohort.renewed} renouvelé(s) sur {result.cohort.due} engagement(s) à échéance avant le filtre de suivi</p>}
        {!result.count && <p className="muted">Aucun engagement dans cette sélection.</p>}
        {result.results.map(row=><article key={row.id} className="card p-4 my-3 break-words">
          {!party && <Link className="text-link" to={'/clients/'+row.party_id+'?onglet=renewals'}>{row.party_name}</Link>}
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{row.product} · {row.reference}</strong>
            <strong className={row.status==='late'?'text-red-700':''}>{labels[row.status]}</strong>
          </div>
          {row.account && <p>Compte · {row.account}</p>}
          <p>Échéance · {day(row.due)} · {row.owner}</p>
          <p>Relance du {day(row.reminder)} · {row.reminder_state==='completed'?'Clôturée':row.reminder_state==='cancelled'?'Annulée':
            row.reminder_state==='late'?'En retard':row.reminder_state==='due'?'À échéance':'Planifiée'}</p>
          {row.effective && <p>Renouvelé le {day(row.effective)}</p>}
          {row.can_edit && <div className="flex flex-wrap gap-2">
            {(['edit','renew','decline'] as const).map(action=><Button variant="text" key={action}
              onClick={()=>setEditor({row,action})}>{actions[action]}</Button>)}
          </div>}
          <details><summary className="cursor-pointer">Historique ({row.history.length})</summary>
            {row.history.map((h,i)=><p key={i} className="my-2">{new Date(h.at).toLocaleString('fr-FR',{timeZone:'Africa/Tunis'})}
              {' · '}{h.actor} · {events[h.action]} · {h.product} · {h.owner} · échéance {day(h.due)} · relance {day(h.reminder)}
              {h.reason && ' · '+h.reason}{h.effective && ' · effet le '+day(h.effective)}</p>)}
          </details>
        </article>)}
        {(result.previous||result.next)&&<div className="pagination">
          <Button disabled={!result.previous} onClick={()=>go(page-1)}>Précédent</Button>
          Page {page}
          <Button disabled={!result.next} onClick={()=>go(page+1)}>Suivant</Button>
        </div>}
      </>}
    {editor && !query.isError && <RenewalEditor editor={editor} close={()=>setEditor(undefined)}/>}
  </section>;
}
