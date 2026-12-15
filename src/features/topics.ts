/** Atlas topic slugs, matching atlas.phila.gov URLs. */
export const TOPICS = [
  'property',
  'condos',
  'deeds',
  'li',
  'zoning',
  'voting',
  'city-services',
  'nearby-activity',
] as const;

export type Topic = (typeof TOPICS)[number];

export const DEFAULT_TOPIC: Topic = 'property';

export const TOPIC_LABELS: Record<Topic, string> = {
  property: 'Property Assessments',
  condos: 'Condominiums',
  deeds: 'Deeds',
  li: 'Licenses & Inspections',
  zoning: 'Zoning',
  voting: 'Voting',
  'city-services': 'City Services & Facilities',
  'nearby-activity': 'Nearby Activity',
};

export function isTopic(value: string | undefined): value is Topic {
  return !!value && (TOPICS as readonly string[]).includes(value);
}
