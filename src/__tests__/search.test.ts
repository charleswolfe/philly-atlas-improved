import { classifyQuery, normalizeAddress } from '@/api/search';

describe('normalizeAddress', () => {
  it('uppercases, drops city/state/zip and abbreviates suffixes', () => {
    expect(normalizeAddress('1400 John F. Kennedy Boulevard, Philadelphia, PA 19107')).toBe('1400 JOHN F KENNEDY BLVD');
  });
  it('abbreviates directions and common suffixes', () => {
    expect(normalizeAddress('1234 north broad street')).toBe('1234 N BROAD ST');
    expect(normalizeAddress('100 South Independence Mall West')).toBe('100 S INDEPENDENCE MALL W');
  });
  it('leaves already-normalized input alone', () => {
    expect(normalizeAddress('1400 JOHN F KENNEDY BLVD')).toBe('1400 JOHN F KENNEDY BLVD');
  });
});

describe('classifyQuery', () => {
  it('recognizes OPA account numbers', () => expect(classifyQuery('782273400')).toBe('opa'));
  it('recognizes DOR map registry numbers', () => expect(classifyQuery('001s070144')).toBe('dor'));
  it('treats everything else as an address', () => expect(classifyQuery('1400 JFK Blvd')).toBe('address'));
});
