import { queryFromSharedText } from '@/features/IntentHandlers';

jest.mock('expo-app-intents', () => ({}));
jest.mock('expo-share-intent', () => ({}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('queryFromSharedText', () => {
  it('takes the address line from a shared Maps place', () => {
    expect(queryFromSharedText('Philadelphia City Hall\n1400 John F Kennedy Blvd, Philadelphia, PA 19107\nhttps://maps.apple.com/?q=x')).toBe(
      '1400 John F Kennedy Blvd, Philadelphia, PA 19107',
    );
  });
  it('accepts an OPA account number', () => expect(queryFromSharedText('782273400')).toBe('782273400'));
  it('strips URLs and falls back to the first line', () => expect(queryFromSharedText('City Hall https://example.com')).toBe('City Hall'));
  it('returns null for empty input', () => {
    expect(queryFromSharedText('')).toBeNull();
    expect(queryFromSharedText('https://example.com')).toBeNull();
  });
});
