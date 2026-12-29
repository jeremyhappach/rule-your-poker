# River City Run · War Drive to Crusens

## Route and reference data

Jeremy confirmed the westbound Arcade-only route on December 22, 2026.
Knoxville Ave is 514 m beyond the finish. The last major signal is Wisconsin
Ave on the south and Boulevard Ave on the north. The crossing is not Knoxville.

The Boat runs at 15 units/s for 180 seconds. The integral of its three-second
braking curve adds 22.5 units. Arrival lasts another three seconds, ending at
186 s. War Drive uses the same clock and one meter per longitudinal unit.
Starting farther east on the bluff at 40.724274, −89.559298 gives the full
2,722.5 m without compressing the route. The drive ends opposite the front of
[Crusens](https://crusenspeoria.com/venue/crusens-war-memorial/), 426 E War
Memorial Drive, at 40.732070, −89.587353. The camera turns left after control
ends. There is no additional driving or score for entering the lot.

| Station | OSM feature | Location relative to the player |
| ---: | --- | --- |
| 1,171 m | [Washington School](https://www.openstreetmap.org/way/64330504) | Right, on the bend before Grand Blvd |
| 1,236.6 m | [Grand Blvd](https://www.openstreetmap.org/node/1202687728) | Signal at the bend |
| 1,590.4 m | [Emo’s Dairy Mart](https://www.openstreetmap.org/way/63874780) | Left, southeast corner, 29 m before the crossing |
| 1,619 m | [Prospect Rd](https://www.openstreetmap.org/node/236813868) | Westbound signal |
| 1,696.8 m | [Walgreens](https://www.walgreens.com/storelocator/atm/peoria-il) | Left, OSM way 104224477 |
| 2,021.9 m | [Central / Monroe](https://www.openstreetmap.org/node/1205363236) | Signal |
| 2,384 m | [Alwan & Sons](https://alwanandsons.com/about/) | Right, OSM way 64339142 |
| 2,408.5 m | [LaGondola](https://lagondolaspaghettihouse.com/en-US) | Left, OSM way 63876668 |
| 2,436.5 m | [Wisconsin / Boulevard](https://www.openstreetmap.org/node/236801340) | Last major signal |
| 2,722.5 m | [Crusens](https://www.openstreetmap.org/way/63839280) | Left, one story with the street to its north |

The derived database in `src/lib/riverCityRun/warSurvey.json` is available under
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © [OpenStreetMap
contributors](https://www.openstreetmap.org/copyright). Data retrieved on
December 22, 2026. The ordered westbound ways are 99968492, 862925151,
−1518718737, −1518718738, −862925152, −103738504, 103738506, 398815773,
103738505, 978285872, 104466860 and 863239295, where minus means reverse.
Project longitude/latitude relative to Prospect at 84,484 and 111,049 meters
per degree. Interpolate the centerline every 10 m and retain a short overrun
for the draw distance. Route columns are east, north and elevation in meters.
Building rows are nearest station, offset (positive right), along-road span,
cross-road span, OSM way and verified name. Junctions hold station, name and
node. Building centers use the mean of non-closing vertices. The two closest
baseball diamonds on the right, [247632237](https://www.openstreetmap.org/way/247632237)
and [247632554](https://www.openstreetmap.org/way/247632554), store their
way ID and outline as station and offset in rounded meters. The road here
runs almost due west. Use 1619 minus local east for station and subtract
centerline north from the vertex north for offset.

[USGS 3DEP bare earth](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer)
was sampled in a 1000 × 600 float DEM export with requested bounds
−89.596, 40.717, −89.556, 40.735 in EPSG 4326. The TIFF origin is −89.596,
40.738 and cell size 0.00004°. The road climbs from about 168 m to 217 m near
Grand, then descends to about 202 m. These are terrain estimates. The road
and roadside share the profile, without changing speed or collision timing.

[USGS National Map public-domain imagery](https://www.usgs.gov/media/images/tnmcorps-national-map-imagery-layer)
informed relative footprints, the red roof and paved areas. All facade art is
original. The cart uses three gameplay lanes. Building widths and setbacks are
scaled for that view. Individual parking bays, tree positions, lighting, signs,
colors and unnamed buildings are stylized. The game uses original illustrated
elevations, with no third-party photographs bundled. Keep `crusens.svg` at 2:1
with the ground at the bottom for the course tile and finish. The freestanding
`crusensMarquee.svg` has its own pole and position in `warScenery.mjs`.

## Washington School bend

The [county aerial](https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos2024/MapServer/export?bbox=-89.5722968,40.7291861,-89.5646032,40.7342739&bboxSR=4326&imageSR=3857&size=880,765&format=jpg&f=image)
and [campus outline](https://www.openstreetmap.org/way/974674542) place the
school on the outside of the left bend. The route crosses North Grand
Boulevard here. The approach caption uses Washington School from about
1:11 to 1:18. The entrance carries the [district's current name, Reservoir
Gifted Academy](https://www.peoriapublicschools.org/o/rga/page/welcome).
See the [city record of the name change](https://www.peoriagov.org/Archive/ViewFile/Item/650#page=3).

The school station and signed offset in the survey locate the building.
The setback, windows, entrance and sign are stylized for the three-lane view.
Like Farmington, each road segment turns with the surveyed centerline.
The sunset moves across the view as the cart heads west.

## Landmark references

Marty Wombacher's *Meanwhile, Back In Peoria* photographs informed the visible
features of the businesses. These references are for reviewing the artwork.

- [Crusens, 2026](https://martin-wombacher.squarespace.com/blog/2026/6/2/a-guy-walks-into-365-barsagain-bar-number-134-crusens-on-war-memorial)
  shows the marquee, block wall, awnings, walk and planters.
  [The 2022 night view](https://www.meanwhilebackinpeoria.com/blog/2022/3/1/slices-of-peoria-this-week-crusens-on-war-memorial)
  shows the arched neon. The marquee displays a short excerpt of the photographed board.
- [Emo’s Dairy Mart](https://www.meanwhilebackinpeoria.com/blog/2022/6/7/the-dog-days-of-summer-this-week-a-cheese-dog-w-onions-at-emos-dairy-mart)
  shows the clown in profile, scalloped gable, circular trim, windows and picnic benches.
- [Alwan & Sons](https://www.meanwhilebackinpeoria.com/blog/2024/5/27/saturday-afternoon-cheeseburger-alwan-and-sons-luncheon-grill-special-memorial-day-edition)
  shows the steer, blue windows and long brick sign wall. The illustration
  combines two faces so the sign and entrance are visible during the pass.
  [Leonardo's](https://www.meanwhilebackinpeoria.com/blog/2022/2/22/slices-of-peoria-this-week-leonardos-pizza)
  shows the brick corner and shared LaGondola sign opposite the market.
- The [1200 E War Memorial Walgreens](https://www.walgreens.com/storelocator/atm/peoria-heights-il)
  uses the surveyed footprint and an approximate storefront. No clear photo of
  that branch was verified. The [stadium ad board](https://ppsfoundation.org/advertising/)
  is on the 300 block, past the stop. Only the grounds are visible. The diamond
  outlines are mapped. Fence details, infield markings, foliage, setbacks,
  individual parking spaces and sign offsets remain illustrative.

## Authority and qualification

Both layouts share `river-city-run/1`. The admitted config selects the layout.
Historical roads missing a course field use The Boat. War Drive has distinct
timings, lane sequences, moving traffic, two elevated routes and pickup choices.
Crusens uses the existing private blackjack shoe, rules and points with a
video cabinet. The Boat retains the original portrait, bridge and table.
No Live or Async registration or financial state changes.

Migration 20261222235400 extends only the two course allowlists and start
configuration. The existing commit function, access restrictions, immutable
results and one-active-run constraint remain. The candidate and installed
rollback checks in `dev/river-city-run/war-proof.sql` use the raised replay's
banked JSON in place of `:bank`. The checks cover ownership, mismatched state,
invalid scores, ties, duplicates, stale and late replay, successor, abandon
and both board periods. No gameplay records were kept.

Recovery worker v29 replaces only the River block in v28 with an isolated
esbuild IIFE export of `synchronizeRiver` from the server adapter. Keep the
other installed handlers intact. The exact worker passed both no-input
crashes and all four endgame replays before upload. Deployed source matches
and the recovery heartbeat was healthy.

Run `node --test dev/river-city-run/*.test.mjs` for both Boat paths (16,672
and 8,922), both War paths (15,372 and 7,572), moving hazards, route checks,
private cards, terminal and recovery checks. These are route choices rather
than maximum scores. Physical device smoke remains with Jeremy. Check the
climb, Emo’s on the left, cross traffic, the leftward stop, bank or play a hand,
and return to the War Drive board. Confirm The Boat still opens separately.
