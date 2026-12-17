import { NetworkStateType } from 'expo-network';

import { isOnlineState, waitingForNetwork } from '@/lib/network';

describe('isOnlineState', () => {
  it('is offline only when the device says it is not connected', () => {
    expect(isOnlineState({ isConnected: false, type: NetworkStateType.NONE })).toBe(false);
    expect(isOnlineState({ isConnected: true, type: NetworkStateType.WIFI })).toBe(true);
  });
  it('treats an unknown state as online, so data is never hidden by mistake', () => {
    expect(isOnlineState({})).toBe(true);
  });
});

describe('waitingForNetwork', () => {
  it('is true only for a query with no data that is paused for the network', () => {
    expect(waitingForNetwork({ isPending: true, fetchStatus: 'paused' })).toBe(true);
    expect(waitingForNetwork({ isPending: true, fetchStatus: 'fetching' })).toBe(false);
    expect(waitingForNetwork({ isPending: true, fetchStatus: 'idle' })).toBe(false); // disabled query
    expect(waitingForNetwork({ isPending: false, fetchStatus: 'paused' })).toBe(false); // has cached data
  });
});
