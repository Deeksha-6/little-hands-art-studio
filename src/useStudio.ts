import { useCallback, useEffect, useState } from 'react';
import type { Snapshot } from './domain/types';
import type { DataSource } from './data/source';

/** Loads the records the signed-in person may see, and reloads after each change. */
export function useStudio(source: DataSource) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    try { setSnap(await source.load()); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load your records.'); }
  }, [source]);

  useEffect(() => { void reload(); }, [reload]);

  /** Runs a change, then reloads so every screen shows what was saved. */
  const run = useCallback(async (change: () => Promise<void>) => {
    setSaving(true);
    try { await change(); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'That change was not saved.'); }
    finally { await reload(); setSaving(false); }
  }, [reload]);

  return { snap, error, saving, reload, run };
}
