const MAPLIBRE_VERSION = '4.7.1';
const TILE_BASE = 'https://tiles.arcgis.com/tiles/fLeGjb7u4uXqeF9q/arcgis/rest/services';

/** Self-contained page that hosts the map. State comes in via window.setState; taps go out via postMessage. */
export function mapHtml(): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link href="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css" rel="stylesheet" />
<script src="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js"></script>
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: transparent; touch-action: none; }
  body.dark .maplibregl-canvas { filter: invert(1) hue-rotate(180deg) brightness(0.9) contrast(0.9); }
  .maplibregl-ctrl-attrib { font: 10px sans-serif; }
  .maplibregl-ctrl-group button { width: 36px; height: 36px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  const post = (m) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m));
  const empty = { type: 'FeatureCollection', features: [] };
  const map = new maplibregl.Map({
    container: 'map',
    center: [-75.1638, 39.9524],
    zoom: 12,
    minZoom: 10,
    maxZoom: 20,
    maxBounds: [[-75.45, 39.83], [-74.87, 40.17]],
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        base: { type: 'raster', tiles: ['${TILE_BASE}/CityBasemap/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        labels: { type: 'raster', tiles: ['${TILE_BASE}/CityBasemap_Labels/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        dor: { type: 'raster', tiles: ['${TILE_BASE}/dor_basemap/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, minzoom: 10, maxzoom: 22 },
        imagery: { type: 'raster', tiles: ['${TILE_BASE}/CityImagery_2025_3in/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        imageryLabels: { type: 'raster', tiles: ['${TILE_BASE}/CityImagery_Labels/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        shapes: { type: 'geojson', data: empty },
        points: { type: 'geojson', data: empty },
        selected: { type: 'geojson', data: empty },
        highlight: { type: 'geojson', data: empty }
      },
      layers: [
        { id: 'base', type: 'raster', source: 'base' },
        { id: 'dor', type: 'raster', source: 'dor', layout: { visibility: 'none' } },
        { id: 'imagery', type: 'raster', source: 'imagery', layout: { visibility: 'none' } },
        // Zoning districts: colored fills under the labels.
        { id: 'zoning-fill', type: 'fill', source: 'shapes', filter: ['==', ['get', 'kind'], 'zoning'],
          paint: { 'fill-color': ['coalesce', ['get', 'color'], '#828282'], 'fill-opacity': 0.35 } },
        { id: 'zoning-line', type: 'line', source: 'shapes', filter: ['==', ['get', 'kind'], 'zoning'],
          paint: { 'line-color': ['coalesce', ['get', 'color'], '#828282'], 'line-width': 1.5 } },
        { id: 'labels', type: 'raster', source: 'labels' },
        { id: 'imagery-labels', type: 'raster', source: 'imageryLabels', layout: { visibility: 'none' } },
        // Voting division: tinted area with a dashed outline.
        { id: 'division-fill', type: 'fill', source: 'shapes', filter: ['==', ['get', 'kind'], 'division'],
          paint: { 'fill-color': '#7b3fb5', 'fill-opacity': 0.12 } },
        { id: 'division-line', type: 'line', source: 'shapes', filter: ['==', ['get', 'kind'], 'division'],
          paint: { 'line-color': '#7b3fb5', 'line-width': 3, 'line-dasharray': [2, 1] } },
        // Zoning overlays: dashed teal outlines.
        { id: 'overlay-line', type: 'line', source: 'shapes', filter: ['==', ['get', 'kind'], 'overlay'],
          paint: { 'line-color': '#00838f', 'line-width': 2, 'line-dasharray': [3, 2] } },
        // L&I building footprints.
        { id: 'building-fill', type: 'fill', source: 'shapes', filter: ['==', ['get', 'kind'], 'building'],
          paint: { 'fill-color': '#2176d2', 'fill-opacity': 0.25 } },
        { id: 'building-line', type: 'line', source: 'shapes', filter: ['==', ['get', 'kind'], 'building'],
          paint: { 'line-color': '#2176d2', 'line-width': 2 } },
        // Registry map sheets (deeds): dashed purple outlines.
        { id: 'regmap-line', type: 'line', source: 'shapes', filter: ['==', ['get', 'kind'], 'regmap'],
          paint: { 'line-color': '#7b1fa2', 'line-width': 2, 'line-dasharray': [3, 2] } },
        // Parcel boundary (deeds and others).
        { id: 'parcel-fill', type: 'fill', source: 'shapes', filter: ['==', ['get', 'kind'], 'parcel'],
          paint: { 'fill-color': '#e8611a', 'fill-opacity': 0.18 } },
        { id: 'parcel-line', type: 'line', source: 'shapes', filter: ['==', ['get', 'kind'], 'parcel'],
          paint: { 'line-color': '#e8611a', 'line-width': 3 } },
        { id: 'points', type: 'circle', source: 'points', paint: {
            'circle-radius': 6, 'circle-color': ['coalesce', ['get', 'color'], '#2176d2'],
            'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' } },
        { id: 'highlight-ring', type: 'circle', source: 'highlight', paint: {
            'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 4, 'circle-stroke-color': '#ffb300' } },
        { id: 'selected-halo', type: 'circle', source: 'selected', paint: {
            'circle-radius': 14, 'circle-color': '#cc3000', 'circle-opacity': 0.25 } },
        { id: 'selected', type: 'circle', source: 'selected', paint: {
            'circle-radius': 8, 'circle-color': '#cc3000', 'circle-stroke-width': 3, 'circle-stroke-color': '#ffffff' } }
      ]
    }
  });
  map.dragRotate.disable();
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  // Small "i" button; tap it to show the basemap credit.
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Basemap & data: City of Philadelphia' }), 'bottom-left');
  map.on('load', () => {
    document.querySelectorAll('.maplibregl-ctrl-attrib').forEach((el) => el.classList.remove('maplibregl-compact-show'));
  });

  let lastCenter = null;
  let lastShapesKey = null;
  let lastHighlight = null;
  let lastPadKey = null;
  const bboxOf = (features) => {
    let b = null;
    const walk = (c) => {
      if (!Array.isArray(c)) return; // e.g. a GeometryCollection has no coordinates
      if (typeof c[0] === 'number') {
        if (!b) b = [c[0], c[1], c[0], c[1]];
        b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])];
      } else c.forEach(walk);
    };
    features.forEach((f) => f.geometry && walk(f.geometry.coordinates));
    return b;
  };

  let lastLayer = 'map';
  const setLayer = (requested, basemap) => {
    // Deeds uses the Department of Records basemap (parcel, easement, right-of-way and trans-parcel lines).
    const layer = requested === 'map' && basemap === 'dor' ? 'dor' : requested;
    if (!layer || layer === lastLayer) return;
    lastLayer = layer;
    const dor = layer === 'dor';
    map.setLayoutProperty('dor', 'visibility', dor ? 'visible' : 'none');
    if (dor) {
      ['base', 'labels', 'imagery', 'imagery-labels'].forEach((id) => map.setLayoutProperty(id, 'visibility', 'none'));
      return;
    }
    const imagery = layer !== 'map';
    if (imagery) map.getSource('imagery').setTiles(['${TILE_BASE}/' + layer + '/MapServer/tile/{z}/{y}/{x}']);
    map.setLayoutProperty('base', 'visibility', imagery ? 'none' : 'visible');
    map.setLayoutProperty('labels', 'visibility', imagery ? 'none' : 'visible');
    map.setLayoutProperty('imagery', 'visibility', imagery ? 'visible' : 'none');
    map.setLayoutProperty('imagery-labels', 'visibility', imagery ? 'visible' : 'none');
  };

  window.setState = (s) => {
    document.body.classList.toggle('dark', !!s.dark);
    const apply = () => {
      setLayer(s.layer || 'map', s.basemap);
      const shapes = (s.shapes || []).map((sh) => ({ type: 'Feature', geometry: sh.geometry,
        properties: { kind: sh.kind, label: sh.label || '', color: sh.color || null } }));
      map.getSource('shapes').setData({ type: 'FeatureCollection', features: shapes });
      map.getSource('points').setData({
        type: 'FeatureCollection',
        features: (s.points || []).map((p, i) => ({ type: 'Feature', properties: { i, label: p.label, color: p.color || s.accent || null },
          geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }))
      });
      map.getSource('selected').setData({
        type: 'FeatureCollection',
        features: s.center ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [s.center.lon, s.center.lat] } }] : []
      });
      const padding = { top: (s.paddingTop || 0) + 30, bottom: (s.paddingBottom || 0) + 30, left: 30, right: 30 };
      // The sheet over the map moved: keep the same spot centered in what is still visible.
      const padKey = padding.top + ',' + padding.bottom;
      if (lastPadKey !== null && padKey !== lastPadKey) map.easeTo({ padding, duration: s.reduceMotion ? 0 : 300 });
      lastPadKey = padKey;
      map.getSource('highlight').setData({ type: 'FeatureCollection', features: s.highlight
        ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [s.highlight.lon, s.highlight.lat] } }] : [] });
      const hKey = s.highlight ? s.highlight.lat + ',' + s.highlight.lon : null;
      if (hKey && hKey !== lastHighlight) {
        lastHighlight = hKey;
        map.easeTo({ center: [s.highlight.lon, s.highlight.lat], zoom: Math.max(map.getZoom(), 17), padding, duration: s.reduceMotion ? 0 : 600 });
        return;
      }
      lastHighlight = hKey;
      const key = s.center ? s.center.lat + ',' + s.center.lon : null;
      // Fit what the topic draws (division, parcel, or nearby markers) the first time it appears;
      // otherwise fly to the property.
      const focus = shapes.filter((f) => f.properties.kind === 'division' || f.properties.kind === 'parcel');
      const divisions = focus.filter((f) => f.properties.kind === 'division');
      const pts = (s.points || []).map((p) => ({ geometry: { coordinates: [p.lon, p.lat] } }));
      const fitTo = divisions.length ? divisions : pts.length ? pts.concat(s.center ? [{ geometry: { coordinates: [s.center.lon, s.center.lat] } }] : []) : focus;
      const fitKey = key + ':' + (divisions.length ? 'div' : pts.length ? 'pts' + pts.length : focus.length ? 'parcel' : 'none');
      if (fitTo.length && fitKey !== lastShapesKey) {
        lastShapesKey = fitKey;
        lastCenter = key;
        const b = bboxOf(fitTo);
        if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding, maxZoom: 18, duration: s.reduceMotion ? 0 : 800 });
      } else if (key && key !== lastCenter) {
        lastCenter = key;
        if (s.reduceMotion) map.jumpTo({ center: [s.center.lon, s.center.lat], zoom: 17, padding });
        else map.flyTo({ center: [s.center.lon, s.center.lat], zoom: 17, padding, speed: 1.6 });
      } else if (!key) {
        lastCenter = null;
      }
    };
    if (map.isStyleLoaded()) apply(); else map.once('load', apply);
  };

  window.resize = () => map.resize();
  map.on('click', (e) => {
    // A tap on (or near) a marker reports which one; anywhere else reports the spot.
    const r = 12;
    const hit = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['points'] })[0];
    if (hit) post({ type: 'point', index: hit.properties.i, lat: e.lngLat.lat, lon: e.lngLat.lng });
    else post({ type: 'press', lat: e.lngLat.lat, lon: e.lngLat.lng });
  });
  map.on('load', () => post({ type: 'ready' }));
</script>
</body>
</html>`;
}
