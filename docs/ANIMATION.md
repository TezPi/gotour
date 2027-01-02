# Visual direction & animation

The PC game should feel like a **premium toy diorama**: a chunky, softly lit 3D board
filling the play viewport, pieces with weight and bounce, money that *flies*. Four
coordinated environment layers frame the ten island maps: a multi-tier sliced
**Harbor Island Diorama** with raised corner hills, lowered cliff balconies and
islets, all standing in a sea with shore foam and toy boats; a **Board
Environment** with recessed inner courtyard retaining walls, flagstone player
reserve pads and corner stepping-stone paths; **Scenic Border** vignettes tailored
to each map (gateway archways, summit pavilions/windmills/towers, multi-tier
waterfalls, biome trees, fences and glowing lanterns); and a 3D **Backdrop /
Skybox** with drifting parallax clouds, light beams, soaring birds and night stars.
Four compact player HUDs sit at the corners; only the current decision opens a
contextual action panel. Journal, proof, instructions and inspection tools stay
closed until requested. Every event the
server sends should have a satisfying, readable animation.

This document defines direction and planned animation budgets. Implemented and
verified behavior is recorded separately in [PLAYABLE_CHECKPOINT.md](PLAYABLE_CHECKPOINT.md).

## Art direction

- **Style:** stylized low-poly with soft gradients, baked ambient occlusion, rounded
  bevels. Think "collectible toy", not realism. Each country gets a distinct color
  and a signature landmark model.
- **Camera:** fixed isometric framing with an orthographic camera for the PC
  board, aimed from the Start corner: Start sits at the front and play leaves it
  to the left, clockwise on screen. Default view keeps all corners visible
  between the top tools and the bottom choice; any future action shot must
  return to that frame and preserve access to the current decision. Geometry
  lives in `client/scene/board-layout.ts` and its orientation is unit-tested.
- **Player view:** Video sets local board zoom from 80% to 200% in 10% steps,
  saved for this browser. In a match, wheel, +/- keys, touch pinch and laptop
  trackpad pinch zoom the view. Trackpad Ctrl+wheel events without a physical
  Control key press stay on the board; deliberate Ctrl+wheel and browser
  keyboard zoom shortcuts keep their native behavior. A left-button grab on the
  board's tiles, center or edges orbits gently
  after an 8px threshold: horizontal drag turns around it and vertical drag moves
  between a low and overhead view. Projection scale stays fixed while orbiting;
  wheel/pinch and explicit zoom controls alone change magnification. The high
  view can extend beyond the frame; Shift-drag reaches its edges within the
  rotation-aware pan bounds. A simple
  click still inspects or chooses a tile. Empty background and floating controls,
  including the Roll button and sale quotes, never start a grab.
  Reset board view in the game toolbar, Default view in Video (or 0 while unlocked)
  restores 100%, the initial orientation and centered pan. Lock board view is
  saved locally and blocks gestures, keyboard shortcuts and Video zoom controls;
  touch and trackpad pinches cannot magnify the page while locked. The two reset
  buttons remain usable. Lobby previews use only Video controls.
  The accessible flat-board fallback keeps camera controls unavailable.
  Gestures apply immediately. Reset buttons and the 0 shortcut ease zoom,
  orientation and pan back to the default view over 0.55 seconds. Reduced
  motion resets immediately, and a new gesture interrupts the reset.
  The Director never writes this preference or the user's board transform.
  Framing, sale quotes and the floating Roll anchor share the same local transform
  and projection. View changes never cancel an event animation, advance the
  event queue, change a shared rule or send a server intent.
- **Lighting:** one warm key light with soft shadows (or baked + `ContactShadows`),
  cool fill, environment map for subtle reflections on coins and landmarks.
  Shadows are tinted periwinkle, and every lit material shares one soft rim light
  (`scene/toy-shading.ts`).
