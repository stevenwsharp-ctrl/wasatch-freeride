# Wasatch Freeride

**[▶ Play Wasatch Freeride](https://stevenwsharp-ctrl.github.io/wasatch-freeride/)**

An original 3D browser ski prototype on true-scale Little Cottonwood Canyon terrain. Serve `dist` with a static server (e.g. `python3 -m http.server 8080 --directory dist`). No external runtime dependencies.

Controls: A/D or arrows carve, W/up tuck (skate when slow), S/down brake, Space jump, E ride a nearby lift, R restart, C cycle camera, Escape pause. Touch controls appear on mobile. GUIDE toggles mapped route traces; LABELS toggles nearby landmarks. Filtering/searching exposes the entire playable mapped run directory plus approximate local study areas. Lift rides are time-compressed.

## Data and architecture
- `terrain.js`: coordinate and height provider. Includes the 641 × 513 Mapzen Terrarium DEM at 14.51 m, the 2334 × 1834 USGS 3DEP grid at 3 m, and all 147 one-meter residual tiles (35 compressed packages), copied from Steven Sharp's Snowfield project. Heights are in meters, x east, z south. The 1 m data is streamed near the player; display meshes use adaptive 2–48 m spacing (3 m minimum on touch devices) and physics uses loaded 1 m elevations. The HUD reports DEM source spacing rather than mesh spacing.
- `naip.jpg`: historical USGS aerial imagery, blended with simulated snow and lighting; not a current photo or snow conditions report.
- `cover.bin`: Snowfield's historical imagery-derived tree/rock likelihood; vegetation is procedurally scattered according to these probabilities, not surveyed tree locations.
- `runs.json` and `lifts.json`: Snowfield's OpenSkiMap data, © OpenStreetMap contributors, ODbL.
- `resort-structures.json`: derived from OpenStreetMap API map extracts (20 Dec 2026), with five bounding boxes covering both resort base areas and terrain. 147 building footprints (143 rendered after filtering, plus fallback locations as applicable); mapped lift pylon nodes and aerialway paths, OSM object IDs retained. Model height, roofs, facade details, cable heights, sag, and inferred pylons (where no pylon nodes are available) are approximations. Source objects may lag current construction. Local study areas are based on Snowfield's catalog zones, not verified entrances; Zipper Gate has no known coordinate and is intentionally not plotted.
- `world.js`: mapped building extrusions, tower models, ropeway/chair rendering, OSM-derived position data, cover-derived forest simulation.
- `game.js`: input, skiing, camera, HUD, guides, lift rides and scoring.
- Three.js distributed under MIT, see `dist/THREE-LICENSE.txt`.

## Sources
- OpenStreetMap: https://www.openstreetmap.org/copyright (data ODbL; derived OSM data sets remain ODbL).
- OpenSkiMap: https://openskimap.org/
- USGS 3DEP: https://www.usgs.gov/3d-elevation-program
- USGS NAIP: https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer
- Mapzen: https://registry.opendata.aws/terrain-tiles/
- Snowfield: https://github.com/stevenwsharp-ctrl/snowfield

The simulation is arcade-oriented and not a validated ski model; not a real-world navigation, patrol, or avalanche-safety tool.

### Touch & tricks (v3)
Drag anywhere in the world: left/right to carve, up to tuck, down to brake; release to center. The on-screen buttons work independently of the steering pointer. Jump (Space), backflip (Q), frontflip (F), 360 (X), grab (G). A trick button can pop off the ground or begin a trick in the air; complete it before landing to earn points. Several completed tricks in one jump earn a combo bonus. Incomplete tricks slow the skier.

Snowfield/POW integration: the saved December 15, 2026 10:00 MT Open-Meteo zone snapshot is included in `dist/pow-snapshot.json`. A simplified POW calculation combines terrain elevation, wind shelter, approximate morning shade, temperature, snow-depth, and shared rock/tree cover rasters. It varies rendered snow cover and local ski friction/spray; the same 3DEP DEM and 1m detail remain the source of geometry. POW modeled snow is a historical scenario, not a live report; powder/packed/firm are fictional gameplay presets. 

### Chutes, cliffs and vegetation (v4)
- The Chutes & cliffs filter selects mapped steep runs and explicitly approximate local study areas. Mapped entrances are approach estimates near the uphill endpoint of the existing route trace, refined against 3DEP slope, convexity and cross-slope relief. Starts are placed several meters upslope where the DEM supports it. The game marker is an approach indicator, not an official gate, surveyed chute entrance or real-world route recommendation.
- Local names use previously catalogued approximate study zones and an elevation-based lip search; they are not precisely geolocated. Snowbird and Alta official maps establish the names of official terrain; rider reports/video descriptions provide general morphology (tight rocky chutes, rollover and cliff bands), not coordinates. References: https://www.altalodge.com/wp-content/uploads/2023/08/snowbird_wintertrailmap_web-1.pdf ; https://www.youtube.com/watch?v=QiiYIhQxV70 ; https://www.youtube.com/watch?v=q-I-K3GCLEs .
- More detailed local 3DEP tessellation (1.5m desktop / 2m mobile when loaded and frame rate allows), cliff-slope exposed rock shading with procedural strata, directional-drop physics, and local rollover/steep-face HUD. No invented cliff geometry or fabricated gate coordinates.
- `nature.js` streams deterministic, elevation- and cover-aware evergreen clusters and faceted snow-dusted boulders. It preserves clear corridors around mapped traces and building footprints, with more near-player detail; density and boulder geometry are illustrative, not an inventory of individual trees or rocks. The nearby collision index slows skiers on contact. Adaptive graphics quality reduces detail on slow devices.

### Opening flyover and speed (v5)
- The opening screen is a golden-hour flyover of Snowbird and Alta on the real 3DEP terrain, with labels on Hidden Peak, American Fork Twin Peaks, Mount Baldy, Sugarloaf and Devil's Castle. Summit positions are local highs in the DEM; label heights are published summit elevations. "Drop in at Snowbird / Alta" opens the run picker; "← Flyover" in the picker returns to it.
- The distant ranges outside the DEM area are an illustrative procedural backdrop, not real terrain. They start at the DEM edge height so the map edge is not visible.
- Faster skiing: more gravity, less snow drag, higher speed limits (about 89 mph, 103 mph in a tuck), quicker steering at speed, and carves that keep most of their speed.
- Flow meter: carves, speed, air and landed tricks fill it; crashes and rough landings drain it. A full meter fires SEND IT: a 5-second boost with ×2 points.
- Speed feel: wider view and speed streaks at high speed, light camera shake, and a stronger FOV kick during SEND IT.
