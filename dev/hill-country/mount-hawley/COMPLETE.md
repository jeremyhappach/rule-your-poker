# Mount Hawley Country Club · all 18 holes

[Choose a round](http://127.0.0.1:4207/club) · [Front nine](http://127.0.0.1:4207/front) · [Back nine](http://127.0.0.1:4207/back) · [Start on 10 and finish on 9](http://127.0.0.1:4207/play?hole=10&tee=1&rounds=18&side=back)

The loopback review uses the game controls and server shot engine. It is solo, unranked and disposable. Refreshing starts over. The comparison pages show the 2019 aerial beside the tee view, an illustrative fairway approach or the overhead artwork. Their direct hole links start partway through a side. Open the scorecard there to compare tee lengths and men's and women's handicap ranks.

```powershell
$env:HAWLEY_PORT='4207'
node dev/hill-country/mount-hawley/serve.mjs
```

## Round and scoring

The opening freezes the course hash, tee, cup, length and side. The same order is used in Arcade, Live and Async. Short rounds take the first 3, 6 or 9 holes on the selected side. A full round starting on 10 continues on 1 after 18. Scores and replays use the actual hole number for display. Async keeps the ordinal as the receipt and pairing key.

| Side | Par | Black | White | Gold | Red |
|---|---:|---:|---:|---:|---:|
| 1–9 | 36 | 3,273 | 3,160 | 2,952 | 2,643 |
| 10–18 | 35 | 3,086 | 2,895 | 2,667 | 2,437 |
| All | 71 | 6,359 | 6,055 | 5,619 | 5,080 |

The source is the package's `data/scorecard.json`. White uses the individual rows to correct the printed back-nine subtotal. Handicap ranks are informational. The header counts all strokes, including the current hole. Relative par is calculated through the last completed hole. For example, a four on a par four draws a 4 on the paper and adds zero to relative par.

Live uses one dealer game, with a single play-chip stake for the full selection. The lower aggregate wins. Ties move no chips. Async seals each pair independently. The time window, missed swings, eight-stroke cap and forfeit rules are unchanged. Arcade has one private run per round, reports one total to the matching leaderboard and never enters settlement. The prior Hill Country and v4 Mount Hawley registries remain for existing saves. New selections use only v5. The earlier practice drills remain separate.

## Survey and rendering

See [the original inputs and licenses](README.md) and [the locked NAIP export, transformations and source links](FRONT_NINE.md). Keep the original ZIPs and v4 package. The same USGS export of USDA NAIP tile `m_4008912_sw_16_060_20190801` includes both nines, including the eastern holes. The small Hole 1 ZIP alone would be insufficient. The 2019 photo is a reference on the comparison pages. Player, approach and map views draw original artwork. Tree groups and roads are traced in the aerial frame and projected into course coordinates. The tee camera follows the first segment of the numbered route.

```sh
python dev/hill-country/mount-hawley/front.py "Mount_Hawley_PTown_Links_Course_Package (1).zip" "naip.tif" --full
```

The importer retains holes 1–9 exactly and adds 10–18 with assigned ways for turf, paths, tees, greens, bunkers and water. Hole 16 uses a second fairway polygon. Dogleg lengths on 6, 8, 10, 12, 15 and 18 follow intermediate route points. The 72 tee positions fit the mapped decks and scorecard lengths. They are fitted positions, as are the cups. Check seasonal markers and the dogleg lines on site. Surrounding-hole hazards only affect a hole if explicitly assigned.

The 2022 USGS Mid-North Illinois DEM uses two-foot cells in Illinois West (EPSG 6457), with NAVD88 heights in US survey feet. The course axes and elevation differences are in yards. A local height reference of 714 US survey feet on the back nine accommodates the ravine in the signed 16-bit grid. The retained front uses 780. Both the playing and surrounding grids subtract the same reference per hole. This preserves grades. Fine breaks are smoothed estimates. Unclassified fringe uses the underlying mapped fairway or rough. Off-green putting uses the existing power tap, lie range and slope. Estimated roll factors are 0.81 on fairway, 0.74 on tee, 0.32 in rough and 0.10 in sand. The starting lie further scales resistance. These are game tuning values.

Tree spacing, height and species, paths hidden by foliage, the edges of the roads, lateral bounds and drop points are approximate. Trunks and pavement remain visual. Confirm changes since 2019, particularly the trees around 10 and 18 and pond margins on 11, 16 and 17. The two screenshot studies recreate the same distances and lies on real polygons. The screenshots do not identify exact ball coordinates. The flagstick uses a seven-foot reference and the player camera compresses distance. A close putting view can crop the top of the pole.

Geometry © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve the derived database, notices and a machine-readable source offer or reproducible changes for public distribution. [USDA NAIP via USGS](https://www.usgs.gov/national-map-supporting-themes) is public domain. See the [USGS elevation metadata](https://www.fisheries.noaa.gov/inport/item/79888) for the Mid-North Illinois data and limitations. Review source separation, scorecard permission, ODbL distribution and attribution placement before publishing.

## Original course illustrations

These are short visual references for the selector. Six courses are disabled. No club logo, commercial aerial or scorecard image is embedded.

| Course | Card research and visual reference |
|---|---|
| Mt. Hawley | The supplied par-71 card and the approach across the pond on 9. |
| Donovan | [Archived par-71 card](https://offcourse.co/courses/scorecard/leo-donovan-golf-course/) and [the site's history](https://donovansculpturegarden.org/about/) informed the farmhouse illustration. This is a former course. Historical yardage and par descriptions vary. No active layout is assumed. |
| Madison | [Scorecard](https://18birdies.com/golf-courses/club/83e7f030-86ac-11e4-8c28-020000005b00/madison-golf-course) and [Peoria Park District](https://peoriaparks.org/places/facilities/madison-golf-course/) informed the wide, level parkland. |
| Peoria CC | [CDGA card](https://www.cdga.org/clubs.asp?cid=89&cmd=&cn=Country+Club+Of+Peoria) and [club setting](https://ccofpeoria.org/Amenities) informed the Illinois River bluff. |
| Coyote Creek | [CDGA card](https://www.cdga.org/clubs.asp?cid=90&cmd=&cn=Coyote+Creek+Golf+Club) and [course description](https://golfcoyotecreek.com/about/) informed the stone arch over water. |
| Kellogg | [CDGA card](https://www.cdga.org/clubs.asp?cid=154&cn=Kellogg+Golf+Course) and [Peoria Park District](https://peoriaparks.org/places/facilities/kellogg-golf-course/) informed the bentgrass and sand. |
| WeaverRidge | [Scorecard](https://zommagolf.com/courses/il/weaverridge-golf-club), [course](https://www.weaverridge.com/golf/course) and [terrain](https://www.top100golfcourses.com/golf-course/weaverridge) informed the wooded ravine. |

## Local verification

The v5 identity is `02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361`, computed over the canonical serialized object before adding a hash. The SQL opening block contains the output of `opening(tee,0,mount,holeIndex)` in hole and tee order. The tests compare every template against the shared engine. Keep both review migrations in order. Neither was applied to a hosted environment.

```sh
node --test --test-reporter=spec dev/hill-country/*.test.mjs
node node_modules/vitest/vitest.mjs run server/delayed/linksNine.test.ts src/components/delayed/AsyncInvite.test.tsx src/components/DealerGameSetup.stakeDefaults.test.tsx src/lib/delayed/runback.test.ts src/components/delayed/CompletedMatchRecord.test.tsx src/components/delayed/ResultReview.test.tsx
node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit
node node_modules/vite/bin/vite.js build --logLevel error
node dev/hill-country/mount-hawley/mobile-review.mjs <local-output-directory>
node dev/hill-country/mount-hawley/round-proof.mjs
```

The mobile script uses installed Edge with touch emulation and the running loopback review. It exercises the picker, putter controls, pinch reversal, double tap, portrait, landscape and a real tee putt. The scorecard test accelerates the clock on a synthetic practice round. The rollback proof needs the isolated test database and driver settings described in [the front-nine notes](FRONT_NINE.md). It simulates elapsed time, plays the eight selections in all three modes, checks settlement, draws, recovery, duplicate receipts, replay checkpoints, sealed disclosure and both older Live versions. The Async adapter tests drive individual meter actions. No live accounts or hosted migration were used.

Before any release, test the installed iPhone PWA, concurrent play and reconnection across two authenticated devices. Complete the platform financial and release qualification separately. This review leaves production unchanged.