- **Harbor:** `scene/Harbor.tsx` draws one shader plane; the shoreline is traced
  from the land meshes into a small texture, so foam follows any country map. Water
  and boats hold still with reduced motion or Low graphics.
- **Feedback:** money that arrives punches the purse to 1.15x once. A card that
  hits a rival marks its legal lots with pulsing red reticles; they hold still with
  reduced motion.
- **Post:** ACES/AgX tone mapping, *selective* bloom (coins, landmarks, UI glows only),
  light vignette, SMAA. Bloom and shadows are the first things to drop on low tiers.
- **Player identity:** 4 colors chosen to be color-blind distinguishable, used on
  pawns, roofs, ownership flags, rents and corner HUDs. Color is the only player
  marker: no per-player symbols or icons.
- **UI:** compact ivory corner HUDs with bold tabular numerals and a discreet
  action area near the bottom center. Avoid permanent sidebars, oversized card
  grids and glass overlays that cover the board. Details open as dismissible
  popovers or dialogs. Money changes remain readable without growing the HUD.

## The Director (event → animation pipeline)

```mermaid
flowchart LR
  WS[events from server] --> Q[Director queue]
  Q -->|next event| H[handler for event.type]
  H -->|GSAP timeline / Motion| SCENE[R3F scene + HUD]
  H -->|await finished| V["viewState = applyEvent(viewState, event)"]
  V --> Q
  SS[(serverState)] -.-> UI[decision buttons use serverState + deadline]
  V -.-> HUD[HUD shows viewState]
```

- `serverState` is always the truth; `viewState` lags behind it until animations finish.
  Both are advanced with the engine's shared reducer `applyEvent`: `serverState` as
  soon as an event arrives, `viewState` when its animation finishes.
- Scene handlers are `async (event, ctx) => void` and resolve within their shared
  `shared/board/timing.ts` budgets. The server includes those motion budgets in
  decision deadlines, including the chance card's reading hold, so a decision
  clock never runs during an animation. Continue and Escape can end the card early.
- **Bot pacing:** a bot acts only after the events that opened its decision have
  played at 1×, plus a short pause (`BOT_TIMING`: 0.7 s before a roll, 1.4 s
  before a choice). The engine's `botDecisionAt` derives that moment from the
  decision deadline, so the Durable Object never computes it, and a bot's turn
  reads like a player's instead of a burst of events.
- **Playback:** game-event animations play at their normal rate. The Director's
  per-event `playbackRate` applies only to automatic catch-up, through each GSAP
  timeline and the card reading hold. DOM panel transitions use fixed durations.
  A slow frame counts for its real length, up to 500 ms (`lagSmoothing`), so a
  device below two frames a second does not fall minutes behind the server.
- **Catch-up:** one server action arrives as one batch and always plays at the
  normal rate, however many events it holds. Only a view two or more batches
  behind the server plays at 2.5×; beyond 40 queued events, or when the tab was
  hidden, it snaps straight to `serverState`.
- **Tab hidden:** `document.visibilitychange` → snap on return, don't queue minutes of animation.
- **Confirmed pause:** the Director cancels unfinished choreography and snaps to
  the authoritative state immediately. Decorative town motion and the decision
  bars stop; settings remain interactive. On resume, clocks use the engine's
  shifted deadlines. The multiplayer vote itself leaves normal playback running.
- **Decision UI** appears only when the Director has drained the events that led to
  the decision - so the purchase panel never appears before the pawn lands.
  Identify the actual `pending.seat`, including off-turn forced payments, and
  keep tile name, owner, price and rent beside the available actions.
- **Forced sales** keep the board interactive. Eligible owned properties receive
  white faces, outlines and keyboard-accessible proceeds buttons projected onto
  their lots. Other lot faces and edges are dimmed during the choice. These
  temporary materials restore the ordinary board as soon as the sale ends.
  Clicking a lot or its quote selects it; the compact lower-center panel shows
  the debt, the chosen property's proceeds and the balance after settlement.
  No property is selected automatically, and a separate confirmation sends the
  sale intent. A new decision or reconnect snapshot clears the selection.

