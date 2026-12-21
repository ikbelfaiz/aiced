import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import { DataEditor, type Field } from '../../components/DataEditor';
import { Button, Dialog, StatePanel } from '../../components/ui';
import { mutate, request } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { PartyPicker } from './PartyPicker';

export const kinds:Record<string,string> = {
  call:'Appel / relance', email:'Email à préparer', meeting:'Rendez-vous',
  visit:'Visite', internal:'Réunion interne',
};

type Context = {
  organizations:{id:string; name:string}[];
  business_timezone:string;
  business_date:string;
};

export function useAgendaContext(enabled:boolean) {
  const auth=useAuth();
  return useQuery({
    queryKey:['agenda-context',auth.identity?.session.id],
    queryFn:({signal})=>request<Context>('/api/agenda/context/',{signal}),
    enabled, retry:false,
  });
}

export function agendaDay(date:string) {
  return '/agenda?'+new URLSearchParams({view:'day',month:date.slice(0,7),day:date});
}

type EditorProps = {
  context:Context;
  editing?:boolean;
  linkedName?:string;
  initial:Record<string,string>;
  save:(values:Record<string,string>)=>Promise<void>;
  close:()=>void;
};

export function AppointmentEditor({context,editing,linkedName,initial,save,close}:EditorProps) {
  const fields:Field[]=[];
  const linked=linkedName!==undefined;
  if(!editing && !linked) fields.push({
    name:'organization_id',label:'Organisation',required:true,
    options:context.organizations.map(o=>({value:o.id,label:o.name})),
  });
  fields.push(
    {name:'title',label:'Titre',required:true,maxLength:160},
    {name:'kind',label:'Type d’activité',options:Object.entries(kinds)
      .filter(([value])=>!linked || value!=='internal')
      .map(([value,label])=>({value,label}))},
    {name:'date',label:'Date du rendez-vous',type:'date',required:true},
    {name:'start_time',label:'Heure de début',type:'time',required:true},
    {name:'end_time',label:'Heure de fin',type:'time',required:true},
    {name:'notes',label:'Notes personnelles',type:'textarea',maxLength:5000},
  );
  return <DataEditor title={editing?'Modifier un rendez-vous':'Nouveau rendez-vous'}
    description={`Heures locales ${context.business_timezone}. Début et fin le même jour. Aucun participant ni rappel automatique.`}
    fields={fields} initial={{kind:'meeting',start_time:'09:00',end_time:'10:00',...initial}}
    save={save} close={close}>
    {choices=>linked
      ? <p className="col-span-full">Fiche associée · <strong>{linkedName}</strong></p>
      : <>
          {choices.kind==='internal' && <p className="col-span-full">Une réunion interne reste privée et sans fiche associée.</p>}
          <fieldset hidden={choices.kind==='internal'} disabled={choices.kind==='internal'}>
            <PartyPicker/>
          </fieldset>
        </>}
  </DataEditor>;
}

// The workspace has already checked object permissions. Load writable organizations
// only on demand and keep both identifiers fixed for the entire booking.
export function ScheduleFromRecord({party,organization,name}:{
  party:string; organization:string; name:string;
}) {
  const [open,setOpen]=useState(false);
  const context=useAgendaContext(open);
  const navigate=useNavigate();
  const cache=useQueryClient();
  const close=()=>setOpen(false);
  const allowed=context.data?.organizations.some(o=>o.id===organization);
  return <>
    <Button onClick={()=>setOpen(true)}><CalendarPlus size={17}/>Planifier un rendez-vous</Button>
    {open && (context.isSuccess && allowed
      ? <AppointmentEditor context={context.data} initial={{date:context.data.business_date}}
          linkedName={name} close={close} save={async values=>{
            await mutate('/api/agenda/',{...values,organization_id:organization,party_id:party});
            await Promise.all(['agenda','agenda-week','agenda-today','activity','dashboard'].map(
              key=>cache.invalidateQueries({queryKey:[key]})));
            navigate(agendaDay(values.date));
          }}/>
      : <Dialog title="Planifier un rendez-vous" onClose={close}>
          {context.isPending ? <StatePanel kind="loading" title="Chargement de l’agenda…"/>
            : context.isError ? <StatePanel kind="error" title="Agenda inaccessible" retry={()=>void context.refetch()}/>
            : <StatePanel kind="denied" title="Planification non autorisée pour cette organisation"/>}
        </Dialog>)}
  </>;
}
