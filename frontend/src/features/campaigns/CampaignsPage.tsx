import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { request, mutate, type Page } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { Button, StatePanel } from '../../components/ui';
import { DataEditor, type Field } from '../../components/DataEditor';
import { Plus } from 'lucide-react';

const states={planned:'Planifiée',ongoing:'En cours',completed:'Terminée',cancelled:'Annulée'};
const categories:Record<string,string>={call:'Appel',email:'E-mail',visit:'Visite',followup:'Relance',proposal:'Proposition commerciale',renewal:'Renouvellement'};
const campaigns=['Acquisition','Réactivation','Fidélisation','Développement commercial','Renouvellement','Satisfaction'];
const commands={start:'Démarrer',complete:'Terminer',cancel:'Annuler'};
const milestones={contact:"Enregistrer le contact",response:"Enregistrer la réponse"};
type Milestone=keyof typeof milestones;
const events:Record<string,string>={contact:"Contact enregistré",response:"Réponse enregistrée",create:'Création',edit:'Modification',start:'Démarrage',complete:'Clôture',cancel:'Annulation'};
type State=keyof typeof states;
type Transition=keyof typeof commands;
type Totals=Record<State,number>;
type Plan={
  id:string; organization_id:string; kind:'campaign'|'action'; parent_id:string|null;
  name:string; description:string; objective:string; category:string; owner:string;
  targeting_notes:string; planned_start:string|null; planned_end:string|null;
  status:State|'draft'; version:number; can_edit:boolean; can_track?:boolean; progress:Totals;
  history:{event:string;actor:string;at:string;reason:string}[];
};
type Editor={milestone?:Milestone;item?:Plan;transition?:Transition;parent?:Plan;action:boolean};
type Context={organizations:{id:string;name:string}[];business_timezone:string};
const date=(value:string|null)=>value?value.split('-').reverse().join('/'):'Non renseignée';
const api='/api/campaigns/';

function PlanDialog({editor,context,close}:{editor:Editor;context:Context;close:()=>void}){
  const cache=useQueryClient();
  const {item,transition,parent,action,milestone}=editor;
  const fields:Field[]=[];
  if(transition){
    if(transition!=='start') fields.push({name:'reason',label:transition==='cancel'?'Motif d’annulation':'Bilan',type:'textarea',maxLength:500,required:transition==='cancel'});
  }else if(!milestone){
    if(!item&&!parent) fields.push({name:'organization_id',label:'Organisation',required:true,
      options:context.organizations.map(o=>({value:o.id,label:o.name}))});
    fields.push({name:'name',label:action?'Nom de l’action':'Nom de la campagne',required:true},
      {name:'category',label:action?'Type d’action':'Catégorie',required:true,maxLength:100,
        options:action?Object.entries(categories).map(([value,label])=>({value,label})):undefined},
      {name:'objective',label:'Objectif',required:true,maxLength:500},
      {name:'description',label:'Description',type:'textarea',maxLength:5000},
      {name:'planned_start',label:'Début prévu',type:'date',required:true},
      {name:'planned_end',label:action?'Échéance':'Fin prévue',type:'date',required:true});
    if(!action) fields.push({name:'targeting_notes',label:'Notes de ciblage (sans destinataires)',type:'textarea',maxLength:2000});
  }
  const title=milestone?milestones[milestone]+' · '+item?.name:transition?commands[transition]+' · '+item?.name:item?'Modifier '+item.name:action?'Nouvelle action':'Nouvelle campagne';
  return <DataEditor title={title} fields={fields} close={close}
    description={milestone?'Confirmez que '+(milestone==='contact'?'le contact a eu lieu':'vous avez reçu une réponse')+'. Cette étape sera datée dans l’historique. Aucun envoi ni aucune conversion.':transition?'Le changement de statut est interne. Aucun message ni aucune transaction ne sera envoyé.':
      parent?'Campagne · '+parent.name:action?'Tâche personnelle. La réalisation d’un échange se consigne dans Interactions.':
      'Catégories suggérées · '+campaigns.join(', ')+'. Vous pouvez saisir une autre catégorie.'}
    initial={{name:item?.name??'',category:item?.category||(action?'call':''),objective:item?.objective??'',
      description:item?.description??'',targeting_notes:item?.targeting_notes??'',
      planned_start:item?.planned_start??parent?.planned_start??'',planned_end:item?.planned_end??parent?.planned_end??''}}
    save={async values=>{
      const data:Record<string,unknown>={...values};
      if(!data.reason) delete data.reason;
      if(milestone) data.milestone=milestone;
      if(transition) data.transition=transition;
      if(item) data.version=item.version;
      else {
        data.kind=action?'action':'campaign';
        if(parent){data.parent_id=parent.id;data.organization_id=parent.organization_id;}
      }
      await mutate(item?api+item.id+'/':api,data,item?'PATCH':'POST');
      await Promise.all(['campaigns','activity-campaigns'].map(key=>cache.invalidateQueries({queryKey:[key]})));
    }}/>;
}

