import { coarseLocation } from '@/analytics/coarseLocation';

describe('coarseLocation', () => {
  it('rounds to 2 decimal places (about 1 km), the only location analytics receives', () => {
    expect(coarseLocation({ lat: 39.952335, lon: -75.163789 })).toEqual({ approx_lat: 39.95, approx_lon: -75.16 });
    expect(coarseLocation({ lat: 40.0049999, lon: -75.0050001 })).toEqual({ approx_lat: 40, approx_lon: -75.01 });
  });

  it('never returns more than 2 decimals', () => {
    for (const lat of [39.9, 39.91234, 39.98765, 40.123456789]) {
      const { approx_lat, approx_lon } = coarseLocation({ lat, lon: -lat - 35.1234567 });
      for (const v of [approx_lat, approx_lon]) expect(Math.abs(v * 100 - Math.round(v * 100))).toBeLessThan(1e-9);
    }
  });

  it('places everything in the same ~1 km cell to the same value (City Hall and its neighbors)', () => {
    expect(coarseLocation({ lat: 39.9521, lon: -75.1611 })).toEqual(coarseLocation({ lat: 39.9549, lon: -75.1649 }));
  });
});
