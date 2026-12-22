import { useCommercialRoutes } from '../../components/layout/Navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, StatePanel } from '../../components/ui';
import { DataEditor, type Field } from '../../components/DataEditor';
import { request, mutate, type Page } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { PartyPicker } from '../agenda/PartyPicker';

const api='/api/clients/cases/';
const registers={complaint:'Réclamations',request:'Demandes',suggestion:'Propositions'};
type Kind=keyof typeof registers;
type Labels=Record<string,string>;
const priorities:Labels={low:'Faible',medium:'Moyenne',high:'Élevée',critical:'Critique'};
const departments:Labels={front:'Front office',back:'Back office',compliance:'Conformité',it:'IT',management:'Direction',other:'Autre'};
const categories:Labels={transaction:'Contestation de transaction',technical:'Incident technique',error:'Erreur de traitement',delay:'Retard',information:'Information insuffisante',other:'Autre'};
const ratings:Labels={very_satisfied:'Très satisfait',satisfied:'Satisfait',neutral:'Neutre',unsatisfied:'Insatisfait'};
const decisions:Labels={analyze:'À analyser',accepted:'Acceptée',planned:'Planifiée',implemented:'Mise en œuvre',refused:'Refusée avec motif',forwarded:'Transmise'};
const alerts:Labels={normal:'Dans les délais',watch:'À surveiller',escalate:'À escalader',overdue:'Relance en retard',closed:'Clôturée'};
const common={new:'Nouveau',ongoing:'En cours'};
const complaint={...common,customer:'En attente client',department:'En attente département',resolved:'Résolue',unresolved:'Non résolue'};
const other={...common,waiting:'En attente',done:'Réalisée',refused:'Refusée',dropped:'Sans suite'};
const statuses:Labels={...complaint,...other};
const options=(labels:Labels)=>Object.entries(labels).map(([value,label])=>({value,label}));
const date=(v:string)=>v?v.split('-').reverse().join('/'):'—';
const number=(v:number|null,suffix=' %')=>v===null?'N/A':v.toLocaleString('fr-FR',{maximumFractionDigits:2})+suffix;
type Snapshot={status:string;priority:string;department:string;handler:string;reminder:string;response:string;responded:string;decision:string;next_action:string;feedback:string};
type Row=Snapshot & {
  id:string;reference:string;kind:Kind;party_id:string;party_name:string;account:string;subject:string;description:string;
  category:string;channel:string;received:string;owner:string;benefit:string;days:number|null;age:number;alert:string;
  origin:string;complaint:string;version:number;can_edit:boolean;
  history:(Snapshot & {at:string;actor:string;reason?:string})[];
};
type Metrics={responses:number;csat:number|null;response_rate:number|null;resolution_rate:number|null;realization_rate:number|null;mean_days:number|null;by_status:Record<string,number>;by_priority:Record<string,number>};
type Results=Page<Row>&{metrics:Metrics;by_alert?:Record<string,number>;business_date:string;organizations:{id:string;name:string}[]};
type Period={from:string;to:string;mine:boolean;archive:boolean;search:string};
const titles={create:'Nouveau dossier',edit:'Mettre à jour',feedback:'Saisir l’avis client',escalate:'Créer une réclamation liée'};
type Editor={action:'create'}|{action:'edit'|'feedback'|'escalate';row:Row};

