import { zoningColor } from '@/api/topics';

describe('zoningColor', () => {
  it('maps zoning groups to map colors', () => {
    expect(zoningColor('Residential/Residential Mixed-Use')).toBe('#f2c94c');
    expect(zoningColor('Commercial/Commercial Mixed-Use')).toBe('#eb5757');
    expect(zoningColor('Industrial/Industrial Mixed-Use')).toBe('#9b51e0');
    expect(zoningColor('Something else')).toBe('#828282');
  });
});
