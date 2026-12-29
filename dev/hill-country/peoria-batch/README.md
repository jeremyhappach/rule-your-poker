# P-Town Links | Four Peoria courses

## Evidence and limitations

The four surveys use the existing P-Town Links rules, controls, flight, putting, tree rendering and round order. The game offers one men's card per course. The short rounds start at 1 or 10 and an 18 starting on the back wraps to 1. No changes to the completed course packages.

- **Donovan, 2014 reconstruction.** The [Park District budget](https://peoriaparks.org/wp-content/uploads/2016-Budget_web_Part-II.pdf#page=38) records the closure. The [2014 golf guide](https://cdn.ymaws.com/www.ilparks.org/resource/resmgr/publications/2014_golf_guide_smaller.pdf#page=25), [Offcourse card](https://offcourse.co/courses/scorecard/leo-donovan-golf-course/) and [Foretee card](https://gcr.foretee.com/golf-course-scorecard/illinois/peoria/usa/leo-donovan-golf-course%2C-closed-2014/4600/) establish the historic Blue set. The numbered sequence is reconstructed from those distances and pars, consecutive tee and green proximity, and clubhouse returns on July 24, 2014 imagery. June 2012 and county 2011 and 2015 aerials give secondary coverage. No surviving numbered official routing sheet was located. The sequence and individual marker placements remain interpretations.
- **Madison.** Use the district [scorecard and map](https://ppdgolf.org/courses/madison/scorecards/) for men’s Blue and compare with [Ariad](https://www.ariad.golf/courses/madison-golf-course-peoria-il--84a8608a-42d0-57aa-9b39-469dd341b31e). The short back nine is intentional.
- **Kellogg.** Use the district [championship scorecard and map](https://ppdgolf.org/courses/kellogg/scorecards/), [CDGA](https://www.cdga.org/clubs.asp?cid=154&cn=Kellogg+Golf+Course) and [ParBook](https://parbookgolf.com/golf-courses/kellogg-golf-course-peoria-il). Use the championship course, including the back pad on 7.
- **WeaverRidge.** The [club site](https://www.weaverridge.com/golf/course) and [club graphic](https://www.weaverridge.com/images/pictures/weaver-scorecard.png) show a different set with a 7,000-yard Black option and a printed total inconsistent with two par-36 nines. Use the [CDGA Gold rating](https://www.cdga.org/clubs.asp?cid=294) and [Golf USA Info hole rows](https://www.golfusainfo.com/clubs/weaverridge-golf-club-peoria-il/) for 6,876 yards and par 72. Compare routing with [Number and Line](https://numberandline.com/courses/weaverridge).

### How to read the hole review

[Review lines and geometry](survey.json) and [source raster requests with checksums](inputs.json) retain the evidence for reproducing the package. The three active courses use numbered geometry and selected features from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted spatial databases are available here under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) and via the course picker. Compare the mapped features with [USDA NAIP](https://planetarycomputer.microsoft.com/dataset/naip) July and August 2025, 2023 imagery and [county orthophotos](https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos2024/MapServer). No claim of an on-site 2026 inspection.

The digitized mowing lines, pads, greens, sand, waterways and paths reflect visible boundaries and mapped features. Tree crowns are estimates from multi-season canopy and shadow coverage. They use the existing scene system and do not represent surveyed trunks. Seasonal stream widths, water levels, individual trees and mowing edges can change. Tee points and representative cups are fitted within the observed pad and green using the published distance, without rescaling the property. Yardage agreement tests that fit. It cannot verify daily marker or pin positions.

[USGS 3DEP](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) supplies current-course terrain and the [Peoria County terrain model](https://gis.peoriacounty.gov/arcgis/rest/services/Elevation/peoriadtm/ImageServer) supplies historic ground. The engine samples a one-yard grid with a coarser five-yard background. Smoothed ground heights determine the putting breaks. These are estimates of green contours, with no independent cup-level survey. See the CSVs for WGS84 endpoints, reviewed and fitted distances, bearings, nearby water, crown counts and slopes.

SI is the men's stroke index. Bearings are initial and direct from north in degrees. Rise is feet from tee to pin. Grade gives rightward and forward rise in percent across ten yards at the pin in the direct tee-to-pin frame. Sand counts modeled traps in the corridor, including close neighbors. Water spans are approximate yards from the tee along the line. A dash means no centerline crossing. Nearby hazards can still be in play.

## Donovan Golf Course 2014

**Blue · 3,381 out + 2,927 in = 6,308 yards · Par 36 + 35 = 71** · [Coordinates and measurements](donovan.csv)

|Hole|Par|SI|Yards|Bearing|Rise|Grade|Sand|Water|Layout|
|---:|---:|---:|---:|---:|---:|---:|---:|:---|:---|
|1|4|15|352|1.6/356.08|-3.0|0.16/1.94|0|-|North from the clubhouse to the oval green|
|2|5|1|513|157.89/142.92|-2.5|0.03/1.54|2|-|Southeast bend near the railway, two traps|
|3|3|9|220|278.11/278.11|2.8|0.35/4.39|0|-|West toward the entrance drive|
|4|4|13|376|352.18/352.18|-10.1|1.09/2.37|3|-|North along the sand-lined approach|
|5|4|11|352|176.04/176.04|16.5|0.12/3.01|1|-|South up the central rise|
|6|4|3|420|338.98/321.4|-2.7|-1.24/3.33|1|-|Turn west toward the northwest corner|
|7|4|5|410|181.44/181.44|-4.9|-1.01/2.71|0|-|South along the western boundary|
|8|4|17|345|13.1/13.1|0.9|-1.5/2.3|0|-|Northeast return by the woods|
|9|4|7|393|163.42/138.81|25.8|-2.95/0.28|3|-|Turn east and climb toward the clubhouse|
|10|4|16|314|246.28/246.28|-20.2|2.37/2.02|0|-|Drop southwest into the wooded section|
|11|4|4|418|80.54/67.53|26.3|-4.95/3.71|0|-|Climb east, bending northeast|
|12|4|6|370|126.3/139.02|-1.0|-0.32/0.68|0|55-81|Southeast over the middle pond|
|13|4|14|316|0.62/0.62|14.9|-0.94/2.79|0|-|North along the street edge|
|14|3|10|158|275.83/275.83|0.8|4.24/4.54|0|83-92 / 105-128|West across two parts of the same pond|
|15|4|18|320|144.83/144.83|-1.4|-2.85/0.29|0|-|Southeast through the gap between ponds|
|16|5|2|521|263.8/263.8|-21.2|2.32/1.97|0|-|West down the southern tree belt|
|17|4|12|327|19.58/19.58|21.0|0.1/4.4|0|-|Climb north-northeast along the boundary|
|18|3|8|183|99.95/99.95|14.7|-2.06/3.03|1|-|East up to the last greenside trap|

## Madison Golf Course

**Blue · 3,037 out + 2,439 in = 5,476 yards · Par 35 + 34 = 69** · [Coordinates and measurements](madison.csv)

|Hole|Par|SI|Yards|Bearing|Rise|Grade|Sand|Water|Layout|
|---:|---:|---:|---:|---:|---:|---:|---:|:---|:---|
|1|4|13|329|230.25/230.25|-0.1|1.42/2.14|1|-|Southwest opening, one trap|
|2|5|1|532|56.84/55.68|0.9|0.96/0.79|2|-|Long northeast return between traps|
|3|4|5|386|352.36/351.45|2.9|0.99/1.73|0|-|North along the wooded edge|
|4|3|17|185|78.13/78.13|5.5|-0.23/3.0|0|-|East through a break in the trees|
|5|4|11|339|207.45/197.95|0.9|0.25/1.65|1|-|Southward curve around the tree line|
|6|4|7|376|33.9/22.37|1.7|1.58/1.87|1|-|Bend north to sand on the west|
|7|3|3|221|140.14/140.14|2.2|1.51/1.59|1|-|Long diagonal par three to a broad trap|
|8|4|9|354|243.24/239.59|-2.1|0.27/1.23|0|-|Southwest return through the trees|
|9|4|15|315|181.78/181.78|4.4|-0.81/2.6|1|-|South toward the clubhouse|
|10|4|2|352|46.78/61.32|3.0|0.72/3.51|1|-|Northeast start with a right turn|
|11|4|6|336|359.1/359.1|2.4|0.51/-0.21|1|-|North past a west-side trap|
|12|4|10|319|90.64/90.64|0.1|-2.78/1.37|1|-|East beside the residential edge|
|13|3|16|156|200.37/200.37|3.4|1.02/1.73|1|-|Short south-southwest approach|
|14|4|8|298|298.18/298.18|2.2|-0.67/0.48|3|-|Northwest diagonal into the sand cluster|
|15|4|14|264|127.62/127.62|-0.8|-0.43/-0.43|5|-|Southeast along the parallel corridor|
|16|4|12|275|305.38/305.38|5.1|-0.51/2.37|5|-|Northwest to the heavily bunkered target|
|17|3|18|111|168.13/168.13|-1.4|0.29/2.09|2|-|Short southbound shot with sand on the right|
|18|4|4|328|259.05/243.78|3.5|-1.52/0.1|0|-|West then southwest to the clubhouse|

## Kellogg Golf Course

**Blue · 3,353 out + 3,422 in = 6,775 yards · Par 36 + 36 = 72** · [Coordinates and measurements](kellogg.csv)

|Hole|Par|SI|Yards|Bearing|Rise|Grade|Sand|Water|Layout|
|---:|---:|---:|---:|---:|---:|---:|---:|:---|:---|
|1|4|13|371|140.37/140.37|16.2|-0.81/3.28|2|-|Climb southeast past fairway and greenside sand|
|2|5|1|540|132.6/157.17|15.9|0.55/1.81|1|-|Swing south around the pond|
|3|4|5|405|273.47/273.47|-26.2|-0.42/2.48|3|-|West along the back fence|
|4|3|17|150|71.87/71.87|-4.0|0.92/2.36|3|-|East-northeast to the sand cluster|
|5|5|15|518|343.59/343.59|14.5|1.51/2.77|2|92-96|Northwest over the drainage channel|
|6|4|9|353|334.24/321.61|-19.7|0.68/3.38|0|155-164 / 280-297 / 304-309|Northwest through channels and the pond|
|7|4|3|409|115.51/135.36|10.3|2.44/0.53|2|100-104|Turn right across the channel|
|8|3|7|224|25.46/25.46|4.1|1.72/2.6|2|-|Northeast between two traps|
|9|4|11|383|208.07/214.74|-17.1|0.23/3.4|0|328-356|Southwest over the closing pond|
|10|4|12|394|342.4/325.27|-15.3|0.2/3.13|0|68-77 / 351-355|Northwest across the channel twice|
|11|5|4|552|96.32/97.63|21.3|0.81/3.55|3|123-128|East past the field and creek|
|12|3|14|193|96.01/96.01|12.9|-2.36/2.85|2|-|East to a raised green with sand|
|13|4|2|428|183.65/183.65|10.6|0.89/3.37|0|-|South along the perimeter|
|14|4|6|411|354.79/1.48|-6.4|-1.0/2.43|0|-|North with a shallow bend|
|15|4|18|343|193.9/184.39|1.3|-2.85/1.0|1|-|South with a turn back toward the green|
|16|3|16|209|304.24/304.24|-11.7|1.46/2.35|1|-|Northwest downhill to one trap|
|17|5|8|500|117.09/130.21|33.8|-0.4/3.18|2|326-391|Southeast with the pond splitting the approach|
|18|4|10|392|309.36/309.36|-23.8|-0.13/3.61|0|-|Northwest downhill beside the drainage line|

## WeaverRidge Golf Club

**Gold · 3,378 out + 3,498 in = 6,876 yards · Par 36 + 36 = 72** · [Coordinates and measurements](weaverridge.csv)

|Hole|Par|SI|Yards|Bearing|Rise|Grade|Sand|Water|Layout|
|---:|---:|---:|---:|---:|---:|---:|---:|:---|:---|
|1|5|3|535|273.81/273.19|-23.2|0.18/-3.02|6|-|West past the opening sand complex|
|2|4|13|385|156.89/173.6|16.8|-1.6/2.71|3|-|South along the ridge between houses|
|3|5|7|514|275.94/272.2|-33.5|-0.74/1.02|5|-|West down toward the woods|
|4|3|17|182|24.09/24.09|-10.7|2.21/-0.55|2|-|North through a forest opening|
|5|4|9|382|124.36/101.62|1.1|-1.72/1.66|3|32-211|Southeast across the lake then turn east|
|6|4|5|382|10.35/6.01|-15.5|-0.04/2.25|2|320-349|North over water near the target|
|7|4|1|428|84.11/87.82|18.0|0.78/1.93|2|85-93|East across a narrow water gap|
|8|3|15|194|173.2/173.2|-33.2|2.48/-1.22|2|-|South down a wooded chute|
|9|4|11|376|189.28/183.71|-8.6|1.78/2.8|2|-|South along the eastern woods|
|10|4|8|413|180.37/196.87|-61.6|-2.8/0.13|3|359-372|South then southwest over the creek|
|11|5|10|489|220.09/214.56|-56.7|1.23/3.13|2|184-194 / 367-381|Southwest down the ravine, creek twice|
|12|3|12|223|275.14/275.14|-96.8|-1.07/-0.79|1|-|Steep downhill shot west|
|13|4|4|427|38.11/31.78|17.7|-1.6/1.67|2|29-38|Northeast over the creek and up|
|14|4|16|362|211.69/216.11|-51.5|1.5/2.6|2|-|Southwest along the drainage|
|15|4|2|449|293.66/306.23|-30.5|0.61/1.32|3|-|Turn north near the highway edge|
|16|4|14|401|82.93/73.39|14.0|-0.28/-0.11|5|-|East then northeast through sand|
|17|3|18|178|83.95/83.95|-6.5|-0.45/1.48|2|62-122|East over the pond|
|18|5|6|556|57.48/44.14|-65.8|-1.23/0.95|5|166-174 / 319-325|Northeast through two creek bends|

## Storage and release checks

The [Vercel team usage page](https://vercel.com/jeremy-8e2b/~/usage#deployments-storage) showed **7.6 GB of 10 GB deployment storage** and **2.06 GB of 10 GB function storage** on December 29, 2026 before release. The [storage categories](https://vercel.com/docs/deployment-storage) are distinct. The two existing API functions include the JSON files. The picker uses the small catalog and loads a selected survey on demand. Aerials, elevation rasters and review frames stay outside the deployed assets. The courses reuse the installed camera, trees, sky and selector art.

|Survey|File bytes|Gzip bytes at level 9|
|:---|---:|---:|
|donovan|3,306,890|2,149,559|
|madison|2,878,578|1,700,939|
|kellogg|3,721,760|2,494,332|
|weaverridge|4,080,746|2,793,876|
|Combined|13,987,974|9,138,706|

Together, the two API copies add approximately 27.98 MB uncompressed per region before platform compression or deduplication. The measured browser build was 94,994,164 bytes, up 4,225 bytes from the prior local build, with 5,836 bytes remaining under the separate 95,000,000-byte limit. Gzip totals illustrate transfer size only.

### Results before publication

TypeScript, the production build, 5,333 application tests, 241 harness tests and 174 Links checks passed. The local browser fixture selected every new course and rendered all 72 holes. One carry test exposed two distinct intersections of the Donovan 14 pond, now reflected in the measurement table and tests.

The combined connector request timed out. Each course then passed the complete rollback transaction independently with the same migration candidate, and again after the single installation. All eight runs reported zero remaining proof users. Each checked the eight front and back round configurations, rejection of incorrect tee indexes, the existing course dispatch, and the Live and Async play and real settlement fixtures. The proof changes mode flags only within rollback transactions.

### Reproduction and acceptance

- Put the original files from inputs.json under a local evidence directory. Run `python dev/hill-country/peoria-batch/build.py <directory>` using NumPy and Pillow. The builder checks inputs before sampling. The JSON files remain the shared course source. Do not regenerate older courses.
- Run `node --test "dev/hill-country/*.test.mjs"` and `npm run build`. Run `node dev/hill-country/peoria-batch/compare.mjs <directory>` with the original imagery for local side-by-side views. All 72 rendered in the browser with aerial, map, player, illustrative approach and landing views.
- `node dev/hill-country/peoria-batch/proof.mjs --candidate` emits a transaction including the migration for rollback testing. Omit the flag for the installed proof. Append `--course=donovan`, `--course=madison`, `--course=kellogg` or `--course=weaverridge` to give each course a separate transaction within the connector timeout. It exercises round admission, invalid markers, route order, existing courses and the Olmos Live and Async settlement fixtures.
- Device acceptance remains with Jeremy. Check the historic label, change course, start a front three and a back six, compare cards and water on Donovan 14, Kellogg 17 and WeaverRidge 11, try Madison’s short 17th, then check a back-start 18 wraps to 1. Reopen an existing Peoria CC and Coyote Creek round.