function CaseEditor({editor,kind,data,client,close}:{editor:Editor;kind:Kind;data:Results;client:string;close:()=>void}){
  const auth=useAuth();
  const cache=useQueryClient();
  const row=editor.action==='create'?undefined:editor.row;
  const isComplaint=kind==='complaint';
  const category={name:'category',label:'Type de réclamation',options:options(categories),required:true};
  const assignment:Field[]=[
    {name:'priority',label:'Priorité',options:options(priorities)},
    {name:'department',label:'Département',options:options(departments)},
    {name:'handler',label:'Affectation',options:options({...(row?{'':'Conserver le chargé actuel'}:{}),me:'Moi',party:'Responsable de la fiche'})},
    {name:'reminder',label:'Date de relance',type:'date'},
  ];
  const fields:Field[]=editor.action==='create'?[
    {name:'organization_id',label:'Organisation',options:data.organizations.map(o=>({label:o.name,value:o.id})),required:true},
    {name:'received',label:'Date de réception',type:'date',required:true},
    {name:'channel',label:'Canal',required:true,maxLength:80},
    isComplaint?category:{name:'category',label:'Catégorie',required:true,maxLength:120},
    {name:'subject',label:'Objet',required:true,maxLength:160},
    {name:'description',label:'Description',type:'textarea',required:true},
    ...(!isComplaint?[{name:'benefit',label:'Bénéfice attendu',maxLength:1000},{name:'next_action',label:'Prochaine action',maxLength:500}]:[]),
    ...(auth.can('clients.view_financial')?[{name:'account',label:'Identifiant du compte lié à la fiche (facultatif)',maxLength:160}]:[]),
    ...assignment,
  ]:editor.action==='escalate'?[category,{name:'escalate',label:'Motif d’insatisfaction',type:'textarea',required:true}]:
    editor.action==='feedback'?[{name:'feedback',label:'Avis reçu',options:options({'':'Choisir un avis',...ratings}),required:true}]:[
      {name:'status',label:'Statut',options:options(isComplaint?complaint:other)},...assignment,
      ...(!isComplaint?[{name:'decision',label:'Décision',options:options({'':'Non renseignée',...decisions})},{name:'next_action',label:'Prochaine action',maxLength:500}]:[]),
      {name:'response',label:'Réponse corrective ou motif de refus',type:'textarea'},
      {name:'responded',label:'Date de réponse à la clôture',type:'date'},
    ];
  const initial:Record<string,string>=row && editor.action==='edit'
    ? Object.fromEntries(fields.map(f=>[f.name,f.name==='handler'?'':row[f.name as keyof Snapshot]??'']))
    :{received:data.business_date,priority:'medium'};
  return <DataEditor title={titles[editor.action]} fields={fields} initial={initial} close={close}
    description={editor.action==='feedback'?'Uniquement l’avis exprimé par le client. Une seule saisie par dossier.':
      row?row.subject:registers[kind]+(client?' · Rattachement à la fiche sélectionnée':' · Sans fiche, ce dossier reste privé.')}
    save={async values=>{
      const body:Record<string,unknown>=Object.fromEntries(Object.entries(values).filter(([,v])=>v!==''));
      if(editor.action==='edit'){
        body.reminder=values.reminder||null;
        body.response=values.response;
        if(!isComplaint) body.next_action=values.next_action;
      }
      if(row) await mutate(api+row.id+'/',{...body,version:row.version},'PATCH');
      else await mutate(api,{...body,kind,...(client?{party_id:client}:{})});
      await cache.invalidateQueries({queryKey:['cases']});
    }}>{!row&&!client&&<PartyPicker/>}</DataEditor>;
}

function Measures({metrics:m,kind}:{metrics:Metrics;kind:Kind}){
  return <div className="card workspace-card my-4">
    <dl className="case-measures">
      <div><dt>{kind==='complaint'?'Résolution':'Réalisation'}</dt>
        <dd>{number(kind==='complaint'?m.resolution_rate:m.realization_rate)}</dd></div>
      <div><dt>Délai moyen de clôture</dt><dd>{number(m.mean_days,' j')}</dd></div>
      <div><dt>Satisfaction (CSAT)</dt><dd>{number(m.csat)}</dd></div>
      <div><dt>Dossiers avec avis · {m.responses} avis</dt><dd>{number(m.response_rate)}</dd></div>
    </dl>
    {Object.keys(m.by_status).length>0 && <div className="case-breakdown">
      <p><strong>Statut</strong> · {Object.entries(m.by_status).map(([k,v])=>statuses[k]+' '+v).join(' · ')}</p>
      <p><strong>Priorité</strong> · {Object.entries(m.by_priority).map(([k,v])=>priorities[k]+' '+v).join(' · ')}</p>
    </div>}
  </div>;
}

const target=(kind:Kind,reference:string)=>'/reclamations?registre='+kind+'&search='+encodeURIComponent(reference);

