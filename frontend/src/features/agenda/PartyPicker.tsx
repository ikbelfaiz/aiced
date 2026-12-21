import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { Button } from '../../components/ui';
import { request } from '../../lib/api';
import { useAuth } from '../auth/AuthProvider';



type Party = {id:string; display_name:string; organization_id:string};

export function PartyPicker() {
  const [search,setSearch] = useState('');
  const [selected,choose] = useState<Party>();
  const auth = useAuth();
  const term = search.trim();
  const query = useQuery({
    queryKey:['agenda-party',auth.identity?.session.id,term],
    enabled:term.length>=2 && !selected, retry:false,
    queryFn:({signal})=>request<{parties:Party[]}>('/api/agenda/context/?search='+encodeURIComponent(term),{signal}),
  });
  if(selected) return <div>
    <input type="hidden" name="party_id" value={selected.id}/>
    <strong>{selected.display_name}</strong>
    <Button type="button" variant="text" onClick={()=>choose(undefined)}>Retirer la fiche</Button>
  </div>;
  return <div>
    <label>Client ou prospect (facultatif)
      <input value={search} maxLength={200} placeholder="Rechercher par nom"
        onKeyDown={event=>{if(event.key==='Enter') event.preventDefault();}} onChange={e=>setSearch(e.target.value)}/>
    </label>
    {term.length>=2 && (query.isError?<p role="alert">Recherche indisponible</p>:query.isPending?<p>Recherche…</p>:
      <div className="max-h-36 overflow-auto">
        {!query.data.parties.length && <p>Aucune fiche accessible.</p>}
        {query.data.parties.map(p=><Button key={p.id} type="button" variant="text" onClick={()=>choose(p)}>
          {p.display_name} · {p.id.slice(0,8)}
        </Button>)}
      </div>)}
  </div>;
}
