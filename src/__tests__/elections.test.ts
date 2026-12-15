import { electionsInYear, nextElection } from '@/lib/elections';

const iso = (d: Date) => d.toISOString().slice(0, 10);

describe('electionsInYear', () => {
  it('uses the third Tuesday in May for non-presidential primaries', () => {
    expect(iso(electionsInYear(2027)[0].date)).toBe('2027-05-18');
  });
  it('uses the fourth Tuesday in April in presidential years', () => {
    expect(iso(electionsInYear(2028)[0].date)).toBe('2028-04-25');
  });
  it('puts the general election on the Tuesday after the first Monday in November', () => {
    expect(iso(electionsInYear(2026)[1].date)).toBe('2026-11-03');
    expect(iso(electionsInYear(2027)[1].date)).toBe('2027-11-02');
  });
});

describe('nextElection', () => {
  it('rolls over to next year after the general election', () => {
    const e = nextElection(new Date(2026, 11, 15));
    expect(e.name).toBe('Primary Election');
    expect(iso(e.date)).toBe('2027-05-18');
  });
  it('returns an election happening today', () => {
    expect(iso(nextElection(new Date(2027, 10, 2)).date)).toBe('2027-11-02');
  });
});
