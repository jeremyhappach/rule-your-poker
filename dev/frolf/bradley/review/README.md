# Bradley Park · historical layout review

## Play and compare all 18 historical holes

[Play hole 2](http://127.0.0.1:4268/classic.html) in the local review server.
Use Throw for the standing view, Passage for the crest and Basket for the
approach. The preset distance drive goes through the opening. Try −5° aim
to pass on the left, +2° on the right, or −3° to catch the wall. Restore the
preset with Restart and set loft to 0° to hit the underside of the roof.
The flight guide can be disabled. Switch between the two photos to compare
the same projected lie, trunks, estimated walls, bush and planned line. Both photos face
down the fairway. Undo, replay and restart operate on this page alone.

The player recognized the approximate routing in `route-98.json` on the
1997 photo. It preserves all 18 proposed lines and intermediate walk points
in the existing survey frame. The long walk to 13 is remembered, the route
over either bridge is conjecture, and the return from 18 remains unknown.
Select any hole in the local viewer. Hole 2 moves the tee lower to match the remembered
climb. In the Illinois West survey this line measures 353.1 ft at 180.4°.
The 2022 DEM rises 9.5 ft in the first 150 ft and drops 9.4 ft to the pin.
The [previous tee](http://127.0.0.1:4268/classic.html?tee=previous) plays
316.4 ft at 167° with a net drop of 8.7 ft and no passage. Both versions
share the same estimated basket. The 2025 course has a different second hole.

The player recalls solid sides and two open ends near the crest. Neither
the aerial nor the modern ground model verifies the historical structure.
The trial passage is 18 ft long, centered 150 ft forward and 9 inches right,
with a nominal 10 ft square opening. The masonry and pitched roof are
illustrative. The shared simulator checks swept contact with the two walls
and roof only when the field supplies that geometry. The openings are clear
in both directions. The distance and elevation figures describe the proposed
line, not a surveyed historical tee.

`classic.py` works across both pilot point cloud tiles before clipping the scene.
It favors low vertical support, then clusters in at least three height bands
spanning more than 10 ft, then isolated crown centers. Nearby competing
peaks are suppressed. For the lower tee, 118 stems remain after
excluding the road surface, including 21 inferred from crowns alone. Even a
return cluster can be a limb. The aerials are for checking the corridor and
tree stands. They cannot confirm exact historical trunk positions, sizes,
or individual trees. Height and canopy radius come from the modern cloud.
Diameter, branching, foliage and tee appearance are visual estimates.
The road centerlines use OpenStreetMap way IDs recorded with each polyline.

The shared historical field projects the ground and paths and supplies collision cylinders
directly to the shared Frolf simulator. The historical renderer draws their
matching trunks. The guard bush stays in its first estimated position on the
aerial. It is now about 18 ft short and 1 ft left from the lower tee, roughly
17 ft across and 11 ft high. Its overlapping columns
use ordinary vegetation contact. Test low shots, loft and both sides.
The historical layout uses provisional par 3 throughout and no unverified OB.
The local viewer uses calm, direct-control practice with fixed putts and adjustable
loft. Production retains the admitted settings and wind for the round.

## Compare modern holes and sketch the old route

Open [the comparison](http://127.0.0.1:4268/) on the PC running the local server.
The first view shows Peoria County's 1997 aerial and the game's first three
**modern** lines. Numbered discs are tees. Rings are estimated basket positions.
Select an Original route hole and **Mark the old holes** to record a recollection.
Click a marker name, then the map. A white dotted link connects consecutive
baskets and tees to check the remembered walk. The 2022 relief layer and height
differences under the marks use the modern DEM, sampled at approximately 2.1 ft.
Undo removes the last change in this visit. Save points exports
a GeoJSON file with WGS84 coordinates. Marks stay in this browser on this
origin. No account, game server, database or score submission is involved.

## What to verify

The player remembers walking away from the road on 1, turning back for a longer
2, climbing through a tight tree corridor, throwing through or around a passage
at the crest, then descending toward a basket guarded by a large bush.
From there the player crossed the road to a shorter uphill 3, crossed again
to a short straight 4 with the pin inside a ring of trees, and crossed again
to a longer dogleg left on 5. Hole 6 played shorter and uphill with a giant
tree guarding the basket. Hole 7 climbed and bent right near its basket.
The walk from 7 up to 8 was a separate, very steep climb. Hole 8 had the road
to the thrower's right and a basket in a large mulch bed. Hole 9 was very
short, densely wooded and steeply downhill. The map checks the last turn,
the side of the road marker, and the net climb between 7 and 8. The climb
uses endpoints on the 2022 terrain and does not measure the walking path.
A crossing describes the walk to the next tee.

Holes 10–12 are tentative recollections. Tee 10 may have been near the ninth
basket with a relatively straightforward shot. A road crossing may have led
to 11 and 12, two opposing holes with a canopy between them. Mark the crossing
under Old 10 and the canopy once under Old 11. The canopy is a shared landmark,
not evidence of any specific trunk or collision. Compare the distance from 9
to 10 and the angle between the marked throws independently from the game.
The player distinctly remembers a long walk down the road from 12 to 13.
They recall crossing the road and are uncertain whether they crossed a bridge.
Use the long walk as the stronger clue. Leave both banks open. “Down the road”
does not establish a compass bearing or an elevation change. The walking
estimate connects the basket, any marked road points and the next tee in
sequence. No bridge is required or automatically added.

[12 → 13](http://127.0.0.1:4268/#old12) frames two modern road bridges A and B
on the 1997 photo. The road between their centers measures about 510 ft.
This is a scale reference only. Neither the existence of the same structures
in 1998 nor the player's route is established by present-day map tags.
The review line uses © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
ODbL 1.0, from the existing Bradley park.json source. It follows ways
104354007, 104354011, the last three nodes of 70725652, then 104354078 and
104354079 in reverse. Shared endpoints are merged and vertices projected
through survey.pixel to 0.1 reference pixel. The two terminal ways carry
bridge tags. This layer adds no course features or collision geometry.

The direction and landmark recollections for 13–18 are tentative. Holes 13–16
may have followed the creek in one direction with water on the left. Holes
17–18 may have returned with a road to the left. Left is the thrower's left.
The game turns south on 16. Do not infer a historical turn from this overlay.

No throw over a road or modern hole identity is assumed. Both
[Ledgestone](https://shopledgestone.com/blogs/news/2021-course-preview-bradley)
and [UDisc](https://udisc.com/courses/bradley-park-XESG) date a redesign to
2000. The current 274 ft first and 192 ft second both head northeast. The
current 338 ft third heads south toward the road. This is a comparison, not
a historical identification. Verify the specific road, throwing direction,
starting points, pins and guard bush before building a playable historical
version. The 1997 photo cannot establish hole numbers or pin coordinates.

The game view runs the existing `park/2` field, renderer and simulator with a
backhand midrange in calm conditions. Compare Tee and Map, adjust aim or
power, and use Throw or Reset. Fit hole isolates the modern line. The
game plan uses that hole's current hazards, paths, tree centers and contours.
The overlay of the 2025 guide uses a two-point similarity fit to the
current game's tee and pin. The fit is circular evidence for those positions.
The guide panel is cropped to the map. No guide tree symbols feed the LiDAR
inventory. Both aerials use the same north-up Web Mercator extent. Photo
registration, shadows and cropping introduce uncertainty.

## Reproduce locally

Run from the repository root with Node, curl.exe, Poppler and Python with
NumPy and Pillow. The review-only packages laspy 2.7.0 and lazrs 0.9.0
are isolated in `test-results/bradley/new/python`. All downloads and generated
reference files stay under ignored `test-results/bradley`. Keep that directory
out of source control and out of production. The fetcher reuses cached inputs,
checks the PDF and USGS file digests and renders the 18 sheets.

```powershell
$python = "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
& $python -B dev/frolf/bradley/review/fetch.py
& $python -B dev/frolf/bradley/review/survey.py
& $python -B dev/frolf/bradley/review/classic.py
# For a new revision only, supply the original OSM export and use a new output name.
# & $python -B dev/frolf/bradley/review/park98.py test-results/bradley/park.json
$env:BRADLEY_SURVEY = "1"
node --test dev/frolf/bradley/review/review.test.mjs dev/frolf/*.test.mjs
node dev/frolf/bradley/review/serve.mjs
```

## Evidence and limits

- [County 1997](https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos1997/MapServer/0/iteminfo)
  credits Peoria County and Merrick. [County 2024](https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos2024/MapServer)
  credits the county, Pictometry International, Tri-County Regional Planning
  Commission and State of Illinois. No production redistribution license
  was established. Keep these images and the
  [Ledgestone PDF](https://s4.ledgestoneopen.com/img/2025-07/ec10bd04-Bradley-Park-Layout.pdf)
  in private review only. The game data retains its
  [OpenStreetMap attribution and ODbL terms](../README.md).
- [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) provides the
  [2022 two-foot DEM](https://www.fisheries.noaa.gov/inport/item/79888)
  and [classified point clouds](https://www.fisheries.noaa.gov/inport/item/70282)
  for Mid-North Illinois block 2. Use the Mount Hawley projection to Illinois
  West (EPSG 6457) with NAVD88 heights in US survey feet (6360). Sample the
  four-tile terrain at 101 positions on each modern line. The two LiDAR
  tiles spanning hole 2 are processed as a single surface across their seam.
- In the pilot, high vegetation is normalized to bare ground. Peak detection
  and nearby lower returns estimate centers. Nine-foot suppression reduces
  duplicate detections but can merge close trunks. Height and radius use the
  97th percentile of assigned cell tops and the 82nd percentile of their
  distance from the peak. The rings show crown estimates. Teal indicates
  clustered vertical support, lime indicates a canopy-center approximation.
  Pink low returns may include shrubs or other objects. These data cannot
  identify the remembered bush or prove a stem existed in 1998. The diagnostic rings are independent of the game inventory.
- The pilot's 2024 pad axis uses the visible long edges in a high-resolution
  county export. Its front is about 11 ft from the game's starting point.
  Comparing from that edge to the same provisional pin gives about 181 ft
  against a printed 192 ft. Different tee reference points may contribute.
  Keep historical and modern endpoints separate.

The published `park/1998-1` asset uses a common inventory of 728 estimated stems
from four cloud tiles. The 2022 ground and vegetation represent modern evidence.
Recollections establish the direction and obstacles. All 18 tees and baskets are
estimates, especially on the back nine. Retain this immutable asset and the 2025
package for saved rounds and replays. County photography stays in local review.
