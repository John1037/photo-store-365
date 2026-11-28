import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

// Placeholder: proves auth + RLS end to end. Full CRUD comes next.
export default function ProjectsPage() {
  const { data, error, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('projects').select('id, name, created_at').order('created_at')
      if (error) throw error
      return data
    },
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-4">Projects</h1>
      {isLoading && <p className="text-neutral-400">Loading…</p>}
      {error && <p className="text-red-400">{(error as Error).message}</p>}
      {data && data.length === 0 && <p className="text-neutral-400">No projects yet.</p>}
      <ul className="space-y-2">
        {data?.map((p) => <li key={p.id}>{p.name}</li>)}
      </ul>
    </div>
  )
}
