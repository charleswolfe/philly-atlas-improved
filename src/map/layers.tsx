import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

/** Basemap choices: the City street map, or City aerial / historic imagery tile services. */
export const MAP_LAYERS = [
  { id: 'map', label: 'Map' },
  { id: 'CityImagery_2025_3in', label: 'Aerial 2025' },
  { id: 'CityImagery_2024_3in', label: 'Aerial 2024' },
  { id: 'CityImagery_2022_2in', label: 'Aerial 2022' },
  { id: 'CityImagery_2020_3in', label: 'Aerial 2020' },
  { id: 'CityImagery_2018_3in', label: 'Aerial 2018' },
  { id: 'CityImagery_2015_3in', label: 'Aerial 2015' },
  { id: 'CityImagery_2012_3in', label: 'Aerial 2012' },
  { id: 'CityImagery_2010_3in', label: 'Aerial 2010' },
  { id: 'CityImagery_2004_6in', label: 'Aerial 2004' },
  { id: 'CityImagery_1999_USGS', label: 'Aerial 1999 (USGS)' },
  { id: 'CityImagery_1996_6in', label: 'Aerial 1996' },
  { id: 'CityImagery_1975_DVRPC', label: 'Aerial 1975 (DVRPC)' },
  { id: 'HistoricLandUse_1962', label: 'Land use 1962' },
  { id: 'CityImagery_1959_DVRPC', label: 'Aerial 1959 (DVRPC)' },
  { id: 'HistoricLandUse_1942', label: 'Land use 1942' },
  { id: 'CityImagery_1928_RPF', label: 'Aerial 1928' },
  { id: 'HistoricBromleyAtlas_1910', label: 'Bromley Atlas 1910' },
] as const;

export type MapLayerId = (typeof MAP_LAYERS)[number]['id'];

const KEY = 'settings.mapLayer.v1';
const Ctx = createContext<{ layer: MapLayerId; setLayer: (l: MapLayerId) => void }>({ layer: 'map', setLayer: () => {} });

export function MapLayerProvider({ children }: { children: ReactNode }) {
  const [layer, setLayer] = useState<MapLayerId>('map');
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v && MAP_LAYERS.some((l) => l.id === v)) setLayer(v as MapLayerId);
      })
      .catch(() => {});
  }, []);
  const value = useMemo(
    () => ({
      layer,
      setLayer: (l: MapLayerId) => {
        setLayer(l);
        AsyncStorage.setItem(KEY, l).catch(() => {});
      },
    }),
    [layer],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useMapLayer = () => useContext(Ctx);
