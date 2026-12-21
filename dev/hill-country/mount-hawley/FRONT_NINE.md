# Mount Hawley front nine · local review

Open [the aerial comparison](http://127.0.0.1:4189/front) or [play from White](http://127.0.0.1:4189/play?hole=1&tee=1). To restart from this checkout, run the following in PowerShell.

```powershell
$env:HAWLEY_PORT='4189'
node dev/hill-country/mount-hawley/serve.mjs
```

Select the tees, expand the official scorecard, and switch between the three views. **Play nine** starts Hole 1. Each individual link starts on that hole and continues through 9. Choose **Play hole** on the scorecard to advance. Practice is disposable and server-held on loopback. Refreshing starts a fresh card. No accounts or chips are involved.

## Scorecard and positions

Distances below use yards. Both handicap columns are for reference. The source has 18 individual rows. White IN calculates to 2,895 and the full course totals 6,055 from White. The calculated sum overrides the printed subtotal.

| Hole | Par | Black | White | Gold | Red | HCP M / W | Bearing | White rise (ft) | Sand | Water |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 4 | 326 | 312 | 312 | 300 | 15 / 9 | 278.42 | -6.9 | 1 | 0 |
| 2 | 4 | 398 | 382 | 382 | 320 | 3 / 15 | 327.19 | 3.4 | 3 | 2 |
| 3 | 4 | 349 | 336 | 296 | 296 | 9 / 7 | 4.36 | 20.5 | 4 | 1 |
| 4 | 4 | 357 | 349 | 323 | 267 | 17 / 11 | 179.36 | -10.0 | 0 | 1 |
| 5 | 4 | 381 | 372 | 349 | 349 | 5 / 5 | 352.47 | 6.5 | 3 | 0 |
| 6 | 5 | 573 | 564 | 509 | 452 | 1 / 1 | 171.26 | -5.0 | 3 | 1 |
| 7 | 3 | 211 | 200 | 168 | 127 | 7 / 17 | 280.57 | -7.3 | 1 | 0 |
| 8 | 5 | 514 | 503 | 503 | 457 | 13 / 3 | 113.9 | 16.1 | 4 | 0 |
| 9 | 3 | 164 | 142 | 110 | 75 | 11 / 13 | 80.14 | -0.1 | 1 | 1 |
| **Out** | **36** | **3273** | **3160** | **2952** | **2643** | | | | | |

The heading follows the first segment of the numbered route. The photo and overhead drawings share a tee-up frame. The flag is inside the mapped green. Individual markers and cups are fitted estimates. All markers are on mapped decks. Holes 6 and 8 use the intervening route points to measure the dogleg. Other holes use marker-to-cup distance. Equal lengths can share a marker. The HUD reports the official length on the tee, then direct range to the cup. The approach view illustrates a mapped fairway lie near the pin.

## Sources and rebuild

The two original ZIPs remain untouched with the full course geometry, scorecard and elevation. [Hole 1](README.md) records the archives and first build. Its approved hole object is reused unchanged. Download the locked [GeoTIFF](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=-89.6039,40.7786,-89.5931,40.788&bboxSR=4326&imageSR=3857&size=1950,2240&format=tiff&pixelType=U8&interpolation=RSP_BilinearInterpolation&mosaicRule=%7B%22mosaicMethod%22%3A%22esriMosaicLockRaster%22%2C%22lockRasterIds%22%3A%5B55817%5D%7D&f=image) as `naip.tif`. The checked-in [wider aerial](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=-9974907.69975513,4979493.07914567,-9973211.091927111,4981368.601981007&bboxSR=3857&imageSR=3857&size=2750,3040&format=png32&pixelType=U8&interpolation=RSP_BilinearInterpolation&mosaicRule=%7B%22mosaicMethod%22%3A%22esriMosaicLockRaster%22%2C%22lockRasterIds%22%3A%5B55817%5D%7D&f=image) includes a 400-pixel margin for the comparison. The importer checks the TIFF digest and verifies its center against the display image. Use the same Python, NumPy and Pillow environment as Hole 1.

```sh
python dev/hill-country/mount-hawley/front.py "Mount_Hawley_PTown_Links_Course_Package (1).zip" "naip.tif"
node --test --test-reporter=spec dev/hill-country/*.test.mjs
```

- [USDA NAIP via USGS](https://www.usgs.gov/national-map-supporting-themes) is public domain. Tile `m_4008912_sw_16_060_20190801` is dated August 1, 2019. The locked export covers the full site. The aerial appears only on the review board. The renderer draws surveyed turf and original assets. Crown groups and roads are manual estimates on the half-resolution north-up image. Widths, height, species, obscured cart paths and changes since 2019 require on-course review. Trees and pavement are visual, with no speculative trunk collisions.
- Geometry © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Explicit feature assignments in `front.py` use the last five digits of the source way IDs. The archive retains the full IDs. Only assigned hazards affect play. Unclassified grass plays as rough. Lateral limits are estimated corridors clipped to DEM coverage. Drop points are provisional. The southern pond remains excluded from Hole 1.
- [USGS Mid-North Illinois DEM](https://www.fisheries.noaa.gov/inport/item/79888), Merrick-Surdex Joint Venture, 2022. Metadata lists no access constraints and warns of terrain changes. The projection uses GRS80 Illinois West US survey feet (EPSG 6457) with no epoch shift, and NAVD88 US survey feet (EPSG 6360). Reference pixels are inverted from Web Mercator. The local frame is rightward and forward in international yards. Heights use a common 780-foot offset. Bilinear sampling of the two-foot grid and nine nearby samples smooth the one-yard playing grid on 2–9. Values are signed 16-bit little-endian at 1/1024 yard. A five-yard grid outside the playable area is visual only and clamped at the DEM edge. The gradient, roll and grid use the playing survey. Fine breaks are estimates.
- Keep the attribution, ODbL link and a machine-readable offer of the derived OSM data or reproducible changes with any public distribution. Review source separation, scorecard permissions, distribution and attribution placement before launch. No club logo or commercial aerial is used.

## Runtime and tests

Course v4 is pinned by SHA-256 `312b0488f2ace7b7cf240cb41f8b68d50c9d7eee4207076afa888d52dc4d26bb`. Each new survey needs a new file and registry entry. Retain previous files, rules, references and opening templates. The migration's data block is the array of `opening(tee,0,hawley,holeIndex)` values ordered by hole then tee. The test compares all 36 against the shared reducer. No deployment, production flag change or hosted migration is part of this review.

Live archives each card, shot timeline and course reference under the current match lock. One terminal result settles total strokes after 9. An equal total moves no chips. Each Async hole has a 48-hour window, individual submissions and paired disclosure. The original timeout/forfeit, eight-stroke cap, two missed Live swings, game clock and replay rules remain in force. Hill Country still uses its single-hole configuration.

The rollback test is `node dev/hill-country/mount-hawley/proof.mjs` with the same local-only `PTOWN_LOCAL_PG` driver path and disposable `LINKS_TEST_DB` as the Live table proof. It uses synthetic users, advances fixture clocks, checks the legacy course, idle recovery, two-player Live settlement and 18 Async submissions including replays and duplicate receipts. It uses the existing private database clone, with the original SQL definitions for two missing projection helpers. Separate Vitest coverage drives the Async adapter per swing and both selectors. No historical state is changed. Still verify two authenticated devices, reconnects and concurrent commands before any release.
