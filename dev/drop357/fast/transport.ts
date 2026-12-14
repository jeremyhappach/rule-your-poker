import { supabase as base } from '../../async-input-audio/transport';
export const supabase = {
  ...base,
  rpc: async (name: string, args: unknown) => {
    const res = await fetch('/fixture/read', { method: 'POST', body: JSON.stringify({ name, args }) });
    if (!res.ok) return { data: null, error: { message: 'Fixture read unavailable' } };
    const { data } = await res.json();
    return { data, error: null };
  },
};
