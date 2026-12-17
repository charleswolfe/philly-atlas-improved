import { onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';

/** Unknown counts as online: a wrong "offline" would hide data that would have loaded. */
export const isOnlineState = (state: Network.NetworkState) => state.isConnected !== false;

/**
 * Tell React Query when the device goes offline. Queries then pause instead of failing,
 * and resume by themselves when the connection comes back. Call once at startup.
 */
export function watchConnectivity() {
  onlineManager.setEventListener((setOnline) => {
    let heard = false;
    const sub = Network.addNetworkStateListener((state) => {
      heard = true;
      setOnline(isOnlineState(state));
    });
    Network.getNetworkStateAsync()
      .then((state) => {
        if (!heard) setOnline(isOnlineState(state));
      })
      .catch(() => {});
    return () => sub.remove();
  });
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(onlineManager.subscribe.bind(onlineManager), () => onlineManager.isOnline());
}

/** A query that has nothing to show and is waiting for a connection. */
export function waitingForNetwork(q: { isPending: boolean; fetchStatus: string }): boolean {
  return q.isPending && q.fetchStatus === 'paused';
}
