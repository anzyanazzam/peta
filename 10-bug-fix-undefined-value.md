# 10-bug-fix-undefined-value

## Bug Investigation
The user reported a fatal crash: `Cannot read properties of undefined (reading 'value')`. 
After conducting a thorough static analysis that yielded no direct `.value` occurrences, the `browser` subagent was invoked to intercept the exact stack trace directly from the live DevTools environment.

## The True Culprit (MapLibre Paint Property Mismatch)
The subagent successfully identified the root cause:
- **Location:** `src/map.js` in the `updateAvatarPosition` function.
- **Trigger:** During `bootstrap()`, `initAnimation` attempts to place and toggle the initial visibility of the avatar marker by calling `updateAvatarPosition(coord, true)`.
- **The Mismatch:** In the previous 3D refactor, I completely upgraded the `avatar-core` from a flat `circle` layer to a `symbol` layer (to load the 3D pin image). However, the `updateAvatarPosition` function was still blindly applying the `circle-opacity` paint property to it!
- **The Crash:** When MapLibre GL JS tries to set `circle-opacity` on a `symbol` layer, it fails to find the corresponding internal style definition block. Deep inside its core, it attempts to read the `.value` property of this non-existent definition, throwing the fatal `TypeError: Cannot read properties of undefined (reading 'value')`.

*(Note: My previous hypothesis about `turf.buffer` causing a `fill-extrusion` crash was an additional valid edge-case, which has been patched as a bonus preventative measure).*

## Resolution
1. **Target the Right Property:** Changed `map.setPaintProperty('avatar-core', 'circle-opacity', ...)` to `'icon-opacity'` inside `updateAvatarPosition()`.
2. **Clean Up Artifacts:** Removed the legacy references to `'avatar-halo'` and `'circle-stroke-opacity'`, as the new 3D symbol pin operates as a single unified icon.
3. **Result:** MapLibre now correctly fades the 3D pin in and out during the panorama transition without crashing the engine.