## Signature moments

| Event | Animation | Budget |
| --- | --- | --- |
| `GameCreated` | The opening wheel places names in their HUD corners, spins onto the server-selected starter for 3.6 seconds, then holds the result and clockwise order for 3.4 seconds. Name badges show their colours while spinning and receive order numbers at the reveal. Reconnect snapshots snap without replaying it. Start playing or Escape skips; reduced motion shows the result without spinning. | 7.0 s |
| `DiceRolled` | Dice thrown from the player's side, tumble, bounce, settle on the server's values; camera micro-shake on impact; values pop above dice. Doubles: gold flash + "DOUBLE!" stamp. | 1.2 s |
| `PlayerMoved` | Walk continuously along the road, turning into each corner. | 0.3 s per tile, up to 3.6 s |
| `SalaryPaid` | Start tile flares; coins arc into the player's corner HUD; counter rolls up. | 0.8 s |
| `PropertyBought` | Ownership flag/tile border sweeps in the player's color; land plot "unfolds". | 0.7 s |
| `PropertyUpgraded` | Building rises out of the tile with overshoot (elastic ease), dust puff particles, a thunk + sparkle sound. | 0.9 s |
| Landmark | Slow-mo: camera pushes in, landmark rises, beam of light, confetti in owner color, choir hit. The most expensive moment - earn it. | 2.0 s |
| `RentPaid` | Coins burst from the payer's pawn, stream along a bezier to the owner's corner HUD. Coin count scales (log) with amount. Big rents: screen-edge red flash, heavier coin sound, both counters tick. | 1.0–1.6 s |
| `BoughtOut` | Owner's flag tears away, buyer's color sweeps into the tile; "SOLD!" stamp; the old owner's corner HUD reacts. | 1.2 s |
| `ChampionshipHosted` | Stadium lights sweep the board, spotlight locks on the host city, multiplier badge (×2, ×3…) slams onto it and stays floating. | 1.5 s |
| `CardDrawn` | Card flies out of the Chance deck, flips in 3D in front of the camera, holds for reading, then flies to its effect. | 1.4 s |
| `SentToIsland` | Follow the shorter route along the road to the island. | 0.7 s |
| `MonopolyThreat` | Missing tiles pulse with a warning glow + a tense sting. | 1.0 s |
| `PlayerBankrupt` | Player's buildings crumble into particles, tiles fade to neutral, corner HUD marks bankruptcy while preserving player identity. | 1.8 s |
| `GameOver` | Winner's pawn and board remain visible; a compact standings overlay opens after the celebration. Expanded statistics are a separate optional view. | 4–6 s |

Rule of thumb: an ordinary turn (roll → move 7 tiles → pay rent) should read in
**≈ 4–5 s** at 1× (1.2 s dice + 7 × 0.3 s steps + 1.0–1.6 s rent ≈ 4.2–4.8 s).
Anything longer gets boring by round 10.

## Current construction feedback

The procedural prototype uses an owner-coloured ring and eight pooled geometric
sparks for purchase, upgrade and buyout events (1.1 seconds at 1×, after the
0.65 s cash flight). New houses, hotels and landmarks rise out of their plot one
after another with an overshoot; during that rise the instanced town draws the
next state for that one tile, and every other tile stays on `viewState`. The Director
owns the GSAP timeline; state recovery, reset and reduced motion cancel it and
hide its effects. A generation guard prevents a cancelled older handler from
hiding a newly started construction effect. Building bases, cornices and entrances are
instanced; hotels and terraced landmarks stay visually distinct. These are the
implemented construction accents, not the full sound/particle specification in
the signature-moment table above.

## Current town in the center