export function CampaignsPage({actions=false}:{actions?:boolean}){
  const auth=useAuth();
  const [params,setParams]=useSearchParams();
  const [editor,setEditor]=useState<Editor>();
  const allowed=auth.can('opportunities.view');
  const archive=!actions && params.get('archive')==='1';
  const parentId=actions?params.get('campagne'):null;
  const session=auth.identity?.session.id;
  const filters=new URLSearchParams({kind:actions?'action':archive?'archive':'campaign'});
  for(const key of ['search','ordering','status','page','page_size']){
    const value=params.get(key);
    if(value) filters.set(key,value);
  }
  if(parentId) filters.set('parent_id',parentId);
  const query=useQuery({queryKey:['campaigns',session,filters.toString()],
    queryFn:({signal})=>request<Page<Plan>&{totals:Totals}>(api+'?'+filters,{signal}),enabled:allowed,retry:false});
  const context=useQuery({queryKey:['campaign-context',session],
    queryFn:({signal})=>request<Context>(api+'context/',{signal}),enabled:allowed,retry:false});
  const parent=useQuery({queryKey:['campaigns',session,'parent',parentId],
    queryFn:({signal})=>request<Plan>(api+encodeURIComponent(parentId!)+'/',{signal}),enabled:allowed&&!!parentId,retry:false});
  function filter(key:string,value:string){
    const next=new URLSearchParams(params);
    next.delete('page');
    if(value)next.set(key,value);else next.delete(key);
    setParams(next);
  }
  if(!allowed)return <StatePanel kind="denied" title={actions?'Actions non autorisées':'Campagnes non autorisées'}/>;
  if(query.isError||context.isError||parent.isError)return <StatePanel kind="error" title={actions?'Actions inaccessibles':'Campagnes inaccessibles'}
    retry={()=>{void query.refetch();void context.refetch();if(parentId)void parent.refetch();}}/>;
  if(query.isPending||context.isPending||(parentId&&parent.isPending))return <StatePanel kind="loading" title="Chargement…"/>;
  const linked=parentId?parent.data:undefined;
  if(linked && (linked.kind!=='campaign'||linked.status==='draft'))return <StatePanel kind="error" title="Campagne indisponible"/>;
  const page=Number(params.get('page')??1);
  const noun=actions?'action(s)':archive?'archive(s)':'campagne(s)';
  return <>
    <div className="page-heading">
      <div><p className="page-eyebrow">AICED · ACTIVITÉ</p>
        <h1>{actions?'Mes actions':archive?'Archives personnelles':'Mes campagnes'}</h1>
        <p className="page-subtitle">{linked?'Campagne · '+linked.name:'Espace personnel · '+context.data.business_timezone}</p>
      </div>
      {!archive&&<Button variant="primary" disabled={!context.data.organizations.length||!!linked&&!linked.can_edit}
        onClick={()=>setEditor({action:actions,parent:linked})}><Plus size={16}/>{actions?'Nouvelle action':'Nouvelle campagne'}</Button>}
    </div>
    <div className="flex flex-wrap gap-4 mb-4">
      {(!actions||linked)&&<Link className="text-link" to="/actions">Toutes mes actions</Link>}
      {(actions||archive)&&<Link className="text-link" to="/campagnes">Mes campagnes</Link>}
      {!actions&&!archive&&<Link className="text-link" to="/campagnes?archive=1">Archives personnelles</Link>}
    </div>
    <p className="availability-note">{archive?'Anciennes préparations conservées en lecture seule.':
      'Le ciblage, les préférences de communication et les résultats par destinataire sont indisponibles. Aucun envoi automatique.'}</p>
    {!archive&&<section className="primary-metrics campaign-metrics" aria-label={actions?'Synthèse des actions':'Synthèse des campagnes'}>
      {Object.entries(states).map(([key,label])=><article className="card metric-card" key={key}>
        <p>{label}</p><strong>{query.data.totals[key as State]}</strong><span className="muted">Avant filtre de statut</span>
      </article>)}
    </section>}
    <section className="card history-filters">
      <form key={params.get('search')} className="history-search" onSubmit={e=>{e.preventDefault();filter('search',String(new FormData(e.currentTarget).get('search')).trim());}}>
        <div><div className="pipeline-search-input"><input aria-label="Rechercher" placeholder="Nom, objectif ou description" name="search" maxLength={200} defaultValue={params.get('search')??''}/></div>
          <Button type="submit">Rechercher</Button></div>
      </form>
      <div className="history-filter-fields">
        {!archive&&<label>Statut<select value={params.get('status')??''} onChange={e=>filter('status',e.target.value)}>
          <option value="">Tous les statuts</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
        <label>Trier par<select value={params.get('ordering')??'-updated_at'} onChange={e=>filter('ordering',e.target.value)}>
          <option value="-updated_at">Modification récente</option><option value="updated_at">Modification ancienne</option>
          <option value="name">Nom A–Z</option><option value="-name">Nom Z–A</option>
          <option value="planned_start">Début prévu croissant</option><option value="-planned_start">Début prévu décroissant</option>
        </select></label>
      </div>
    </section>
    <section className="campaign-results">
      {!query.data.count?<StatePanel kind="empty" title="Aucun résultat dans cette sélection"/>:
        <div className="campaign-grid">{query.data.results.map(item=><article key={item.id} className="card campaign-draft">
          <div className="campaign-card-top">
            <span className="campaign-status">{item.status==='draft'?'Archive':states[item.status]}</span>
            {item.can_edit&&<Button variant="text" onClick={()=>setEditor({item,action:actions})} aria-label={'Modifier '+item.name}>Modifier</Button>}
          </div>
          <h3>{item.name}</h3>
          <p>{actions?categories[item.category]:item.category} · {item.owner}</p>
          <p className="campaign-dates">Du {date(item.planned_start)} au {date(item.planned_end)}</p>
          {item.objective&&<p><strong>Objectif</strong> · {item.objective}</p>}
          <p className="history-notes">{item.description}</p>
          {item.targeting_notes&&<p className="muted history-notes">{item.targeting_notes}</p>}
          {!archive&&!actions&&<>
            <p className="my-2">{item.progress.completed} terminée(s) · {item.progress.planned+item.progress.ongoing} ouverte(s) · {item.progress.cancelled} annulée(s)</p>
            <Link className="text-link" to={'/actions?campagne='+item.id}>Voir les actions</Link>
            {item.can_edit&&<Button variant="text" onClick={()=>setEditor({parent:item,action:true})}>Ajouter une action</Button>}
          </>}
          {item.parent_id&&!linked&&<Link className="text-link" to={'/actions?campagne='+item.parent_id}>Actions de la campagne</Link>}
          {item.parent_id && item.history.some(h=>h.event==='contact') &&
            <p>{item.history.some(h=>h.event==='response')?'Réponse enregistrée':'Contact enregistré · aucune réponse consignée'}</p>}
          {item.can_edit&&<div className="flex flex-wrap gap-2 mt-3">
            {item.can_track && !item.history.some(h=>h.event==='response') &&
              (item.history.some(h=>h.event==='contact')
                ? <Button onClick={()=>setEditor({item,action:true,milestone:'response'})}>{milestones.response}</Button>
                : <Button onClick={()=>setEditor({item,action:true,milestone:'contact'})}>{milestones.contact}</Button>)}
            {([item.status==='planned'?'start':'complete','cancel'] as Transition[]).map(t=>
              <Button key={t} onClick={()=>setEditor({item,transition:t,action:actions})}>{commands[t]}</Button>)}
          </div>}
          {!!item.history.length&&<details><summary>Historique ({item.history.length})</summary>
            {item.history.map((entry,i)=><p key={i}>{new Date(entry.at).toLocaleString('fr-FR',{timeZone:context.data.business_timezone})} · {entry.actor} · {events[entry.event]} {entry.reason}</p>)}
          </details>}
        </article>)}</div>}
      <div className="pagination"><span>{query.data.count} {noun} · page {page}</span><div>
        <label>Lignes par page<select value={params.get('page_size')??'8'} onChange={e=>filter('page_size',e.target.value)}>
          {[8,20,50].map(n=><option key={n}>{n}</option>)}</select></label>
        <Button disabled={!query.data.previous} onClick={()=>filter('page',String(page-1))}>Précédent</Button>
        <Button disabled={!query.data.next} onClick={()=>filter('page',String(page+1))}>Suivant</Button>
      </div></div>
    </section>
    {editor&&<PlanDialog editor={editor} close={()=>setEditor(undefined)} context={context.data}/>}
  </>;
}
