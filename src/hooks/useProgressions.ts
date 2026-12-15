import { useState, useEffect, useRef } from 'react';
import { SavedProgression, normalizeStoredSections } from '../data/progressionPresets';
import { getSupabase, getStoredSupabaseConfig } from '../services/supabase';

const LOCAL_STORAGE_KEY = 'fals_progressions';

function mapProgressionToRow(prog: SavedProgression, userId: string) {
  return {
    id: prog.id,
    user_id: userId,
    title: prog.title || 'Progresi Tanpa Judul',
    root_note: prog.rootNote || 'C',
    scale_id: prog.scaleId || 'diatonic-major',
    bpm: Number(prog.bpm) || 80,
    instrument: 'guitar',
    // Stored cleanly inside existing JSONB `bars` column with v2 section wrapper
    bars: {
      format: 'v2',
      sections: prog.sections || [],
    },
    created_at: prog.createdAt || Date.now(),
    updated_at: prog.updatedAt || Date.now(),
  };
}

function mapRowToProgression(row: any): SavedProgression {
  return {
    id: row.id,
    title: row.title || 'Progresi Tanpa Judul',
    rootNote: row.root_note || 'C',
    scaleId: row.scale_id || 'diatonic-major',
    bpm: Number(row.bpm) || 80,
    instrument: 'guitar',
    sections: normalizeStoredSections(row.sections || row.bars),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function normalizeLocalProgression(raw: any): SavedProgression {
  return {
    id: raw.id || `prog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: raw.title || 'Progresi Tanpa Judul',
    rootNote: raw.rootNote || 'C',
    scaleId: raw.scaleId || 'diatonic-major',
    bpm: Number(raw.bpm) || 80,
    instrument: 'guitar',
    sections: normalizeStoredSections(raw.sections || raw.bars),
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function useProgressions() {
  const [progressions, setProgressions] = useState<SavedProgression[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.map(normalizeLocalProgression) : [];
    } catch {
      return [];
    }
  });

  const [isSyncedUser, setIsSyncedUser] = useState<boolean>(false);
  const currentUserIdRef = useRef<string | null>(null);

  // Persist to localStorage immediately for offline reliability
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(progressions));
    } catch (e) {
      console.error('Failed to save progressions to localStorage', e);
    }
  }, [progressions]);

  // Sync with Supabase when authenticated
  useEffect(() => {
    const config = getStoredSupabaseConfig();
    if (!config.isConfigured) return;

    const client = getSupabase();
    let channel: any = null;

    const fetchRemoteProgressions = async (userId: string) => {
      try {
        const { data: remoteData, error } = await client
          .from('progressions')
          .select('*')
          .order('updated_at', { ascending: false });

        if (error) {
          console.warn('Supabase fetch progressions notice:', error.message);
          return;
        }

        const remoteItems = (remoteData || []).map(mapRowToProgression);

        // Migrate any local-only progressions created before sign-in
        let localItems: SavedProgression[] = [];
        try {
          const localSaved = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (localSaved) {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed)) localItems = parsed.map(normalizeLocalProgression);
          }
        } catch {
          localItems = [];
        }

        const remoteMap = new Map(remoteItems.map((p) => [p.id, p]));
        const unpushedLocal = localItems.filter((local) => !remoteMap.has(local.id));

        if (unpushedLocal.length > 0) {
          const rowsToPush = unpushedLocal.map((p) => mapProgressionToRow(p, userId));
          await client.from('progressions').upsert(rowsToPush);
          unpushedLocal.forEach((p) => remoteMap.set(p.id, p));
        }

        const merged = Array.from(remoteMap.values()).sort(
          (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
        );
        setProgressions(merged);
      } catch (err) {
        console.warn('Remote progressions sync deferred:', err);
      }
    };

    const subscribeRealtime = (userId: string) => {
      if (channel) {
        client.removeChannel(channel);
      }
      channel = client
        .channel(`public:progressions:${userId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'progressions', filter: `user_id=eq.${userId}` },
          (payload) => {
            if (payload.eventType === 'DELETE') {
              const deletedId = payload.old.id;
              setProgressions((prev) => prev.filter((p) => p.id !== deletedId));
            } else if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              if (!payload.new) return;
              const updated = mapRowToProgression(payload.new);
              setProgressions((prev) => {
                const exists = prev.some((p) => p.id === updated.id);
                const next = exists
                  ? prev.map((p) => (p.id === updated.id ? updated : p))
                  : [updated, ...prev];
                return next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
              });
            }
          }
        )
        .subscribe();
    };

    client.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user;
      currentUserIdRef.current = user?.id || null;
      setIsSyncedUser(Boolean(user));
      if (user) {
        fetchRemoteProgressions(user.id);
        subscribeRealtime(user.id);
      }
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      currentUserIdRef.current = user?.id || null;
      setIsSyncedUser(Boolean(user));
      if (user) {
        fetchRemoteProgressions(user.id);
        subscribeRealtime(user.id);
      } else if (channel) {
        client.removeChannel(channel);
      }
    });

    return () => {
      subscription.unsubscribe();
      if (channel) {
        client.removeChannel(channel);
      }
    };
  }, []);

  const persistToSupabase = async (item: SavedProgression) => {
    const userId = currentUserIdRef.current;
    const config = getStoredSupabaseConfig();
    if (!userId || !config.isConfigured) return;

    try {
      const client = getSupabase();
      const row = mapProgressionToRow(item, userId);
      const { error } = await client.from('progressions').upsert(row);
      if (error) console.warn('Supabase save progression error:', error.message);
    } catch (err) {
      console.warn('Supabase save progression deferred:', err);
    }
  };

  const deleteFromSupabase = async (progId: string) => {
    const userId = currentUserIdRef.current;
    const config = getStoredSupabaseConfig();
    if (!userId || !config.isConfigured) return;

    try {
      const client = getSupabase();
      const { error } = await client.from('progressions').delete().eq('id', progId);
      if (error) console.warn('Supabase delete progression error:', error.message);
    } catch (err) {
      console.warn('Supabase delete progression deferred:', err);
    }
  };

  const saveProgression = (
    payload: Omit<SavedProgression, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
    }
  ): SavedProgression => {
    const now = Date.now();
    const item: SavedProgression = {
      ...payload,
      id: payload.id || `prog-${now}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: payload.createdAt || now,
      updatedAt: now,
    };

    setProgressions((prev) => {
      const exists = prev.some((p) => p.id === item.id);
      const next = exists
        ? prev.map((p) => (p.id === item.id ? item : p))
        : [item, ...prev];
      return next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    });

    persistToSupabase(item);
    return item;
  };

  const deleteProgression = (id: string) => {
    setProgressions((prev) => prev.filter((p) => p.id !== id));
    deleteFromSupabase(id);
  };

  return {
    progressions,
    saveProgression,
    deleteProgression,
    isSyncedUser,
  };
}