`client/scene/town-layout.ts` holds the town's geometry and
`client/scene/Downtown.tsx` draws it. Each city and resort has one plot in the
street facing its side, in play order. The plot mirrors `viewState`: an empty
outline while unsold, then the lot's level under the owner's color (a beach villa
for a resort). Plots, facades, roofs, windows and trees are instanced.

- **Construction:** the property handler that raises a lot's buildings also
  replays the town plot when its owner or level changes, with the same growth
  progress and overshoot, slightly delayed. A crane stands on the camera side of
  the plot and swings its jib during the rise. A buyout re-raises the plot in
  the buyer's color. Skip, reset and reduced motion snap it like the lot.
- **Ambient life:** seven cars circle the roundabout and visit every avenue's
  turning circle, the big wheel turns once every 40 s, the carousel spins with
  bobbing horses, a boat sails the pond, the helicopter hops off its pad every
  18 s and the four fountains pulse. Motion reads only the frame clock and
  never game state. Low graphics, reduced motion and the lobby previews keep it still.
- **Festival parties:** every festival city and the championship host throw a
  party during ambient life: confetti swirls down (one `InstancedMesh`) and a
  soft dance-floor ring slowly cycles colour. Fireworks were removed because
  players found them too glaring. Like the rest of ambient life it reads only the frame clock and
  disappears in Low graphics, reduced motion, paused matches and lobby previews.
- **House numbers:** each bought city or beach has a small plate on a post in
  the owner's colour, showing its space number, at the camera-side corner of
  the building plot. All plates share one camera-facing instanced quad and a
  number atlas, so they cost two draw calls in all.
- **Readability:** the plaza keeps the dice clear. An object may be no taller
  than its distance to the lawn edge behind it (`visibilityCap`), and the
  tallest building (0.68) stays under a die's top face. `town-layout.test.ts`
  projects every envelope through the camera against pawn spots, lot prints,
  the board road and the dice, and checks plots, trees and roads never overlap.
- **Cost:** about 56 more draw calls per frame including the shadow pass
  (295 against 239, measured with a WebGL hook in software rendering). Ambient
  life keeps the match canvas rendering between game animations
  instead of idling; Low graphics, reduced motion and lobby previews stay fully on demand.

## Current dice feedback

The dice take the roller's color, shake briefly on the roller's side of the
board, then fly high across the town, tumbling, and bounce to the server's values
on the central plaza. A small scoreboard then pops up with their total (gold for a
double) and holds long enough to read before the pawn sets off. The shake, throw
and reveal fit the shared 1.7 s dice budget. Pawns walk one tile per 0.3 s. The Director advances a single walking
cycle across the route, with alternating foot contact, opposite arm swing
and a turn on each passing corner. The stand recedes during the walk.
Passing Start still settles the salary on that tile. Routes longer than
twelve tiles fit the same 3.6 s budget as the longest dice walk. A World Tour
destination chosen at the airport is flown instead: the traveller shrinks into a
jet, which climbs, banks across the board and drops them at the chosen space
(salary on landing when the route passes Start). The flight lasts
the walk's budget, but at least 1.6 s, so a very short flight can trail the server by
about a second and the Director catches up. A pawn that walks onto the airport is
greeted by a second jet that swoops low and rocks its wings; that flyover runs
alongside play and never holds the event queue. Reduced motion and
state recovery snap straight to the result.

## Modelled cities

Thailand, Singapore, India, Australia, the Emirates, Greece, Brazil, Norway,
Mexico and Turkey stand in a modelled city instead of the sea. Each has one GLB
in `public/assets/cities`, fetched only when a room uses that map; the lobby
keeps the previous map on screen until the file is ready. Its root nodes are:

| Node | Content |
| --- | --- |
| `city` | Streets, blocks, parks and people around the board, with the brick body and stairs it stands on |
| `yard0` - `yard7` | People and shrubs on the pavement, shown until that seat keeps cash there |
| `ride0` - `ride11` | Ring-road vehicles, parked where the design has them |
| `town` | The park inside the board: its great sight, four smaller ones, roads, people and trees |
| `mini0` - `mini9` | The park's small cars; one makes room when a pawn stands beside it |
| `wheel`, `chest`, `safe`, `spa0`, `spa1`, `spa3` | Pieces on the Chance, Fortune, tax and beach lots; a beach has one view per board side |
| `start`, `island`, `arena`, `airport` | The four corners |
| `home0`, `home1`, `hotel0` | The country's buildings with `solid`, `glass` and owner-tinted `trim` layers |

**The design files are the reference.** At 1920x1080 the overview matches a
scene of the "10 city maps" section pixel for pixel in scale and position:
`frameBoard` fits the board's own silhouette, and `city-textures.ts` prints the
lots and corners from the measurements of the "Board / 32" component. `citySky`
and the day key light copy the sky and sun in `kit.py`. Compare both pictures at
that size after changing any of these. Play adds what a still cannot show: empty
lots until someone builds, houses in the owner's colour, pawns, cash and dice.

Tall blocks shade the street around them. `game.py` measures how much open sky
each spot sees at three heights and stores it as one 256 px picture in the GLB;
`cityPlastic` in `toy-shading.ts` dims the sky light by it. The picture costs one
texture read and needs no extra pass.

Small depth and the sun's shade are measured on screen. Before each frame
`ContactShade` draws the normals and depth of everything opaque, then Three's
`GTAOPass` finds how much open air each pixel sees. The same pass reads the shadow
map with a sun as wide as the one in the art render (11 degrees), so a shadow is
dark and sharp where a thing touches the ground and softens with height. A 5 x 5
average removes the noise of both and eases every normal across an edge, as the
bevel of the art render does. `toy-shading.ts` and `soft-shadow.ts` hand the result
to all standard and shadow materials: open air only dims sky light, the sun's shade
only the sun. Meshes that are transparent or draw with their own shader are left
out, or they would measure as walls. Low graphics skips the pass; so does the
first-person view, where one even blur of 24 samples stands in for the sun.

**What stands still is drawn once.** A city is over half a million triangles and
only its traffic and the pieces of the game move, so `ContactShade` keeps everything
that `userData={STANDS_STILL}` marks (the city, the lots and their prints) as three
pictures: normals and depth, the shadow map, and the finished colours with their
depth (`still-picture.ts`: same shaders, 4x antialiasing and tone mapping as the
canvas). `moves.ts` compares every copy of every other model with the last frame. A
frame then takes these steps:

1. Copy the kept shadow map and shapes, and draw the shapes of all else over them.
2. In the rectangles around what moved, and the shadow it throws, measure the open
   air again and redraw the picture, so a car still darkens the street below it.
3. Put the picture and its depth on the canvas and draw all else into it.

A new view, light, print, tint or atmosphere starts all three pictures afresh, at
about the cost of a frame without them. So never mark a mesh that changes every
frame, and give the marked ones no other input than `mark` in `contact-shade.tsx`
compares. A model that bends in its own shader would escape `moves.ts`: move or swap
it instead. Low graphics and the first-person view draw every mesh the plain way.

`pace.ts` watches the frame rate while ambient life plays: below 45 frames a second
the measurement drops to half size, and if that is not enough ambient life takes
every other frame. It never steps back up, so nothing flickers.

Mesh materials are only names (`solid`, `matte`, `glass`, `glow`, `water`,
`metal`, `trim`): `CityModel.tsx` supplies the real ones, so windows and lamps
light up with the atmosphere. Repeated models are stored once and placed by
reference. The scene batches them per material and skips the ones outside the
view.

Traffic drives straight along its own road, one axis at a time, and stops where
the design parked it, so cars never meet at a crossing. Reduced motion and low
graphics leave it parked. Dice are smaller here, land on the front avenue and
leave with the turn.

