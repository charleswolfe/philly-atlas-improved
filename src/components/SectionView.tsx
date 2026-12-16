import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Section, SectionLink } from '@/api/topics';
import { useWidthClass } from '@/layout/breakpoints';
import { openExternal } from '@/lib/openExternal';
import { Button, Choices, FieldRow, LinkText, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

const PAGE = 10;

type Row = Extract<Section, { kind: 'records' }>['rows'][number];

function Links({ links }: { links?: SectionLink[] }) {
  if (!links?.length) return null;
  return (
    <View style={{ gap: 6, paddingTop: 4 }}>
      {links.map((l) => (
        <LinkText key={l.href + l.label} href={l.href} context="section_link">
          {l.label}
        </LinkText>
      ))}
    </View>
  );
}

/** Sort value for a cell: dates and "123 ft" / "0.4 mi" distances sort numerically, everything else as text. */
function sortValue(v: string | undefined): number | string {
  if (!v) return '';
  const dist = /^([\d,.]+)\s*(ft|mi)$/.exec(v);
  if (dist) return parseFloat(dist[1].replace(/,/g, '')) * (dist[2] === 'mi' ? 5280 : 1);
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v)) return -Date.parse(v); // newest first
  return v.toLowerCase();
}

type Props = {
  section: Section;
  /** Called when a row with coordinates is tapped (highlights it on the map). */
  onHighlight?: (point: { lat: number; lon: number; label: string }) => void;
  highlighted?: string | null;
};

/** Renders one topic section. Tables become record cards on narrow screens and real tables on wide ones. */
export function SectionView({ section, onHighlight, highlighted }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const width = useWidthClass();
  const c = theme.colors;
  const [expanded, setExpanded] = useState(false);
  const sortable = section.kind === 'records' ? section.sortable : undefined;
  const [sortKey, setSortKey] = useState<string | undefined>(sortable?.[0]);

  const rows = useMemo(() => {
    if (section.kind !== 'records') return [];
    if (!sortKey) return section.rows;
    return [...section.rows].sort((a, b) => {
      const x = sortValue(a[sortKey]);
      const y = sortValue(b[sortKey]);
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }, [section, sortKey]);

  if (section.kind === 'notice') {
    return (
      <Panel title={section.title}>
        <T>{section.text}</T>
        <Links links={section.links} />
      </Panel>
    );
  }

  if (section.kind === 'fields') {
    return (
      <Panel title={section.title}>
        {section.note ? <T variant="caption">{section.note}</T> : null}
        {section.fields.map((f) => (
          <FieldRow key={f.label} label={f.label} value={f.value} href={f.href} />
        ))}
        <Links links={section.links} />
      </Panel>
    );
  }

  const { columns } = section;
  const wide = width !== 'compact';
  const shown = expanded ? rows : rows.slice(0, PAGE);
  const rowKey = (r: Row) => `${r._lat},${r._lon}`;

  const press = (r: Row) => {
    if (r._href) openExternal(r._href, section.title.replace(/\s*\(\d+\)$/, ''), 'table_row');
    else if (r._permit) router.push({ pathname: '/permit/[id]', params: { id: r._permit } });
    else if (r._account) router.push({ pathname: '/[address]/[topic]', params: { address: r._account, topic: 'property' } });
    else if (r._lat && r._lon && onHighlight) {
      onHighlight({ lat: Number(r._lat), lon: Number(r._lon), label: r[columns[0].key] ?? '' });
    }
  };
  const tappable = (r: Row) => !!(r._href || r._account || r._permit || (r._lat && r._lon && onHighlight));
  const linked = (r: Row) => !!(r._href || r._account || r._permit);
  const spoken = (r: Row) =>
    columns
      .map((col, ci) => (r[col.key] ? (ci === 0 ? r[col.key] : `${col.label}: ${r[col.key]}`) : null))
      .filter(Boolean)
      .join('. ');
  const hint = (r: Row) =>
    r._href ? t('Opens a web page') : r._account ? t('Opens this property') : r._permit ? t('Opens permit details') : t('Shows it on the map');

  return (
    <Panel title={section.title}>
      {section.note ? <T variant="caption">{section.note}</T> : null}
      {sortable && rows.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T variant="caption">{t('Sort by')}</T>
          <Choices
            options={sortable.map((k) => ({ key: k, label: columns.find((col) => col.key === k)?.label ?? k }))}
            value={sortKey ?? sortable[0]}
            onChange={setSortKey}
          />
        </View>
      ) : null}
      {rows.length === 0 ? (
        <T variant="caption" style={{ fontStyle: 'italic' }}>
          {section.empty}
        </T>
      ) : wide ? (
        <View>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.tr, { borderBottomColor: c.border, borderBottomWidth: 1 }]}>
            {columns.map((col) => (
              <T key={col.key} variant="label" style={styles.td}>
                {col.label}
              </T>
            ))}
          </View>
          {shown.map((r, i) => (
            <Pressable
              key={i}
              disabled={!tappable(r)}
              onPress={() => press(r)}
              accessible
              accessibilityLabel={spoken(r)}
              accessibilityRole={tappable(r) ? 'button' : undefined}
              accessibilityHint={tappable(r) ? hint(r) : undefined}
              style={[
                styles.tr,
                {
                  borderBottomColor: c.border,
                  backgroundColor: highlighted && highlighted === rowKey(r) ? c.surfaceAlt : i % 2 ? c.surfaceAlt : 'transparent',
                },
              ]}>
              {columns.map((col, ci) => (
                <T key={col.key} style={[styles.td, ci === 0 && linked(r) ? { color: c.link } : null]}>
                  {r[col.key] || '—'}
                </T>
              ))}
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {shown.map((r, i) => {
            const [first, ...rest] = columns;
            const active = !!highlighted && highlighted === rowKey(r);
            return (
              <Pressable
                key={i}
                disabled={!tappable(r)}
                onPress={() => press(r)}
                accessible
                accessibilityLabel={spoken(r)}
                accessibilityRole={tappable(r) ? 'button' : undefined}
                accessibilityHint={tappable(r) ? hint(r) : undefined}
                accessibilityState={{ selected: active }}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: theme.style === 'win95' || active ? 6 : 0,
                  borderBottomWidth: i < shown.length - 1 ? StyleSheet.hairlineWidth : 0,
                  borderBottomColor: c.border,
                  borderLeftWidth: active ? 3 : 0,
                  borderLeftColor: c.primary,
                  backgroundColor: theme.style === 'win95' ? c.surfaceAlt : 'transparent',
                  gap: 2,
                }}>
                <T style={{ fontWeight: '700', color: linked(r) ? c.link : c.text }}>{r[first.key] || '—'}</T>
                {rest.map((col) =>
                  r[col.key] ? (
                    <T key={col.key} variant="caption">
                      {col.label}: <T variant="caption" style={{ color: c.text }}>{r[col.key]}</T>
                    </T>
                  ) : null,
                )}
              </Pressable>
            );
          })}
        </View>
      )}
      {rows.length > PAGE ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button
            kind="secondary"
            label={expanded ? t('Show fewer') : t('Show all {{count}}', { count: rows.length })}
            onPress={() => setExpanded((e) => !e)}
          />
        </View>
      ) : null}
      <Links links={section.links} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  tr: { flexDirection: 'row', paddingVertical: 6, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  td: { flex: 1 },
});
