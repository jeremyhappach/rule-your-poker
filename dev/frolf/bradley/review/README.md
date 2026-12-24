# Bradley Park · historical layout review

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
2, and throwing toward a basket guarded by a large bush around 1998. The
first two looked OK to the player at review, without a precise pin survey.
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
  identify the remembered bush or prove a stem existed in 1998. No inferred
  point affects collisions.
- The pilot's 2024 pad axis uses the visible long edges in a high-resolution
  county export. Its front is about 11 ft from the game's starting point.
  Comparing from that edge to the same provisional pin gives about 181 ft
  against a printed 192 ft. Different tee reference points may contribute.
  Keep historical and modern endpoints separate.

New gameplay must use its own immutable identity after layout review. Preserve
the existing Bradley package, both legacy woods configurations, invitations,
putt and loft settings, and historical playback.
