# Mount Hawley Country Club · Hole 1

Local Links Practice review, par 4. Run `node dev/hill-country/mount-hawley/serve.mjs` from this checkout and open [the comparison](http://127.0.0.1:4177/). The server binds to loopback. Set `HAWLEY_PORT` to change the port. Restart after rebuilding the card.

Choose a tee and toggle **Camera**. The gold arrow starts at the selected marker and follows the opening bearing for 92 yards. The dashed line continues to the mapped bend and green endpoint. **Trees & pavement** independently shows crown estimates in green, cart paths in turquoise and the road in cream. Turn both off for the unmarked 2019 aerial. The painted map runs right to left and marks the selected tee and provisional cup. The approach panel shows a repeatable driver shot through the Links reducer.

Select **Play Hole 1** to start with a new signed Practice card. Use the view button for the map, double-tap for the projected landing area, pinch to inspect the grade, and return to Player View for a shot.

This preview has no connection to accounts, multiplayer, saved rounds or the published course list. The server uses a temporary signing key and the existing Practice handler. The JSON contains geometry and elevations. Showing the new artwork requires this checkout's renderer and assets. Loading the JSON alone into an older game will not update its painting.

## What to check on the course

- Look down the opening leg from each tee. Check the short-left trees, the path on the right of the tee deck, the road glimpsed through the left side, and the path curving around the left of the green. Check the bend toward the flag and the bunker short and right of the green. The pond is visible only on the source photo.
- The tee deck is mapped. The individual markers and cup are estimates. The cup sits inside the green at local coordinates (6, 326), roughly six yards right and six beyond the route endpoint. Marker positions on the deck solve for the [scorecard](https://www.mthawleycc.com/Golf/Course_Tour) distances to that cup. Black plays 326 yards, White and Gold share a 312-yard position and Red plays 300. Handicap ranks are 15 for men and 9 for women.
- The 55 crown marks indicate foliage groups estimated from the photo, including distant groups across the road. Their trunks, sizes, heights and species are unverified. The first short-left group in the White view is about 56 yards forward and 18 yards left of the camera line. The earlier isolated tree just right of the flag was removed. The incomplete candidate canopy lies outside the hole corridor. The sky and tree painting are original artwork. Turf texture, mowing patterns and haze are illustrative.
- The broad pale drive south of the hole is the background road used here. Its centerline is a manual trace. The narrower paths follow mapped ways 879512129 beside the tee and 879504548 around the green, checked against the visible pavement. There is no clear connecting strip along the middle of the hole. The estimated widths are 7.1 yards for the road and 2.45 for the paths. These features and the trees have no effect on collisions, lies or relief.
- The practice boundary is an estimated rectangle from (−55, −19) to (55, 355) yards. Unmapped grass is rough. The hole drops about 14 feet from Black to the route bend and rises about 6½ feet to the cup. Fine putting breaks need an on-site check. The preview uses a fixed wind for repeatable comparisons.

## Rebuild and provenance

Use Python 3.10+ with NumPy and Pillow. Run from the checkout root with the two original archives in this order.

```sh
python dev/hill-country/mount-hawley/build.py "Mount_Hawley_PTown_Links_Course_Package (1).zip" "Mount_Hawley_Hole_1_Aerial_Reference (1).zip"
```

The builder checks both SHA-256 digests, leaves the original 18-hole data intact, and writes only `hole-1.json` and the supplied comparison PNG. The card retains both archive hashes and Hole 1's original scorecard record.

1. **Geometry.** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The transformed OSM database retains that license. Both archives agree on route 879447158 and ways 879451336–879451339 (tee, fairway, bunker, green). The renderer and lie tests share those surfaces. Excluded the southern pond 879447155 and adjacent bunkers 879465654, 879472388, 879472389 and 879472392. No neighboring hazard is imported by proximity.
2. **Registration.** Project longitude and latitude to Illinois West (EPSG 6457, US survey feet) with a GRS80 transverse Mercator and no time-dependent datum shift. This approximation can offset fine features. Put the origin at the route start. Positive y follows the start-to-end chord and positive x points right. The tee camera follows the first segment at about 278.4° clockwise from true north. Subsequent views face the cup. All physical game lengths are in yards.
3. **Terrain.** [USGS Mid-North Illinois 2022, Merrick-Surdex Joint Venture](https://www.fisheries.noaa.gov/inport/item/79888). Sample the two-foot GeoTIFF at pixel centers using its tie point and scale. Average nine bilinear samples per yard at offsets of −0.75, 0 and +0.75 yards on each axis. Subtract a common 780 US survey feet from NAVD88 elevations. Convert to yards and encode signed little-endian 16-bit values in 1/1024 yard steps. The 117 × 381 grid includes a three-yard margin. Signed preview cards use continuous cubic interpolation in both axes for the picture, shot elevation, slope cues and roll. The centerline profile is retained for compatibility.
4. **Reference.** [USGS / USDA NAIP, The National Map](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/), tile `m_4008912_sw_16_060_20190801`, August 1, 2019. Use the actual Web Mercator GeoTIFF extent and pixel scale for the route overlay and crown locations. The builder verifies the supplied viewer PNG pixel-for-pixel against the TIFF. Only the comparison uses the photo. Public release still needs a review of the source notices, distribution rights and ODbL obligations.

## Local checks

Run `node --test --test-reporter=spec dev/hill-country/*.test.mjs` for geometry, slope, scorecard distances, signed tee-to-cup plays and existing Links regressions. With the local server running, run `node dev/hill-country/mount-hawley/browser.mjs` for Edge touch, rotation layouts, overlays and asset isolation. The existing general input and audio check is `node dev/hill-country/links-browser.mjs`.

### Local artwork revision 3

Course version 3 (hole revision 5) keeps the version 2 playing surfaces, shot inputs, wind and one-yard elevation grid. A second grid sampled at five-yard intervals from the same DEM covers scenery from −125 to 125 yards across and −100 to 465 yards downrange. It uses signed little-endian 1/256-yard heights. Only the rendering layer blends this into the outside margin of the playable grid. The elevated camera compresses foreground depth and uses perspective beyond the pin to let the rise around the green obscure more distant pavement. The camera height and the exact amount of visible road are artistic estimates.

The photo overlay uses an affine fit to all four TIFF corners. Projecting the numbered route back into the image agrees with the original positions within 0.01 image pixel. That checks coordinate conversion only. The actual locations remain limited by the source survey and photo detail. The v2 to v3 regression comparison covered 8,928 shots from all four tees and five other lies with identical traces and outcomes.

Holes 2–9 await approval of this sightline and their own georeferenced references. Keep their route, hazard assignments, crown traces and tee checks independent.
