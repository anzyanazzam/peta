---
description: Critical layout, paint, and font rendering rules for Mapbox/MapLibre GL JS.
---

# MapLibre/Mapbox GL JS Rendering Invariants

1. **Strict Property Validation (`layout` vs `paint`)**: 
   - Never place layout properties inside the `paint` object or vice versa. MapLibre will throw a validation error and **silently abort adding the entire layer**. 
   - Example: `circle-pitch-alignment` and `circle-pitch-scale` MUST go inside the `layout` object, NOT the `paint` object.

2. **Font Glyph Endpoints**:
   - Never use `fonts.openmaptiles.org` as it is permanently dead and will cause all `symbol` layer text to disappear.
   - Use `https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf` as the default free glyphs endpoint.

3. **Font Stack Strictness**:
   - Only request fonts in `text-font` that are absolutely known to exist on the glyphs server. For `demotiles.maplibre.org`, only use `['Open Sans Regular']` or `['Open Sans Bold']`. 
   - Including an unavailable fallback font (e.g., `Arial Unicode MS Regular`) will cause MapLibre to abort rendering the text entirely.