export default function ServiceCases({period}:{period?:Period}){
  const auth=useAuth();
  const [params,setParams]=useSearchParams();
  const [editor,edit]=useState<Editor>();
  const [agendaPage,setAgendaPage]=useState(1);
  const routes=useCommercialRoutes();
  const client=params.get('client')||'';
  const tab=params.get('registre');
  const kind=tab==='request'||tab==='suggestion'?tab:'complaint';
  const page=period?agendaPage:Math.max(1,Number(params.get('page'))||1);
  const allowed=auth.can('clients.view')&&auth.can('interactions.view');
  const filters=['search','status','priority','date_from','date_to','alert'];
  const query=useQuery({
    queryKey:['cases',auth.identity?.session.id,period||params.toString(),page],
    enabled:allowed,retry:false,refetchInterval:60000,
    queryFn:({signal})=>{
      const q=new URLSearchParams({page:String(page),page_size:'10'});
      if(period){
        q.set('reminder_from',period.from);q.set('reminder_to',period.to);
        q.set('mine',String(period.mine));q.set('archive',String(period.archive));
        if(period.search) q.set('search',period.search);
      }else{
        q.set('kind',kind);
        if(client) q.set('party_id',client);
        for(const key of filters) if(params.get(key)) q.set(key,params.get(key)!);
      }
      return request<Results>(api+'?'+q,{signal});
    },
  });
  function update(values:Record<string,string>){
    const next=new URLSearchParams(params);
    next.delete('page');
    for(const [k,v] of Object.entries(values)) v?next.set(k,v):next.delete(k);
    setParams(next);
  }
  const go=(n:number)=>period?setAgendaPage(n):update({page:String(n)});
  const data=query.data;
  if(!allowed) return period?null:<StatePanel kind="error" title="Accès refusé"/>;
  return <section className={period?'min-w-0':'space-y-4'} aria-label="Service client">
    {period?<h3>Service client</h3>:<>
      <h1>Gestion des réclamations, demandes et propositions</h1>
      {client&&<p><Link className="text-link" to={routes.client(client)}>Retour à la fiche</Link> · <Button variant="text" onClick={()=>update({client:''})}>Toutes les fiches</Button></p>}
      <nav className="workspace-tabs" aria-label="Registres">
        {options(registers).map(o=><button key={o.value} type="button" aria-current={kind===o.value?'page':undefined}
          className={kind===o.value?'active':''} onClick={()=>update({registre:o.value,status:''})}>{o.label}</button>)}
      </nav>
      <form key={params.toString()} className="card history-filters" onSubmit={e=>{
        e.preventDefault();update(Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>);
      }}>
        <div className="history-filter-fields">
        <label>Recherche<input name="search" placeholder="Objet, client ou référence" defaultValue={params.get('search')||''}/></label>
        {(['status','priority'] as const).map(k=><label key={k}>{k==='status'?'Statut':'Priorité'}
          <select name={k} defaultValue={params.get(k)||''}><option value="">Tous</option>
            {options(k==='priority'?priorities:kind==='complaint'?complaint:other).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
          </select></label>)}
        <label>Reçu du<input type="date" name="date_from" defaultValue={params.get('date_from')||''}/></label>
        <label>Au<input type="date" name="date_to" defaultValue={params.get('date_to')||''}/></label>
        <Button type="submit">Filtrer</Button>
        <Button type="button" variant="text" onClick={()=>update(Object.fromEntries(filters.map(k=>[k,''])))}>Réinitialiser</Button>
        </div>
      </form>
    </>}
    {query.isError?<StatePanel kind="error" title="Dossiers indisponibles" retry={()=>page>1?go(1):void query.refetch()}>{query.error.message}</StatePanel>:
      !data?<p>Chargement des dossiers…</p>:<>
      {!period&&<>
        {data.by_alert && <div role="group" aria-label="Alertes de suivi" className="flex flex-wrap gap-2">
          {['','overdue','escalate','watch','normal','closed'].map(key=>{
            const selected=(params.get('alert')||'')===key;
            const count=key?data.by_alert![key]??0:Object.values(data.by_alert!).reduce((a,b)=>a+b,0);
            return <Button key={key} aria-pressed={selected} variant={selected?'primary':'secondary'}
              onClick={()=>update({alert:key})}>{alerts[key]??'Tous les dossiers'} ({count})</Button>;
          })}
        </div>}
        <Measures metrics={data.metrics} kind={kind}/>
        <div className="flex flex-wrap gap-3 items-center justify-between"><h2>{registers[kind]} ({data.count})</h2>
          {!!data.organizations.length&&<Button variant="primary" onClick={()=>edit({action:'create'})}>Nouveau dossier</Button>}
        </div>
      </>}
      {!data.count&&<p className="muted">Aucun dossier pour cette sélection.</p>}
      {data.results.map(r=>period?<p key={r.id} className="my-2 break-words">
        {date(r.reminder)} · <Link className="text-link" to={target(r.kind,r.reference)}>{r.subject}</Link> · {r.handler} · {alerts[r.alert]}
      </p>:<article key={r.id} className="card workspace-card space-y-2 break-words">
        <div className="flex flex-wrap justify-between gap-3"><h3>{r.subject}</h3>
          <strong className={['overdue','escalate'].includes(r.alert)?'text-red-700':''}>{alerts[r.alert]}</strong></div>
        <p className="muted">{r.reference} · Reçu le {date(r.received)} · {r.age} j · {r.channel} · {kind==='complaint'?categories[r.category]:r.category}</p>
        <p>{r.party_id?<Link className="text-link" to={'/clients/'+r.party_id}>{r.party_name}</Link>:'Sans fiche'} {r.account} · {statuses[r.status]} · Priorité {priorities[r.priority]}</p>
        <p>Responsable {r.owner} · {departments[r.department]} · Chargé {r.handler} · Relance {date(r.reminder)}</p>
        <p className="whitespace-pre-wrap">{r.description}</p>
        {r.benefit&&<p>Bénéfice attendu · {r.benefit}</p>}
        {kind!=='complaint'&&<p>{decisions[r.decision]||'Décision non renseignée'} · {r.next_action||'Aucune prochaine action'}</p>}
        {r.response&&<p>Réponse · {r.response} {r.responded&&' · '+date(r.responded)+' · '+r.days+' j'}</p>}
        <p>Avis client · {ratings[r.feedback]||'Non renseigné'}</p>
        {r.origin&&<Link className="text-link" to={target('request',r.origin)}>Demande initiale {r.origin}</Link>}
        {r.complaint&&<Link className="text-link" to={target('complaint',r.complaint)}>Réclamation liée {r.complaint}</Link>}
        <details><summary>Historique ({r.history.length})</summary>
          {r.history.map((h,i)=><p key={i}>{new Date(h.at).toLocaleString('fr-FR',{timeZone:'Africa/Tunis'})} · {h.actor} · {statuses[h.status]} · {priorities[h.priority]} · {departments[h.department]} · {h.handler} · Relance {date(h.reminder)} · {[h.reason,h.response,decisions[h.decision],h.next_action,ratings[h.feedback]].filter(Boolean).join(' · ')}</p>)}
        </details>
        {r.can_edit&&<div className="flex flex-wrap gap-2">
          {r.alert!=='closed'&&<Button onClick={()=>edit({action:'edit',row:r})}>Mettre à jour</Button>}
          {!r.feedback&&<Button variant="text" onClick={()=>edit({action:'feedback',row:r})}>{titles.feedback}</Button>}
          {kind==='request'&&!r.complaint&&<Button variant="text" onClick={()=>edit({action:'escalate',row:r})}>{titles.escalate}</Button>}
        </div>}
      </article>)}
      {(data.previous||data.next)&&<div className="flex gap-2">
        <Button disabled={!data.previous} onClick={()=>go(page-1)}>Précédent</Button>
        <Button disabled={!data.next} onClick={()=>go(page+1)}>Suivant</Button>
      </div>}
      {editor&&<CaseEditor data={data} kind={kind} client={client} editor={editor} close={()=>edit(undefined)}/>}
    </>}
  </section>;
}