Palettes and place names start in `tools/art/cities/themes.json`;
`src/shared/board/city-maps.ts` is the copy the game rules use. `game.py` builds
a city from the same authoring files as the design renders, with fewer segments
and light contact shade painted into the vertices. The renders draw both sides of
every face, so it also turns inside-out faces round. It needs `bpy`, numpy and
meshoptimizer:

```bash
python tools/art/cities/game.py th public/assets/cities/th.glb
```

`scene.py` renders the design pictures with Cycles from the same models.

## Blender miniatures

The first nine entries in the picker use the painted meshes in
`public/assets/miniatures/cast.glb`. They occupy slots 50-58 so saved looks
keep their original IDs. The first eight double as defaults by seat.
Each mesh name pairs the model ID with a part, such as `calico_armL`.
Node origins are the pivots. Each player gets independent transforms for the
head, eyelids, arms, legs and optional tail while sharing geometry. Arms rest
in different poses, so a cheer raises each one to the same final angle.
GSAP drives the steps, turns and cheers in the Director's timeline.
The championship cup flies to the host city alongside play. A reset cancels
the flight and restores the resting pose.

`scenery.glb` contains a gabled house, hotel, beach villa, palm, parasol with
a deck chair and jet. The town and lots instance the same facades and tint
the trim by owner. Wave crests use one instanced surface with a different
phase per beach. Reduced motion holds the surf, palms and idle poses still.

The 20 designs in `houses.glb` each have a body, owner-coloured trim and
glass. Lots and downtown use the same style by city order and country map.
The three material batches reuse instances across a build, sale or reconnect.
To rebuild just the houses, append `-- --houses-only` to the Blender command
and `--houses-only` to the contact sheet command. This writes an editable
`.local/miniatures/Houses-NNN.blend` and a `houses-sheet.png` preview.

