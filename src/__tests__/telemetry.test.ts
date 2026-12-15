import type { PostHog } from 'posthog-react-native';

import { cartoDataset, reportLinkOpen, reportOutboundLink, setTelemetryClient } from '@/analytics/telemetry';

function fakeClient() {
  const capture = jest.fn();
  setTelemetryClient({ capture } as unknown as PostHog);
  return capture;
}

afterEach(() => setTelemetryClient(null));

describe('telemetry privacy', () => {
  it('never sends the address from a property link', () => {
    const capture = fakeClient();
    reportLinkOpen('phillyatlas://1400%20JOHN%20F%20KENNEDY%20BLVD/zoning?src=shortcut&map=full', true);
    expect(capture).toHaveBeenCalledWith('app_opened_via_link', { route: 'property', initial: true, src: 'shortcut', map_mode: 'full' });
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(/KENNEDY/);
  });

  it('never sends the search text from a search link', () => {
    const capture = fakeClient();
    reportLinkOpen('phillyatlas://search?q=1400%20John%20F%20Kennedy%20Blvd', false);
    expect(capture.mock.calls[0][1].route).toBe('search');
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(/Kennedy/i);
  });

  it('ignores unexpected src values', () => {
    const capture = fakeClient();
    reportLinkOpen('phillyatlas://search?q=x&src=<script>', false);
    expect(capture.mock.calls[0][1].src).toBeNull();
  });

  it('sends only the domain of outbound links, not the URL', () => {
    const capture = fakeClient();
    reportOutboundLink('https://property.phila.gov/?p=782273400', 'See more at Property Search', 'section_link');
    expect(capture).toHaveBeenCalledWith('outbound_link', {
      domain: 'property.phila.gov',
      label: 'See more at Property Search',
      context: 'section_link',
    });
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(/782273400/);
  });

  it('is a no-op without a client', () => {
    setTelemetryClient(null);
    expect(() => reportLinkOpen('phillyatlas://search?q=x', true)).not.toThrow();
  });

  it('extracts only the table name from Carto SQL', () => {
    expect(cartoDataset("SELECT * FROM permits WHERE opa_account_num = '782273400'")).toBe('permits');
  });
});
