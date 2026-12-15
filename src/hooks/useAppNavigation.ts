import { useState, useEffect, useRef, useCallback } from 'react';
import { TabType } from '../types';
import { LabFeature } from '../components/lab/LabDrawerSidebar';

export interface ParsedRoute {
  rawHash: string;
  tab: TabType;
  labFeature?: LabFeature | null;
  subView?: 'editor' | 'deep' | 'concept' | 'album' | 'settings' | null;
  id?: string | null;
  action?: 'new-single' | 'new-bar' | null;
}

const VALID_LAB_FEATURES: LabFeature[] = [
  'chords',
  'scales',
  'progressions',
  'jamming',
  'backing-track',
];

export function parseHash(hashStr: string): ParsedRoute {
  let clean = hashStr.replace(/^#\/?/, '').trim();
  if (
    !clean &&
    typeof window !== 'undefined' &&
    window.location.pathname.replace(/^\//, '').startsWith('settings')
  ) {
    clean = 'settings';
  }

  if (!clean) {
    return {
      rawHash: '#lyrics',
      tab: 'lyrics',
      labFeature: null,
      subView: null,
      id: null,
      action: null,
    };
  }

  let action: 'new-single' | 'new-bar' | null = null;
  let cleanNoQuery = clean;
  if (clean.includes('?')) {
    const [pathPart, queryPart] = clean.split('?');
    cleanNoQuery = pathPart;
    if (queryPart.includes('action=new-single') || queryPart.includes('new-single')) {
      action = 'new-single';
    } else if (queryPart.includes('action=new-bar') || queryPart.includes('new-bar')) {
      action = 'new-bar';
    }
  }

  if (cleanNoQuery === 'lyrics/new-single' || cleanNoQuery === 'new-single') {
    action = 'new-single';
  } else if (cleanNoQuery === 'bank/new-bar' || cleanNoQuery === 'new-bar') {
    action = 'new-bar';
  }

  const parts = cleanNoQuery.split('/').filter(Boolean);
  const rawTab = parts[0]?.toLowerCase();

  if (rawTab === 'settings') {
    return {
      rawHash: '#settings',
      tab: 'lyrics',
      labFeature: null,
      subView: 'settings',
      id: null,
      action: null,
    };
  }

  if (rawTab === 'lab') {
    const rawFeature = parts[1]?.toLowerCase() as LabFeature | undefined;
    const labFeature =
      rawFeature && VALID_LAB_FEATURES.includes(rawFeature) ? rawFeature : null;

    const subView =
      labFeature === 'progressions' && parts[2] === 'editor' ? 'editor' : null;
    const id = subView === 'editor' && parts[3] ? decodeURIComponent(parts[3]) : null;

    return {
      rawHash: `#${clean}`,
      tab: 'lab',
      labFeature,
      subView,
      id,
      action,
    };
  }

  const tab: TabType =
    rawTab === 'bank' || rawTab === 'amunisi' ? 'bank' : 'lyrics';

  const subView =
    parts[1] === 'editor' ||
    parts[1] === 'deep' ||
    parts[1] === 'concept' ||
    parts[1] === 'album' ||
    parts[1] === 'settings'
      ? (parts[1] as 'editor' | 'deep' | 'concept' | 'album' | 'settings')
      : null;
  const id = parts[2] ? decodeURIComponent(parts[2]) : null;

  return {
    rawHash: `#${clean}`,
    tab,
    labFeature: null,
    subView,
    id,
    action,
  };
}

export function useAppNavigation() {
  const [route, setRoute] = useState<ParsedRoute>(() => {
    if (typeof window !== 'undefined') {
      return parseHash(window.location.hash);
    }
    return { rawHash: '#lyrics', tab: 'lyrics', labFeature: null, subView: null, id: null };
  });

  // Track internal history depth and hashes so goBack stays within expected app hierarchy
  const navIndexRef = useRef<number>(0);
  const stackRef = useRef<string[]>([route.rawHash]);

  // Scroll retention memory map
  const scrollMemoryRef = useRef<Record<string, number>>({});
  const lastHashRef = useRef<string>(route.rawHash);

  // Helper to save current scroll position for the active hash
  const saveCurrentScroll = useCallback(() => {
    if (typeof window !== 'undefined') {
      const currentHash = window.location.hash || '#lyrics';
      scrollMemoryRef.current[currentHash] = window.scrollY;
    }
  }, []);

  // Helper to restore scroll position for a target hash
  const restoreScroll = useCallback((targetHash: string) => {
    if (typeof window !== 'undefined') {
      const savedY = scrollMemoryRef.current[targetHash] ?? 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: 'instant' });
      });
    }
  }, []);

  // Listen for hashchange and popstate (native gesture back, browser buttons)
  useEffect(() => {
    const initialState = window.history.state;
    const initialNavIndex =
      typeof initialState?.navIndex === 'number' ? initialState.navIndex : 0;
    navIndexRef.current = initialNavIndex;

    const currentFormatted = window.location.hash || '#lyrics';
    stackRef.current[initialNavIndex] = currentFormatted;

    if (!window.location.hash) {
      window.history.replaceState(
        { tab: 'lyrics', labFeature: null, subView: null, id: null, navIndex: initialNavIndex },
        '',
        '#lyrics'
      );
    } else if (typeof initialState?.navIndex !== 'number') {
      const initialParsed = parseHash(window.location.hash);
      window.history.replaceState(
        {
          tab: initialParsed.tab,
          labFeature: initialParsed.labFeature,
          subView: initialParsed.subView,
          id: initialParsed.id,
          navIndex: 0,
        },
        '',
        window.location.hash
      );
    }

    const handlePopState = (e: PopStateEvent) => {
      saveCurrentScroll();

      const newHash = window.location.hash || '#lyrics';
      if (typeof e.state?.navIndex === 'number') {
        navIndexRef.current = e.state.navIndex;
      } else {
        navIndexRef.current = navIndexRef.current + 1;
      }
      stackRef.current[navIndexRef.current] = newHash;

      const parsed = parseHash(newHash);

      setRoute(parsed);
      lastHashRef.current = newHash;
      restoreScroll(newHash);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [saveCurrentScroll, restoreScroll]);

  // Navigate explicitly to a new hash route
  const navigate = useCallback(
    (targetHash: string, preserveScroll = false, replace = false) => {
      if (typeof window === 'undefined') return;

      const formatted = targetHash.startsWith('#') ? targetHash : `#${targetHash}`;
      if (window.location.hash === formatted) return;

      if (!preserveScroll) {
        saveCurrentScroll();
      }

      const parsed = parseHash(formatted);
      if (replace) {
        stackRef.current[navIndexRef.current] = formatted;
        window.history.replaceState(
          {
            tab: parsed.tab,
            labFeature: parsed.labFeature,
            subView: parsed.subView,
            id: parsed.id,
            navIndex: navIndexRef.current,
          },
          '',
          formatted
        );
      } else {
        const nextIndex = navIndexRef.current + 1;
        navIndexRef.current = nextIndex;
        stackRef.current = [...stackRef.current.slice(0, nextIndex), formatted];
        window.history.pushState(
          {
            tab: parsed.tab,
            labFeature: parsed.labFeature,
            subView: parsed.subView,
            id: parsed.id,
            navIndex: nextIndex,
          },
          '',
          formatted
        );
      }
      setRoute(parsed);
      lastHashRef.current = formatted;

      if (!preserveScroll) {
        if (scrollMemoryRef.current[formatted] !== undefined) {
          restoreScroll(formatted);
        } else {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
      }
    },
    [saveCurrentScroll, restoreScroll]
  );

  // Go back natively if previous history matches expected parent rule, otherwise navigate to fallbackHash
  const goBack = useCallback(
    (fallbackHash?: string, canPopCheck?: (prevHash: string) => boolean) => {
      if (typeof window === 'undefined') return;

      saveCurrentScroll();

      const prevHash =
        navIndexRef.current > 0 ? stackRef.current[navIndexRef.current - 1] : null;
      const canPopNatively =
        navIndexRef.current > 0 &&
        Boolean(prevHash) &&
        (!canPopCheck || canPopCheck(prevHash!));

      if (canPopNatively) {
        window.history.back();
      } else if (fallbackHash) {
        navigate(fallbackHash);
      } else if (route.tab === 'lab' && route.subView) {
        navigate(`#lab/${route.labFeature || 'progressions'}`);
      } else if (route.subView) {
        navigate(`#${route.tab}`);
      } else if (route.tab !== 'lyrics') {
        navigate('#lyrics');
      }
    },
    [route, saveCurrentScroll, navigate]
  );

  return {
    route,
    navigate,
    goBack,
    saveCurrentScroll,
    restoreScroll,
  };
}
