import { useWindowDimensions } from 'react-native';

/** Material window size classes, by width in dp. Based on window size, not device type, so foldables and iPad Split View just work. */
export type WidthClass = 'compact' | 'medium' | 'expanded';

export function widthClass(width: number): WidthClass {
  if (width < 600) return 'compact';
  if (width < 840) return 'medium';
  return 'expanded';
}

export function useWidthClass(): WidthClass {
  return widthClass(useWindowDimensions().width);
}
