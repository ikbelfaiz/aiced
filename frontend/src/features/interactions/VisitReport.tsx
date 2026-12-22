import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request, mutate } from '../../lib/api';
import { DataEditor } from '../../components/DataEditor';
import { Button } from '../../components/ui';
import type { Activity, Visit } from '../../lib/workspace-api';
import { NewFollowup } from '../prospects/FollowupTasks';
import { useAuth } from '../auth/AuthProvider';

// One opaque operation key per open form. Never persist report contents in the browser.
export function newRetryId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

const fields = {
  place:'Lieu de la visite', objective:'Objectif de la visite', needs:'Besoins identifiés',
  products:'Produits abordés', result:'Résultat de la visite', opportunities:'Opportunités identifiées',
  next_action:'Prochaine action', due:'Échéance de la prochaine action',
};
const keys = Object.keys(fields) as (keyof typeof fields)[];

export function VisitFields({visit,title}:{visit?:Visit|null;title?:string}) {
  return <fieldset className="col-span-full grid gap-3 sm:grid-cols-2">
    <legend className="font-semibold mb-2">Visite réalisée</legend>
    {keys.map(key=>{
      const long = ['needs','products','result','opportunities'].includes(key);
      const props = {name:'visit_'+key, required:['place','objective','result'].includes(key),
        defaultValue:visit?.[key]??(key==='objective'?title:'')};
      return <label key={key}>{fields[key]}
        {long?<textarea {...props} rows={2} maxLength={1000}/>:
          <input {...props} type={key==='due'?'date':'text'} maxLength={160}/>}
      </label>;
    })}
    <p className="muted col-span-full">La prochaine action revient à {visit?.agent??'l’auteur de la visite'}. Planifiez la relance depuis la fiche après enregistrement.</p>
    <label className="col-span-full">Annexe commerciale facultative (.txt, 40 Ko maximum)
      <input name="visit_file" type="file" accept=".txt,text/plain"/>
    </label>
    {visit?.attachment && <label>Retirer {visit.attachment.name}<input type="checkbox" name="visit_remove"/></label>}
    <p className="muted col-span-full">Ne joignez aucun justificatif de conformité.</p>
  </fieldset>;
}

export async function visitPayload(values:Record<string,unknown>,previous?:Visit|null) {
  const report:Record<string,unknown>={};
  for(const key of keys){
    const value=String(values['visit_'+key]??'').trim();
    if(value || !['due','next_action'].includes(key)) report[key]=value;
    delete values['visit_'+key];
  }
  const file=values.visit_file;
  if(file instanceof File && file.name){
    if(!/\.txt$/i.test(file.name)||!file.size||file.size>40_000) throw new Error('Choisissez un fichier .txt non vide de 40 Ko maximum.');
    let text:string;
    try {text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}
    catch {throw new Error('Le fichier doit être au format texte UTF-8.');}
    report.attachment={name:file.name.replace(/\.txt$/i,'.txt'),text};
  } else if(!values.visit_remove && previous?.attachment) report.attachment=previous.attachment;
  delete values.visit_file;
  delete values.visit_remove;
  values.visit=report;
}

function Details({report}:{report:Visit}){
  return <div className="my-2 whitespace-pre-wrap break-words">
    <p>Agent · {report.agent}</p>
    {keys.map(k=>report[k] && <p key={k}><strong>{fields[k]}</strong> · {k==='due'?report.due?.split('-').reverse().join('/'):report[k]}</p>)}
    {report.owner && <p>Responsable · {report.owner}</p>}
    {report.attachment && <details><summary>{report.attachment.name}</summary><p className="max-h-64 overflow-auto break-all">{report.attachment.text}</p></details>}
  </div>;
}

export function VisitReport({item,party,prospect,expanded,org,canPlan,onOpportunity}:{
  item:Activity;party:string;prospect:boolean;expanded:boolean;org:string;canPlan:boolean;onOpportunity?:()=>void;
}){
  const auth=useAuth();
  const [schedule,setSchedule]=useState<string | null>(null);
  const navigate=useNavigate();
  const parent=useQuery({queryKey:['prospects',auth.identity?.session.id,party],
    enabled:prospect && auth.can('prospects.manage'), retry:false,
    queryFn:({signal})=>request<{id:string;version:number;can_edit:boolean;status:string}>('/api/prospects/'+party+'/',{signal})});
  if(!item.visit)return null;
  return <>
  <details className="my-2" open={expanded||undefined}>
    <summary className="cursor-pointer font-semibold">Rapport de visite · version {item.version}</summary>
    <Details report={item.visit}/>
    {item.visit_history?.map(entry=><details key={entry.version}>
      <summary>Version {entry.version} · modifiée par {entry.editor} le {new Date(entry.at).toLocaleString('fr-FR')}</summary>
      <p>{new Date(entry.occurred_at).toLocaleString('fr-FR')} · {entry.subject}</p>
      <p>{entry.notes}</p>
      {entry.visit && <Details report={entry.visit}/>}
    </details>)}
  </details>
  {(canPlan || onOpportunity) && <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Actions après la visite">
    {onOpportunity && <Button variant="primary" onClick={onOpportunity}>Créer une opportunité depuis la visite</Button>}
    {canPlan && <Button variant="secondary" onClick={()=>setSchedule(newRetryId())}>Planifier un appel de suivi</Button>}
  </div>}
    {schedule && <DataEditor title="Planifier un appel de suivi" description="L’appel sera ajouté à votre agenda personnel en heure de Tunis. En cas de coupure, réessayez dans cette fenêtre."
      fields={[{name:'title',label:'Objet du suivi',required:true},{name:'date',label:'Date du suivi',type:'date',required:true},
        {name:'start_time',label:'Heure de début',type:'time',required:true},{name:'end_time',label:'Heure de fin',type:'time',required:true}]}
      initial={{title:item.visit.next_action??item.visit.objective,date:item.visit.due??''}} close={()=>setSchedule(null)}
      save={async values=>{
        await mutate('/api/agenda/',{...values,kind:'call',organization_id:org,party_id:party,retry_id:schedule});
        navigate('/agenda?view=day&month='+values.date.slice(0,7)+'&day='+values.date);
      }}/>}
    {prospect && !parent.isError && parent.data?.can_edit &&
      <NewFollowup row={parent.data} closed={parent.data.status==='converted'} objective={item.visit.next_action??item.visit.objective} due={item.visit.due}/>}
  </>;
}
