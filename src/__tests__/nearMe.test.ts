import { findPropertyNearMe, inPhiladelphia, type NearMeDeps } from '@/features/nearMe';

const CITY_HALL = { lat: 39.9524, lon: -75.1636 };
const PROPERTY = { account: '782273400', address: '1400 JOHN F KENNEDY BLVD', unit: null, zip: '19107', lat: CITY_HALL.lat, lon: CITY_HALL.lon };

const deps = (over: Partial<NearMeDeps> = {}): NearMeDeps => ({
  requestPermission: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getPosition: jest.fn(async () => CITY_HALL),
  lookup: jest.fn(async () => PROPERTY),
  ...over,
});

describe('inPhiladelphia', () => {
  it('includes City Hall and the city edges, not nearby towns', () => {
    expect(inPhiladelphia(CITY_HALL.lat, CITY_HALL.lon)).toBe(true);
    expect(inPhiladelphia(40.09, -74.97)).toBe(true); // far Northeast
    expect(inPhiladelphia(39.88, -75.24)).toBe(true); // airport
    expect(inPhiladelphia(39.9259, -75.1196)).toBe(true); // just past the river is still in the box; the lookup decides
    expect(inPhiladelphia(40.4406, -79.9959)).toBe(false); // Pittsburgh
    expect(inPhiladelphia(40.2206, -74.7597)).toBe(false); // Trenton
  });
});

describe('findPropertyNearMe', () => {
  it('opens the property where you are', async () => {
    const d = deps();
    expect(await findPropertyNearMe(d)).toEqual({ kind: 'found', property: PROPERTY, position: CITY_HALL });
    expect(d.lookup).toHaveBeenCalledWith(CITY_HALL.lat, CITY_HALL.lon);
  });

  it('never reads the position without permission', async () => {
    const d = deps({ requestPermission: jest.fn(async () => ({ granted: false, canAskAgain: false })) });
    expect(await findPropertyNearMe(d)).toEqual({ kind: 'denied', canAskAgain: false });
    expect(d.getPosition).not.toHaveBeenCalled();
    expect(d.lookup).not.toHaveBeenCalled();
  });

  it('says so when there is no fix, and sends nothing', async () => {
    for (const getPosition of [jest.fn(async () => null), jest.fn(async () => Promise.reject(new Error('off')))]) {
      const d = deps({ getPosition });
      expect(await findPropertyNearMe(d)).toEqual({ kind: 'unavailable' });
      expect(d.lookup).not.toHaveBeenCalled();
    }
  });

  it('does not send a position outside Philadelphia to the lookup', async () => {
    const d = deps({ getPosition: jest.fn(async () => ({ lat: 40.4406, lon: -79.9959 })) });
    expect(await findPropertyNearMe(d)).toEqual({ kind: 'outside', position: { lat: 40.4406, lon: -79.9959 } });
    expect(d.lookup).not.toHaveBeenCalled();
  });

  it('reports no property nearby', async () => {
    expect(await findPropertyNearMe(deps({ lookup: jest.fn(async () => null) }))).toEqual({ kind: 'none', position: CITY_HALL });
  });

  it('lets a failed lookup throw, so the screen can say City data is unreachable', async () => {
    await expect(findPropertyNearMe(deps({ lookup: jest.fn(async () => Promise.reject(new Error('Carto 500'))) }))).rejects.toThrow('Carto 500');
  });
});
