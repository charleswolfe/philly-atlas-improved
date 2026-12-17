import { useEffect, useState } from 'react';

import { loadWatch, subscribeWatch, type WatchState } from './watch';

/** Saved-property alert state (on/off, last check, unseen records), kept in step across screens. */
export function useWatch(): WatchState | null {
  const [state, setState] = useState<WatchState | null>(null);
  useEffect(() => {
    let live = true;
    loadWatch().then((s) => live && setState(s));
    const off = subscribeWatch(setState);
    return () => {
      live = false;
      off();
    };
  }, []);
  return state;
}