To rebuild from the repository root, use Blender 5.2 and Playwright Chromium.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/art/miniatures/build.py
node tools/art/miniatures/render.mjs
```

Blender validates and exports the scenery and houses as Meshopt-compressed GLBs
with vertex colours and saves a numbered editable copy in
`.local/miniatures/GoTour-NNN.blend`. The second command writes contact sheets
of all three GLBs to `.local/miniatures`. Pass `--chrome` to use an installed
Chrome browser.

### The cast

`tools/art/cast-photo/cast.py` sculpts the nine characters as vinyl toys from
rounded solids that melt into each other. One source feeds the board, the
player cards and the promotional photographs, so change a character there.

`game.py` writes `cast.glb` in about a minute. It builds each moving part as its
own closed solid, so joints stay shut when limbs swing, then keeps the fewest
triangles that stay within half a millimetre of the sculpt (10-27 thousand per
character) and paints in contact shade and the shine of metal. It needs numpy,
scikit-image and meshoptimizer, but not Blender:

```bash
python tools/art/cast-photo/game.py
```

`photo.py` renders one toy in a Cycles studio, by default a promotional picture.
`--portrait` renders the transparent WebP for the player cards, and `--crop`
one part at full size to inspect it. It needs bpy and a copy of the
tezpi-3d-motion skill, which is not part of this repository:

```bash
export TEZPI_3D=/path/to/tezpi-3d-motion
python tools/art/cast-photo/photo.py calico public/assets/miniatures/calico.webp --portrait --size 256x256 --spp 64
```

## Current illustrated moments

Purchase, development and buyout dialogs use original isometric previews and
selectable stages, without explanatory sentences: the title, city, price, rent
and remaining cash say it. Every level up to the hotel is a card; a level this
player cannot take yet (the staged hotel, or one they cannot afford) stays
visible, greyed out with a padlock, and its reason opens in a small ivory popup
on hover or keyboard focus. Unavailable actions use the same popup for cash,
connection, selection and setup requirements; they stay inert when activated. The dialogs
preserve the authoritative decision deadline and submit only the confirmed legal
action. Native dialogs protect keyboard focus; Escape minimizes a choice without
spending money. The minimize button uses a horizontal line; the bottom tab
keeps the decision title and live countdown and restores the selected option.

Inspecting a space opens a large title-deed dialog over the board. It shows the
owner, the rent due there now, and the buyout price or purchase price. A table
gives the cost and rent of every building level, with the current one marked. A
city's festival or full-country bonus adds its own column. Resorts list their
rent by how many resorts the owner holds. Every figure comes from the shared
engine (`propertyRentAt`, `rentBoost`, `buyoutPrice`), never from UI arithmetic.
Every space opens at the same size. The card describes only the clicked space;
close it and select another space on the board to inspect that space.
Escape, the close button or a backdrop click closes it.

The Director now has a separate DOM presenter alongside its scene animator.
A drawn card shows only its title, its flat drawing and one short line; How to
play holds the detailed rules. Card effects land on the board: Earthquake
(`PropertyDowngraded`, 2 s) shakes the hit city, sinks it into dust under a red
ring and raises what still stands; Power Cut flashes a dark ring and leaves the
lot darkened while the power is off; Land Swap rings each city in its new
owner's colour. The game log names the city and its owner.
`CardDrawn` waits for a bounded illustrated reading moment (eight seconds at
normal speed, at least six during automatic catch-up) before the subsequent
effects play. Continue and Escape resolve that moment; state recovery, snapshot
replacement and reconnect cancel it. This reading hold uses the existing
decision clock; the engine reserves its full budget before the next decision or
bot action. A `MoneyTransferred` event with reason `Tax` opens a matching
six-second payment popup for every observer, naming the payer and exact amount.
Its hold runs alongside the money animation and ends before the next event.
A `PurchaseUnaffordable` event opens a four-second illustrated notice for every
observer: a generated scene in the players' colours inside a cloud over the board,
with the price written on its sign, and a parchment banner naming the player
("you" on their own screen), the city, its price and their cash. See
[CARD_ART.md](CARD_ART.md).
Reduced motion keeps a
static card and its instructions. Card art and prompts are documented in
[CARD_ART.md](CARD_ART.md).

Four capped banknote reserves and coin piles sit just outside the track. Repeated
note faces, straps and coin details are instanced. Salary, rent, transfers,
purchases, building, buyouts and sales animate a pooled bundle along the actual
payer/recipient path, using the existing 200 ms money or 450 ms property budget.
Cancelled timelines cannot hide a later effect. Static reserves follow view
state; the DOM HUD remains the exact cash display. Salaries, taxes, fees and card
payments fly to and from a small bank printed on Start's right-hand side, clear
of the pawns' inner quarter, so system money has a visible home. Purchase,
building and sale money flies between the player and that lot instead.

## Dice: deterministic result, physical feel

The server decides the dice. The client must *show* those exact values.

- **Phase 3 (ship first): keyframed throw.** GSAP timeline: arc + random spin that
  ends in the quaternion showing the target face, with 2–3 bounces via a custom
  bounce ease. Fast to build, fully controllable, looks good with contact shadows.
- **Phase 5 (upgrade): physics with face remapping.** On `DiceRolled`, run a
  headless Rapier simulation of a random throw to rest (a few ms), **recording each
  die's transform at every step**, and read which face ended up on top. Then rotate
  the die's *visual mesh* relative to its rigid body so that face shows the server
  value, and play the recorded frames back. Play back the recording rather than
  re-simulating, so the visible throw is guaranteed to match the one that was
  measured. Real physics, guaranteed result. Rapier is lazy-loaded only when the
  scene is.

## Motion language

| Purpose | System | Ease | Duration |
| --- | --- | --- | --- |
| Things appearing (buildings, cards) | GSAP | `back.out(1.7)` / `elastic.out(1, 0.5)` | 0.4–0.7 s |
| Things leaving | GSAP | `power2.in` | 0.2–0.3 s |
| Camera moves | GSAP | `power3.inOut` (or `expo.inOut` for big pushes) | 0.6–1.2 s |
| Pawn walk | GSAP | Continuous stride, alternating feet and smooth turns | 0.3 s per tile |
| HUD money counters | Motion (`animate()`) | `easeOut`, duration scales with log(amount) | 0.4–1.0 s |
| UI panels | Motion | spring, `stiffness 400, damping 30` | - |

Game-event budgets are at 1× and divide by the Director's per-event `playbackRate`
only during automatic catch-up. UI transitions keep their normal durations.

Consistency matters more than any single animation: reuse these presets from
`client/director/easings.ts`, don't invent per-component curves.

## Sound (half of the "feel")

- Every animation has a sound; every sound has a small random pitch variation (±5%).
- Layers: UI clicks, dice (roll + impacts), footsteps/ticks (rising pitch per tile),
  coins (small/medium/huge variants), building thunks, stingers (double, monopoly
  threat, landmark, bankrupt, victory), and a looping music bed that ducks under stingers.
- Mix bus: master / music / SFX sliders, persisted in `localStorage`.
- A future mobile adaptation must unlock the AudioContext on its first touch;
  this is not a PC prototype gate.

## Performance rules for the scene

- Tiles, houses, coins, and particles are **instanced**. Target < 150 draw calls.
- Never allocate in `useFrame`; keep temp `Vector3`/`Quaternion` objects module-level.
- `frameloop="demand"`; call `invalidate()` from GSAP's `onUpdate`. The town's
  ambient life adds an `invalidate()` loop on `requestAnimationFrame` to the match
  board (a timer of its own rate drifts against the display and stutters);
  Low graphics, reduced motion and lobby previews skip it and render only on demand.
- The prototype's optional **Low graphics** setting uses DPR 1 and disables live
  shadows and pauses decorative town and selection motion. Game-event animations
  remain enabled. High keeps DPR ≤ 1.5 and a 2048² shadow map. Before joining,
  a compact monitor button switches High/Low. During a match, Pause > Video
  presents High and Low as two side-by-side choices for the same saved preference. See
  [PERFORMANCE.md](PERFORMANCE.md) for the software-rendering comparison and limits.
- Particles: one pooled `InstancedMesh` per particle type, recycled.
- Text in 3D (multiplier badges, floating numbers): drei `<Text>` with a pre-generated
  SDF font, or HTML overlays via drei `<Html>` sparingly (they're DOM nodes).
- Planned quality tiers (auto via `PerformanceMonitor`, override in settings):

| Tier | DPR | Shadows | Bloom | Particles | MSAA/SMAA |
| --- | --- | --- | --- | --- | --- |
| Low | 1 | baked only | off | 30% | off |
| Medium | ≤ 1.5 | contact shadows | selective, half-res | 60% | SMAA |
| High | ≤ 2 | soft shadow map | selective, full-res | 100% | SMAA |

## Accessibility

- `prefers-reduced-motion`: no camera shake, no slow-mo, camera cuts instead of
  sweeps, particles at 30%, but keep money flow animations (they carry information).
- Every color-coded thing also has an icon or pattern.
- All decisions reachable by keyboard; essential HUD text ≥ 14 px at 1280×720; numbers have
  sufficient contrast over the 3D scene (panel backgrounds, not raw text on the board).
- Validate the whole board, corner HUDs, contextual choices and dismissible tools
  at 1280×720, 1440×900 and 1920×1080. Preserve reduced motion and keyboard focus.
  Mobile remains best effort; physical phone FPS is not an acceptance criterion.

## References to study (for feel, not assets)

Business Tour and Modoo Marble / "Let's Get Rich" for pacing and win-condition drama;
Monopoly GO! for money/dice juice; Mario Party for board-camera choreography;
the "Juice it or lose it" talk (Jonasson & Purho) for feedback layering.
