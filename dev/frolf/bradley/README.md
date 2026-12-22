# Bradley Park · private course review

This worktree is a local review only. The production Arcade, Live and Async entry points remain closed. No hosted migration or settlement proof has been run for Frolf. Keep the private practice server off public networks. To launch from this branch, set FROLF_PORT to an unused port and run `node dev/frolf/serve.mjs`. Open the printed link. Use the disc at top left or Flights → Courses. A new round replaces the active practice card. The invitation and device cookie last until the review server stops.

## Layout evidence

[Main](https://udisc.com/courses/bradley-park-XESG) has 18 distances summing to 5,184 feet, par 55, consistent with the [November 2026 result](https://www.pdga.com/tour/event/108056). The header rounds differently. This is a reference card only. The [club schematic](https://udisc.com/courses/bradley-park-XESG/photos) has two placements per hole. It does not establish which 18 were in use in November. Do not assign baskets by nearest length.

The playable **Ledgestone 2025** selection uses the [published hole diagrams](https://s4.ledgestoneopen.com/img/2025-07/ec10bd04-Bradley-Park-Layout.pdf), including the 555 ft par 4 seventh. The 5,402 ft total matches the [2026 Flex](https://www.pdga.com/tour/event/98829). This does not establish identical pin positions in a different event. Keep the July 2026 Open's 5,387 ft card separate.

## Survey and limitations

The 2025 tee symbol centers were registered to the [2024 Peoria County reference](https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos2024/MapServer) using road alignment. Distances come from the printed card. Individual diagrams are rotated and scaled using the pad, basket and printed feet. Tree markers overlap across sheets. There are 1,054 in the retained extents, not necessarily distinct trees. Species, radius, height, crowns, grass and shade are illustrative. Pad and basket locations are map estimates. Terrain uses the [USGS 3DEP elevation service](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) interpolated at one-yard spacing. The survey predates current ground conditions.

Road and walking paths use © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Adapted data in ledgestone-2025.json is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The road widths, bank extents, line endings, tee slopes and relief are approximations. Hole 2 uses the mapped road bend. A final OB lie adds one and moves back toward the prior lie. A throw that crosses and returns can finish in bounds. Review each hole's line and relief in person before public play. The outer practice envelope stops extreme shots.

## Reproduction

Place the 2025 guide as layout.pdf under test-results/bradley. Use the 3DEP ImageServer exportImage with bbox -89.628,40.703,-89.617,40.714, bboxSR and imageSR 4326, size 1100,1100, tiff F32 bilinear as dem.tif. Use OSM map.json for -89.6257,40.705,-89.6200,40.7097 as park.json. Run measure.mjs with Node, then terrain.py with NumPy and Pillow. The resulting holes.json is the review candidate. The checked-in package freezes this revision. Check the normalized digest in the server before admitting a new version. Never replace historical versions in place.

Run `node --test dev/frolf/*.test.mjs`. The round test plays all 18 starting on 10 and verifies per-shot simulation, receipts, resuming, totals and finishing. The local server is unranked. The production gates include authenticated attempt timing, immutable run results, sealed replay disclosure, notification delivery, canonical financial rollback and concurrency proofs, existing-match continuity and physical phone smoke.
