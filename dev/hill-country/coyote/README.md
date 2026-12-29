# Coyote Creek Golf Club, Bartonville, Illinois

The [hole sheet](evidence.csv) covers 1 through 18 in playing order. Each row links to the club card, rating records, independent card, two yardage book pages, the tee-to-green line, the green, the primary aerial and the height service. The notes describe what is visible and what remains open. [Inputs and hashes](inputs.json) identify the exports reviewed on December 28, 2026 (Central time).

## Card decision

Jeremy selected the rated card. The [CDGA record](https://www.cdga.org/clubs.asp?cid=90) is the check on the five totals. The indexed [USGA record 7706](https://ncrdb.usga.org/courseTeeInfo?CourseID=7706) supports Black and the combination. The direct USGA page returned HTTP 403. Hole-level values and men's stroke indexes follow [Ariad](https://www.ariad.golf/courses/coyote-creek-golf-course-bartonville-il--91b007c6-80de-5759-a992-b946bfe933dc) and [GolfCore](https://www.golfcore.org/courses/coyote-creek-golf-club/). [Grassy](https://www.grassy.golf/courses/coyote-creek-golf-club-us-il) gives an additional Blue check. [Foretee](https://gcr.foretee.com/golf-course-scorecard/illinois/bartonville/usa/coyote-creek-golf-club/15408/) has no role in the selected yardages.

| Choice | Out | In | Total | Tee ID |
| --- | ---: | ---: | ---: | ---: |
| Black | 3,186 | 3,481 | 6,667 | 0 |
| Black-Blue | 3,135 | 3,305 | 6,440 | 4 |
| Blue | 2,982 | 3,207 | 6,189 | 1 |
| White | 2,749 | 2,988 | 5,737 | 2 |
| Gold | 2,304 | 2,465 | 4,769 | 3 |
| Par | 36 | 36 | 72 | |

The [club front](https://golfcoyotecreek.com/wp-content/uploads/2019/09/Front9-3.jpg) and [back](https://golfcoyotecreek.com/wp-content/uploads/2019/09/back9-1.jpg) images give 6,701 / 6,225 / 5,744 / 4,769. Their differences on 8 and 10 and the 11 differing indexes are retained in the club columns. The combination uses Blue on 2, 9, 10, 14, 16 and 18 and Black elsewhere. It reuses those markers. The [club](https://golfcoyotecreek.com/about/) credits Bruce Borland. [Golf Course News](https://archive.lib.msu.edu/tic/gcnew/article/2000jan35.pdf) describes Chris Cochran and Rick Jacobson helping finish his design. GolfCore lists the opening in 2001. Recent imagery controls the layout.

## Spatial evidence and rights

- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supply the [course boundary](https://www.openstreetmap.org/way/835852664), March 27, 2022 hole lines and mapped pads, grass, cart paths, greens, sand and water. The filtered extract in osm.json and derived mapping database in [coyote-geometry.json](../../../src/lib/hillCountry/coyote-geometry.json) are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The Ways columns identify source features. Paths include adjacent stretches for context. The public geometry asset exposes the corrections. No third-party yardage book artwork or proprietary contour grids are included.
- [USDA NAIP](https://planetarycomputer.microsoft.com/dataset/naip) public-domain imagery from July 1, 2025 (60 cm) provides the common frame. July 19, 2023 imagery (30 cm) helps separate sand, shadows and cut lines. The 1,600 by 1,500 export spans 1,280 by 1,200 projected meters in EPSG 3857. Local distances apply the latitude scale factor. [County GIS](https://data-peoriacountygis.opendata.arcgis.com/) and [2024 leaf-off imagery](https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos2024/MapServer) provide independent checks. The cache reaches 0.1493 projected meters per pixel, about 11 cm locally. Native resolution is unconfirmed. County and Pictometry rights are reserved. County imagery and elevation rasters stay outside the distribution.
- [USGS 3DEP](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) supplies the public-domain terrain. The roughly one-meter export covers the [2022 Mid-North acquisition area](https://www.fisheries.noaa.gov/inport/item/79888). The mosaic chooses the available source at export. The [2012 Peoria DTM](https://gis.peoriacounty.gov/arcgis/rest/services/Elevation/peoriadtm/ImageServer) has 3.5-foot cells in EPSG 3436. The largest absolute profile difference was 3.71 feet on 10. [USGS usage information](https://www.usgs.gov/programs/national-geospatial-program/supporting-themes) covers the federal data.
- The [Ariad book](https://guides.ariad.golf/coyote-creek-golf-course-bartonville-il--91b007c6-80de-5759-a992-b946bfe933dc/yardage-book.pdf) and GolfCore's 17 mapped greens were visual checks. No surveyed pin or tee sheet was available. The right and forward slopes are broad terrain estimates. The game uses local slopes from the smoothed elevation surface for putting and the existing terrain/3 model for signed pin height and contact along the flight.

## Reading the reconstruction

The first coordinates, bearings, distances and height profile in the CSV describe the review line. Raw OSM length is preserved separately. The line on 12 stopped about 48 yards short and was extended onto the mapped green. The cup and individual tee columns are modeled WGS84 points. The fitter picks points inside mapped pads and inside the corresponding green lobe, minimizing residual distance along the visible bends. All 90 routed lengths are within half a yard by construction. That agreement cannot independently verify the markers. Hole 10 starts Black on the second pad. The older 437-yard number suggests the rear pad. Holes 1 and 7 use opposite lobes of one green.

Summer cut lines guide the fairway corrections on 15 and 16 and the turf islands within sand on 7. Rough is the default playable surface outside the mapped features. Tree symbols approximate observed canopy and cast shadows. Exact trunks, low branches, boundary stakes and daily cup locations remain uncertain. Play uses bounded corridors with nearby water clipped at the outer survey margins. Four NAIP lake outlines measure about 8.51 acres together (2.54 east of 2, 2.81 beside 13, 0.66 in front of 8, 2.50 beside 1, 10 and 18). Smaller mapped features add about 0.75 acre. Seasonal edges and banks under trees prevent an exact check of the club's ten-acre description.

## Reproduction and acceptance

Use the matching naip0.jpg, naip1.jpg and usgs.tif exports listed in inputs.json. Check the hashes before rebuilding since the services can change. Run from the repository root with the existing Python environment containing NumPy and Pillow. A changed asset requires a fresh version and matching opening templates.

```sh
python dev/hill-country/coyote/build.py INPUT_DIRECTORY
node dev/hill-country/coyote/compare.mjs INPUT_DIRECTORY
node --test "dev/hill-country/*.test.mjs"
```

The local Edge fixture creates 18 comparison sheets with the aerial, actual course map and player cameras. The approach lie is illustrative. Review the full route and then each hole at the tee, on approach and zoomed. Pay particular attention to the shared green, water carries on 8 and 13, extra carry off the high tee on 16 and the deep crossing on 17. The fixture does not exercise an authenticated device.

The candidate proof is generated by `node dev/hill-country/coyote/proof.mjs --candidate`. Omit the flag after installation. Both variants use a transaction with rollback. Check all side, length and tee combinations, old-course restrictions, multiplayer recovery, settlement and replay before release. On device check an Arcade save and resume, an 18-hole Back wrap from 18 to 1, the Live card and an accepted Black-Blue Async challenge. Verify the selected marker on both colors and signed elevation as the lie changes.
