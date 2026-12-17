import { deedDocumentUrl, liDetailUrl, liHistoryUrl, liWhere, taxCenterUrl } from '@/api/topics';

describe('liDetailUrl', () => {
  it('builds the L&I Property History links Atlas uses', () => {
    expect(liDetailUrl('permit', '1400 JOHN F KENNEDY BLVD', 'CP-2026-005065')).toBe(
      'https://li.phila.gov/Property-History/search/Permit-Detail?address=%221400%20JOHN%20F%20KENNEDY%20BLVD%22&Id=CP-2026-005065',
    );
    expect(liDetailUrl('certification', '1400 JOHN F KENNEDY BLVD', '1500384')).toBe(
      'https://li.phila.gov/property-history/search/building-certification-detail?address=%221400%20JOHN%20F%20KENNEDY%20BLVD%22&Id=1500384',
    );
    expect(liDetailUrl('license', '1400 JOHN F KENNEDY BLVD Unit 2', '123')).toBe(
      'https://li.phila.gov/Property-History/search/Business-License-Detail?address=1400%20JOHN%20F%20KENNEDY%20BLVD%20Unit%202&Id=123',
    );
  });

  it('returns no link without an ID', () => {
    expect(liDetailUrl('case', '1400 JOHN F KENNEDY BLVD', '')).toBe('');
  });
});

describe('liHistoryUrl', () => {
  it('opens L&I Property History already searched for the address', () => {
    expect(liHistoryUrl('1400 JOHN F KENNEDY BLVD')).toBe('https://li.phila.gov/property-history/search?address=1400%20JOHN%20F%20KENNEDY%20BLVD');
    expect(liHistoryUrl(" 1400 O'BRIEN ST ")).toBe("https://li.phila.gov/property-history/search?address=1400%20O'BRIEN%20ST");
  });

  it('falls back to the search page without an address', () => {
    expect(liHistoryUrl('')).toBe('https://li.phila.gov/property-history');
    expect(liHistoryUrl(null)).toBe('https://li.phila.gov/property-history');
  });
});

describe('liWhere', () => {
  it('matches L&I records by OPA account or street address (older records keep a former account)', () => {
    expect(liWhere({ account: '782273400', address: '1400 JOHN F KENNEDY BLVD' })).toBe(
      "(opa_account_num = '782273400' OR address = '1400 JOHN F KENNEDY BLVD')",
    );
  });

  it('escapes quotes in the address', () => {
    expect(liWhere({ account: '782273400', address: "1400 O'BRIEN ST" })).toContain("address = '1400 O''BRIEN ST'");
  });
});

describe('taxCenterUrl', () => {
  it('opens the property on the Philadelphia Tax Center, not the empty search', () => {
    expect(taxCenterUrl('782273400')).toBe('https://tax-services.phila.gov/TAP/EWebServices/realestate/search/782273400');
  });
});

describe('deedDocumentUrl', () => {
  it('links a recorded document to the Department of Records site', () => {
    expect(deedDocumentUrl('54114448')).toBe('https://epayss.phila-records.com/web/web/integration/document?DocumentNumberId=54114448');
  });

  it('returns no link without an ID', () => {
    expect(deedDocumentUrl('')).toBe('');
  });
});
