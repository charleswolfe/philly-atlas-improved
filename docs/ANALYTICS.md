# Analytics

PostHog via `posthog-react-native`, set up in `src/analytics/`. Analytics is **off** without `EXPO_PUBLIC_POSTHOG_KEY` and **off in development builds** unless `EXPO_PUBLIC_POSTHOG_IN_DEV=true`. Users can opt out in Settings.

**Never sent:** addresses, OPA/DOR numbers, owner names, search text, full URLs, precise location. PostHog derives an approximate city/region from the IP address on its side.

**Approximate location (location button only):** when someone taps 📍, the `near_me` event carries the position rounded to 2 decimal places (`approx_lat`, `approx_lon`: about 1 km, a neighborhood rather than a building) and the result. It tells us which parts of the city use the button and where it fails to find a property (`none`) or gets a position outside the city, so we can make it work better there. Rounding happens in `src/analytics/coarseLocation.ts`; never send coordinates any other way. It is covered by the same opt-out as every other event.

## Events

| Event | When | Properties |
|---|---|---|
| `Application Installed / Updated / Opened / Backgrounded` | App lifecycle (PostHog built-in) | version, build |
| `$screen` | Every screen | route pattern (e.g. `/[address]/[topic]`), `topic` |
| `$autocapture` | Taps | element labels / testIDs only |
| `feature_used` | `trackFeature(name, props)` | `feature` + props (search kind, layer, map mode, theme…) |
| `topic_loaded` | A topic finished loading | `topic`, `duration_ms`, `ok`, `sections` |
| `data_source_failed` | A City data request failed | `source` (carto/arcgis), `dataset`, `status`, `error` |
| `search_no_results` | Search or link matched nothing | `where`, `query_kind`, `length_bucket` |
| `app_opened_via_link` | Opened from a link / Shortcut / share | `route`, `initial`, `src`, `map_mode` |
| `external_lookup` | Opened by the Shortcuts action or by sharing text into the app | `via` (shortcut / share); never the text |
| `outbound_link` | A link that leaves the app | `domain`, `label`, `context` |
| `feature_used` `near_me` | The 📍 location button | `result` (found / none / outside / denied / unavailable); `approx_lat`, `approx_lon` rounded to ~1 km when a position was read |

Every event also carries device extras: `device_type`, `device_year_class`, `device_total_memory_mb`, `layout_width_class`, `window_width_dp`, `environment`, plus PostHog's OS/app/locale properties.

## Shortcuts and links

Add `src=<name>` to links you hand out so arrivals can be told apart, e.g. a Shortcut using
`phillyatlas://search?q=1400%20John%20F%20Kennedy%20Blvd&src=shortcut`. Allowed values: lowercase letters and `_`, up to 20 characters.

## Adding events

```ts
const { trackFeature } = useAnalytics();
trackFeature('report_exported', { topic: 'li', format: 'pdf' });
```

Outside React (API code, link handlers), add a function to `src/analytics/telemetry.ts`.
