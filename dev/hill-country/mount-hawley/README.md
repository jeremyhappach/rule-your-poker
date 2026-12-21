# Mount Hawley Country Club · Hole 1

Local Links Practice review, par 4. Run `node dev/hill-country/mount-hawley/serve.mjs` from this checkout and open [the comparison](http://127.0.0.1:4177/). The server binds to loopback. Set `HAWLEY_PORT` to change the port. Restart after rebuilding the card.

Choose a tee, toggle the route over the aerial, then select **Play Hole 1**. The aerial always marks the numbered route endpoints. The painted map marks the selected tee and provisional cup. The map rotates the hole to run from right to left. The approach panel shows a repeatable driver shot through the Links reducer. Practice starts at the selected tee with a new signed card. Use the view button for the map, double-tap for the projected landing area, pinch to inspect the grade, and return to Player View for a shot.

This preview has no connection to accounts, multiplayer, saved rounds or the published course list. The server uses a temporary signing key and the existing Practice handler. The JSON contains geometry and elevations. Showing the new artwork requires this checkout's renderer and assets. Loading the JSON alone into an older game will not update its painting.

## What to check on the course

- Look down the opening leg from each tee. Check the open left, the start of the fairway, the bend toward the flag and the bunker short and right of the green. The pond is visible only on the source photo.
- The tee deck is mapped. The individual markers and cup are estimates. The cup sits inside the green at local coordinates (6, 326), roughly six yards right and six beyond the route endpoint. Marker positions on the deck solve for the [scorecard](https://www.mthawleycc.com/Golf/Course_Tour) distances to that cup. Black plays 326 yards, White and Gold share a 312-yard position and Red plays 300. Handicap ranks are 15 for men and 9 for women.
- Review the right-side canopy against the aerial. The 15 crown groups are visual estimates from image pixels. Their sizes, heights and species are unverified. The incomplete candidate canopy lies outside the hole corridor. Trees have no collision effect. The sky and tree painting are original artwork. Turf texture, mowing patterns and haze are illustrative. The player camera compresses depth to fit the portrait view.
- The practice boundary is an estimated rectangle from (−55, −19) to (55, 355) yards. Unmapped grass is rough. The hole drops about 14 feet from Black to the route bend and rises about 6½ feet to the cup. Fine putting breaks need an on-site check. The preview uses a fixed wind for repeatable comparisons.

## Rebuild and provenance

Use Python 3.10+ with NumPy and Pillow. Run from the checkout root with the two original archives in this order.

```sh
python dev/hill-country/mount-hawley/build.py "Mount_Hawley_PTown_Links_Course_Package (1).zip" "Mount_Hawley_Hole_1_Aerial_Reference (1).zip"
```

The builder checks both SHA-256 digests, leaves the original 18-hole data intact, and writes only `hole-1.json` and the supplied comparison PNG. The card retains both archive hashes and Hole 1's original scorecard record.

1. **Geometry.** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The transformed OSM database retains that license. Both archives agree on route 879447158 and ways 879451336–879451339 (tee, fairway, bunker, green). The renderer and lie tests share those surfaces. Excluded the southern pond 879447155 and adjacent bunkers 879465654, 879472388, 879472389 and 879472392. No neighboring hazard is imported by proximity.
2. **Registration.** Project longitude and latitude to Illinois West (EPSG 6457, US survey feet) with a GRS80 transverse Mercator and no time-dependent datum shift. This approximation can offset fine features. Put the origin at the route start. Positive y follows the start-to-end chord and positive x points right. The tee camera looks along the first segment. Subsequent views face the cup. All physical game lengths are in yards.
3. **Terrain.** [USGS Mid-North Illinois 2022, Merrick-Surdex Joint Venture](https://www.fisheries.noaa.gov/inport/item/79888). Sample the two-foot GeoTIFF at pixel centers using its tie point and scale. Average nine bilinear samples per yard at offsets of −0.75, 0 and +0.75 yards on each axis. Subtract a common 780 US survey feet from NAVD88 elevations. Convert to yards and encode signed little-endian 16-bit values in 1/1024 yard steps. The 117 × 381 grid includes a three-yard margin. Signed preview cards use continuous cubic interpolation in both axes for the picture, shot elevation, slope cues and roll. The centerline profile is retained for compatibility.
4. **Reference.** [USGS / USDA NAIP, The National Map](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/), tile `m_4008912_sw_16_060_20190801`, August 1, 2019. Use the actual Web Mercator GeoTIFF extent and pixel scale for the route overlay and crown locations. The builder verifies the supplied viewer PNG pixel-for-pixel against the TIFF. Only the comparison uses the photo. Public release still needs a review of the source notices, distribution rights and ODbL obligations.

## Local checks

Run `node --test --test-reporter=spec dev/hill-country/*.test.mjs` for geometry, slope, scorecard distances, signed tee-to-cup plays and existing Links regressions. With the local server running, run `node dev/hill-country/mount-hawley/browser.mjs` for Edge touch, rotation layouts, overlays and asset isolation. The existing general input and audio check is `node dev/hill-country/links-browser.mjs`.

Holes 2–9 await approval of this sightline and their own georeferenced references. Keep their route, hazard assignments, crown traces and tee checks independent.
