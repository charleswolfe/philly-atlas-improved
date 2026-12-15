import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAnalytics } from '@/analytics/useAnalytics';
import { IconButton } from '@/components/IconButton';
import { Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

import { MAP_LAYERS, useMapLayer } from './layers';

/** Button that opens a list of basemaps: street map, aerials by year, historic maps. */
export function LayerPickerButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { layer, setLayer } = useMapLayer();
  const { trackFeature } = useAnalytics();
  const theme = useTheme();
  const c = theme.colors;
  return (
    <>
      <IconButton glyph="◩" label={t('Map layers and historic imagery')} onPress={() => setOpen(true)} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006', justifyContent: 'center', padding: 24 }} onPress={() => setOpen(false)}>
          <Pressable style={{ maxHeight: '80%', width: '100%', maxWidth: 420, alignSelf: 'center' }} onPress={() => {}}>
            <Panel title={t('Map & historic imagery')}>
              <ScrollView style={{ maxHeight: 460 }}>
                {MAP_LAYERS.map((l) => {
                  const active = l.id === layer;
                  return (
                    <Pressable
                      key={l.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setLayer(l.id);
                        trackFeature('map_layer_changed', { layer: l.id });
                        setOpen(false);
                      }}
                      style={{
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                        backgroundColor: active ? (theme.style === 'win95' ? c.primary : c.surfaceAlt) : 'transparent',
                      }}>
                      <T style={{ fontWeight: active ? '700' : '400', color: active && theme.style === 'win95' ? c.onPrimary : c.text }}>
                        {active ? '● ' : '○ '}
                        {t(l.label)}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={{ paddingTop: 6 }}>
                <T variant="caption">{t('Imagery: City of Philadelphia, DVRPC, USGS.')}</T>
              </View>
            </Panel>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
