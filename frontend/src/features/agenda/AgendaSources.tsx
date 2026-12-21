import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui';
import { request } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { Renewals } from '../clients/Renewals';
import { pageSchema, TaskCard } from '../prospects/FollowupTasks';

import ServiceCases from '../clients/ServiceCases';
export { PartyPicker } from './PartyPicker';

type Period = {from:string; to:string; archive:boolean; mine:boolean; search:string};

function Reminders({period,opportunity}:{period:Period; opportunity:boolean}) {
  const [page,setPage] = useState(1);
  const auth = useAuth();
  const query = useQuery({
    queryKey:['agenda-tasks',auth.identity?.session.id,period,opportunity,page],
    retry:false,refetchInterval:60000,
    queryFn:async({signal})=>{
      const params = new URLSearchParams({
        tasks:'true', task_from:period.from, task_to:period.to, task_mine:String(period.mine),
        task_archive:String(period.archive), page:String(page), page_size:'20',
      });
      if(period.search) params.set('search',period.search);
      const path = opportunity?'/api/opportunities/':'/api/prospects/follow-ups/';
      return pageSchema.parse(await request(path+'?'+params,{signal}));
    },
  });
  return <section className="min-w-0">
    <h3>{opportunity?'Opportunités':'Prospects'}</h3>
    {query.isError?<p role="alert">Relances indisponibles. <Button onClick={()=>page>1?setPage(1):void query.refetch()}>Réessayer</Button></p>:
      query.isPending?<p>Chargement…</p>:<>
        {!query.data.count && <p className="muted">Aucune relance sur cette période.</p>}
        {query.data.results.flatMap(row=>row.tasks.map(task=>({row,task})))
          .sort((a,b)=>a.task.due.localeCompare(b.task.due)).map(({row,task})=>
            <div className="mt-4" key={task.id}>
              <Link className="text-link" to={opportunity?`/clients/${row.party_id}?onglet=opportunities&opportunite=${row.id}`:`/clients/${row.id}`}>
                {row.display_name ?? row.party_name+' · '+row.title}
              </Link>
              <TaskCard task={task} row={row}/>
            </div>)}
        {(query.data.previous||query.data.next) && <div className="pagination">
          <Button disabled={!query.data.previous} onClick={()=>setPage(page-1)}>Précédent</Button>
          Page {page}
          <Button disabled={!query.data.next} onClick={()=>setPage(page+1)}>Suivant</Button>
        </div>}
      </>}
  </section>;
}

export function AgendaSources({period,toggle}:{period:Period; toggle:()=>void}) {
  const auth = useAuth();
  const prospects = auth.can('prospects.view');
  const opportunities = auth.can('opportunities.view');
  const renewals=auth.can('clients.view_financial');

  return <section className="card workspace-card my-4" aria-label="Relances de la période">
    <div className="flex flex-wrap justify-between gap-3">
      <h2>Relances {period.archive?'clôturées ou annulées':'à traiter'}</h2>
      <label className="agenda-reminder-scope">Périmètre des relances <select value={period.mine?'mine':'scope'} onChange={toggle}>
        <option value="mine">Mes relances</option>
        <option value="scope">Toutes les fiches autorisées</option>
      </select></label>
    </div>
    <p className="muted">Échéances sans horaire du {period.from.split('-').reverse().join('/')} au {period.to.split('-').reverse().join('/')} · heure de Tunis</p>
    <div className="grid gap-4 lg:grid-cols-2 mt-4" key={JSON.stringify(period)}>
      {prospects && <Reminders period={period} opportunity={false}/>}
      {opportunities && <Reminders period={period} opportunity/>}
      {renewals && <Renewals period={period}/>}
      <ServiceCases period={period}/>
    </div>
  </section>;
}
