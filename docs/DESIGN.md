# Basic Incremental — Design

This file holds only what the game's code cannot tell anyone: the user's standing direction, the user's decisions that are not built yet (or built differently), the questions only the user can answer, and the choices a chat made that the user never confirmed. The game as built is described in `docs/PROJECT_OVERVIEW.md`.

## How this document works

- **Section 1, Direction**: the user's standing decisions that code cannot show (a target, a reference, a style, a "never do X"). Every line carries the user's words and the date: (user, YYYY-MM-DD: "...").
- **Section 2, Decided, not built yet**: the user's decisions the game does not have yet, tagged `[To build]`, or has differently, tagged `[Differs]`. Every line carries the user's words and the date, what is wanted, and "Today:" what the game does.
- **Section 3, Open questions**: questions only the user can answer, with what the game does meanwhile. A disagreement between the user's words and the game, or between two statements of the user, is asked here with both sides stated.
- **Section 4, Choices a chat made that the user never confirmed**: one line each. `[Default · in game]` is a chat's choice that is in the game and names its overview section; `[Default]` is a chat's default that is not in the game; `[Proposed]` is a chat's proposal that is not in the game.
- A rule that gets built is removed here and described in the overview in the same PR.
- A chat's choice becomes the user's decision only on the user's explicit yes. It is then removed from section 4, or moved to section 2 with the user's words if it is not built.
- Exact tuning numbers live in `src/data/content` and are Claude's to tune with the sim, so they are not listed here.
- Each rule has one current text. There are no sections that patch older rules; git history keeps the past.

Older files and code comments still point at "DESIGN §N" of the previous layout. Those numbered sections are gone: what they described is in `docs/PROJECT_OVERVIEW.md` under the system's name.

## 1. Direction

### Pacing and numbers

- **Pacing targets win over a steady boss ladder** (user, 2026-11-11: "keep the targets"). Between dungeons each boss is set from the pacing targets, not from one steady growth rate.
- **Readable numbers** (user, 2026-11-12: "as a general direction ... we shouldn't be able to reach the scientific numbers they are hard for people to understand id set the end game to billions at max maybe into the trillions ... example 12B 3T 105B 18M 20k 2003"; "max numbers will be around the hundreds of billions not scientific numbers like now, so maybe start by doing 5-20 damage into 100s into 1k etc etc till like 100s of B"). Every number the player sees stays readable in a short format: first hits of 5 to 20 damage, growing to the hundreds of billions at the end of the content, maybe into the trillions, never scientific notation.
- **Pacing in days, with walls** (user, 2026-11-29, on the sim missing its hour targets: "maybe its better if we review the balance we aim to get?" and "lets look at afk arena balance at go from there"; click windows the same day: content length "Days, with walls", first session "Fast hook", walls "Power check"). AFK Arena is a reference for its pacing principles, never its numbers. The content is paced in real days of mostly idle play, the player logging in a few times a day: about one dungeon every 2 to 4 days, the content lasting about 3 to 4 weeks. The first session is a fast hook: the tutorial area in 3 to 5 minutes, Mossy Cellar in about 15 minutes, the first summon within minutes, and the first wall at about one hour. A wall is a power check: each stage shows a recommended team power; below it the team mostly loses, near it fights are close and long, above it the team wins. The player passes a wall by leveling from idle loot, pulling, or changing the team. Exact numbers and the sim's targets are Claude's, set with the sim. Built (overview, Dungeons, floors and stages, Recommended power; Sim and dev tools, the logins profile).

### Cards and Heirlooms

- **T6 and Heirlooms come in batches of one style** (user, 2026-11-14: "add t6 and heirlooms in batches of the same style"; "its got to be the same style all throughout t6 and heirlooms"). A batch is one style theme, not a group of weapon types: its T6 Mythic is the hero take, its T6 Void the villain take, and its Heirlooms share the same style, so all three read as one family. The same day the user set that each Heirloom is unique, its colours included, sharing the batch's shapes and motifs but not the T6 Mythic or Void palette, may still lean hero or villain, and looks clearly more intricate than the T6 of its batch; Heirloom backgrounds are set per batch.
- **No Mythic Heirloom and Void Heirloom pair** (user, 2026-11-14: "void heirlooms and mythic heirlooms arent a thing"). Only T6 has the Mythic and Void split; each batch has one Heirloom set.

### Fights and the endgame

- **Endgame loop: an arena and raid bosses** (user, 2026-11-15: "probably an ai arena with teasms and a ranking, and a pve boss mode with rankings based on damage dealt, like bosses that eventually kill every team other then the bestly put togheter ones, so the ones with abilities that have the best sinergy which is why we will probably need to remakle abilities"). Two modes: an arena against AI teams with a ranking, after 0.8.0 (user, 2026-11-22: "After 0.8.0"; designed 2026-11-27, section 2, Arena and raids), and the raid bosses (section 2), which only very specific card combinations can beat. The loop is finding the good and overpowered combinations against raid bosses and arena teams, from this game's own combat system; AFK Arena is a reference, adapted and not copied.
- **Rankings are local, against AI teams** (user, 2026-11-15: "which would have ai teams and leaderboards with rewards same as the arena"). Both endgame modes have AI teams on a leaderboard with rewards; there is no server.
- **Abilities are remade for team synergy** (user, 2026-11-15: "deal x% of base damage and debuff enemy, or buff all team with healing x/sec and atk speed x/sec etc"). An ability becomes an action with a number tied to the card's base stats plus an effect (a debuff, healing over time, an attack speed buff and every effect of that kind), not a flat bonus. The user's corrections the same day: no area attacks ("no point in adding it just for that") and no summons; attacks get animations (user, 2026-11-20: "yes"; section 2); skills may unlock or grow as the card grows, and they grow more complex and stronger with tier (user, 2026-11-28; the skill ladder in the overview, Fights); teams stay four cards, two in front and two at the back. Other jobs do not design abilities in a way that blocks this remake.

### Cosmetics

- **Borders replace the base frame** (user, 2026-11-12: "sets are good and borders are decent as long as they replace the initial border"). A worn border is drawn instead of the card's base frame, never over it.
- **Finishes and damage numbers stay as categories** (user, 2026-11-12: "the finishes are all shit so id remove them as well but id keep it as a category cause if done well they could be cool, same with the damage numbers"). The finish, tick and number slots stay, empty, until items done well exist.
- **Castle Stone withdrawn** (user, 2026-11-14: "these are nothing like the ui u showed me all blurry misplaced misalgined plain missing or badly cut"). The Castle Stone table was taken out of the game because the built table did not look like the mockup the user picked.

### Releases

- **0.8.0 and after** (user, 2026-11-22: "lets build all and then release and bump version to 8.0"). 0.8.0 shipped on 2026-11-22 with everything decided up to then. The dungeon rework was left out of it (user, 2026-11-22: "Out of 0.8.0") and comes after the camp. The usual size of about 10 points per release applies again.

### Goals and quests

- **Quests give lots of first summons** (user, 2026-11-15: goals "at the moment are useless they should be like the starting ways to get 'lots' of first summons like quests in afk arena, example finish area 1 or beat boss 1 on easy 10 times"). Quests, in the manner of AFK Arena's early quests, are the main way a new player gets many first summons.

## 2. Decided, not built yet

### Cards and Heirlooms

- [Differs] **Attack animations: the special attack** (user, 2026-11-21: "since now we have a base we need to do the rest no? up till heirloom"; on element slashes on Mythic and Heirloom only: "SURE"; on the element effect on the enemy card: "i feel like the effects on the enemy card are too much", then "Yes, off for now"). The special attack is in the duel (overview, Stage effects). Still wanted: a drawn element slash on Mythic and Heirloom for every fighting weapon type, and the element taking hold of the enemy card once a redrawn effect is approved with the art controller. Today: the drawn slashes play on the sword and the scythe only (the greatsword and the dagger wait for their cuts to be set to the sheets' angle; the others show a code-drawn element hit), and the effect on the enemy card is off.
- [To build] **Animations for buffs and debuffs** (user, 2026-11-21: "the problem wi ll be deciding which elemnbt to give to which weapon and work out the skills and what they do as well as doing the animations for bufsd debuffs etc"). The three attacks per card are built (overview, Fights). They come next, in 0.9.x (user, 2026-11-27: "Effect animations"). Each effect kind gets a badge over the card (user, 2026-11-27: style A, "a badge over the head", picked over outline flames, rising particles and flash and pulse): 14 badges, one per effect kind in the moveset, 32 × 32, approved (`design/options/effect-anims/approved/`, local); Heal's glitter is green (user: "it should be green like the other glitter"). They play on the card the effect is on, in the duel and the training ground. The enemy card shows a row of larger badges over its art (user, 2026-11-27: "maybe on our cards they should be smaller but inside ?"). A hero card shows them on its left wooden frame, outside the art window, so a badge never covers a weapon (user, 2026-11-27: "i want to make sure it doesnt go over any weapon sprite"; picked "On the frame edge"): a dark gold-edged strip starting under the name plate, in two tabs side by side, buffs on the frame and debuffs just outside it (user: "best if we split those like two tabs"; "both left next to each other"); each tab holds at most 6 slots (user: "shorter to 6 icons so it doesnt go all the way to the bottom"), and with 7 or more effects 5 badges and a "+N" slot (user: "a + when it doesnt have any more place to display them"). The card with the tabs is approved (user, 2026-11-27: "Keep it"; mock-up `design/options/effect-anims/card-pair.png`, local). The effect words stay as a small label (user, 2026-11-27, click window: "Small label stays"). Today: the effects show as small word chips with a motion of their own (overview, Stage effects, `effectChips.ts`: buffs rise in gold, debuffs drop in red, a Ward adds a blue rim and sheen; the card breathes a soft tint) and the 14 badges, the frame tabs and the "+N" slot are not built because the badge pictures are not in the repo; Cores show as text with no sprite.
- [To build] **Element effects match their card** (user, 2026-11-15: "we cant be having flowers and petals falling on a lava sword etc"). The element effects on cards ("the fire lighningh etc animations", user, 2026-11-15), meaning every element (the five of section 2), are redone so every effect matches the style of the card it is on, with a variant per card style: the tiers, the Dragon hero sky, the Dragon villain lava, the Leviathan sea and the unique cards. Of five options the user kept A (particles), B (rim light) and C (infusion), combined so the effect grows with tier: Gold C, Prismatic C and B, T6 and Heirloom C, B and A; D (back aura) and E (anchored loops) are wanted too ("need work but can be used for sure"). For the effect shapes, pixelfx is tried first and the shape-generated effect code stays in the repo (user, 2026-11-17: "for the shape we'll keep both and start with pixelfx then if i dont like them we go back to the other"). Today: the element effects on cards are switched off (user, 2026-11-21: "anmations are back on weapons tho iu didnt ask for it", "on the weapons everywhere"); the old effect, one per element drawn from the weapon's outline and the same on every card style, stays in the code.
- [To build] **Heirloom backdrop motion for the hero sky** (user, 2026-11-15: "keep the static backgrounds and vault the animations for now"). The villain's lava and the sea's fish and bubbles move (overview, Art code, Heirloom backdrops). Still wanted: motion for the Dragon hero sky backdrop, which has no motion picture. Today: it shows as a still.
- [To build] **Card backgrounds and banners** (user, 2026-11-12: "i want to add customized backgrounds for each uniques like the bo3 banners that moved if it makes sense, in order to add uniquity to heirlooms and also we can make custom banners to put on everything not mythic to add to the cosmetics"). Each Heirloom gets its own background behind the weapon, which may move, and every card that is not Mythic can wear a custom banner as a cosmetic. The slot, how it is owned and worn, and how the motion plays are not designed yet. Today: Heirlooms show their batch's still backdrop; no banner cosmetic exists.

- [Differs] **No Mythic or Void Heirlooms** (user, 2026-11-14: "void heirlooms and mythic heirlooms arent a thing"; user, 2026-11-18: "again they arent a thing void and mythic ar for t6"). Mythic and Void belong to T6 only; an Heirloom is not Mythic or Void and is never labelled so. Today: every Heirloom carries a mythic or void side in its data, used for its grade, colour and art, and its detail line and Heirloom Gate pull say "Mythic" or "Void".

### Fights

_Built (overview, Jobs, roles and elements): the five elements water, fire, earth, light and dark, on T6 and Heirloom cards only (user, 2026-11-21: "i think its best to do the usual water, fire, earth light and dark")._

- [To build] **Wildwood Heirloom backdrops** (user, 2026-11-22, handing a list of open questions to Claude: "your picks"; the content is Claude's). The twelve Wildwood Heirlooms get backgrounds later; the batch itself is built (overview, Heirlooms and batches). Today: no Wildwood Heirloom has a backdrop.

### Dungeons

_The dungeon tab is built as the winding map now (user, 2026-11-22: "Winding map now"). Wanted later: dungeons as one region map that expands, with Brave Frontier's maps as inspiration (user, to the art controller). The farming teams do not wait for it: they are built on today's dungeons (user, 2026-11-27, click window: "Build on today's dungeons", replacing "Wait for the rework" of 2026-11-22); if the stage paths come later, the posts move onto them. The winding map, its scenes and the four difficulty badges stay kept; whether the region map replaces the winding map is open (section 3)._

### Arena and raids

_Built (overview, Arena and the raid shops): the arena opens with the Ascension milestone (user, 2026-11-27: "after Frostspire Vault Normal"); 4v4 auto-duels against AI teams built from the combos the sim found, by rank band; 4-week seasons shared with the raids (user: "4 weeks", "Same 4-week seasons"); arena coins and the arena shop with the last 2 seasons' Heirlooms (user: "Last 2 seasons, 4 on sale"); one raid coin per boss and each boss's 4 Heirlooms (user: "One per boss"); the five ranks and the season chest by final rank; the screens as approved (user: "2a but i also like 3b but i like hte separate shop", "Keep it")._

- [To build] **Arena and raid fights are real fights** (user, 2026-12-03, asked "did we finally make both raid and arena actual fights or are they still weird?", then clicked "Yes, before 0.12.0"). Arena duels and raid fights run on the same fight rules as the dungeons (damage reduction, the ability gauge that also fills from hits taken, the stronger heals and shields, the team bonuses), and both are shown on the dungeon fight screen: cards that hop and glow, floating damage numbers, effect chips and the ultimate banners in their lane. Today the arena has the screen but its own older fight math, and a raid shows only the boss health bar, a timer and the running damage.
- [Differs] **Rank cosmetics are earned, not worn yet** (user, 2026-11-27, via the controller: "lets use the first batch for the frames and put the season and top numbers in"; "frames or titles for the top ranks"). Top 100, Top 50, Top 10 and Champion each give a rank frame at a season's end, with the top number and the season written in its medallion. Today: the frames are kept in the save (`arena.frames`) and shown when the chest is opened, but there is no screen to wear one on a card. Wearing a frame goes through the Wardrobe's cosmetic slots; which slot is open (section 3).
- [Differs] **Worker Heirlooms in the shops have no perk** (user, 2026-11-27: "each boss will have 4", "usual weapon types"). The raid shops sell a pickaxe (Rootstone Titan) and a logging axe (Ember Tyrant, Dawn Seraph), which are worker cards and never fight, so a perk that works in a fight has nothing to do. Today: those three Heirlooms are sold with no perk and work as normal Heirloom workers.

### Base camp

- [Built] **Gathering in a forest and a cave** (user, 2026-11-22: "this we could probably make it so like we have a baground inside with like a forest or a cave and put like slots you can unlock to farm specific materials"; on how many materials: "Six: 3 woods, 3 ores"; asked to keep Oak, Ironbark, Moonwillow, Copper, Iron and Grotto, whose new icons are approved: "Keep these six"). The Lumber yard shows a forest and the Mine a cave, each with slots the player unlocks; a slot farms one material with a tool card on it, and the stock fills by itself. Single trees and mines with their own levels, the harvest gauge, tool lines, milestone picks and the Upgrades tab go, and with them the upgrade rows and the worker picker built this week. Dungeons keep their own drops and their farming teams (user, 2026-11-22: "i'd keep it since dungeons and gatehering have different drops"): a dungeon gives dungeon drops, the camp wood and ore. Each material is one painted tree or vein, with the tool slots on it (user, 2026-11-23, to the art controller: "should we build like a forest/mine background with like veins/peculiar trees that rapresent the materials and then on top of those we put slots where we can put our gathering tools to farm those materials?"; mocked as layout D). A slot belongs to its tree or vein instead of choosing a material: each camp level that opens a slot lets the player place it on the tree or vein they want (user, 2026-11-23, picking the option "You choose": each camp level that opens a slot lets the player place it on the tree or vein they want; the player chooses). For example, at the level that opens a third forest slot, the player puts it on Ironbark, and from then on it farms only Ironbark. The look is layout D (user, 2026-11-23, to the art controller: "yeah then the background has to mactch those boxes with trees and mineral veins that resemble those materials"; picker page `design/options/hub-screens/`, local): the forest and the mine backgrounds are painted to match, with trees and mineral veins that resemble the materials; the two painted scenes are in the game. Built (overview, Base camp and the gathering views).
- [To build] **The camp level costs only what you can farm** (user, 2026-12-03, on a lock in the mine and the forest: "c'è un soft e hard lock nelle miniere e negli alberi dove un upgrade richiede risorse che tu non puoi farmare siccome non hai slot aperti su quelle risorse"; picked "Costo segue gli slot"). Each camp level costs only the gems of open trees and veins on which the player has placed a slot, so the camp can never lock: a level that today would ask for a gem with no slot on it asks for the gems of the placed slots instead. Slots still stay where they are placed. Example: at camp level 4 with one cave slot on Copper, the level costs Oak and Copper gems (and Ironbark if a forest slot sits on it), never Iron. Exact amounts are Claude's, set with the sim. Today: the level asks for fixed gems by level, including ones the player cannot farm (level 4 asks for Iron with one cave slot; levels 8 to 10 ask for three ores with two cave slots).
- [To build] **The Stats panel is redone** (user, 2026-11-22: "Yes, mock-ups first"). It is redone from a layout the user picks on the picker page (`design/options/hub-screens/`, local) before it is built. The look is still open. Today: a plain working panel. (The Mine, Forest, Training and Forge screens of the same rule are built: overview, Base camp and the gathering views.)

### Summoning

_Built (overview, Summon and pulls): the portal level, the T6 pity, the first 10-pull Gold, the tier completion reward and the new reveal behind three doors (user, 2026-11-20: "too much junk and t6 almostr never comes")._

### Cosmetics

- [To build] **Frames made by the user** (user, 2026-11-12: "sure we'll customize frames as well since you mentioned it but chat does that not you"). The user has ChatGPT design more card frames; Claude does not design them. Today: no frame cosmetics made by the user beyond the existing borders and card kits.
- [To build] **New finish, tick and number items** (user, 2026-11-12: "throw all away and redo a new batch"). A new batch of items for each of the three empty slots: finishes done well, and damage-number styles made for the redone number display. Today: the three slots exist with no items.

### Account

### Ascension

_Built (overview, Ascension): Ascension fully resets the maps (user, 2026-11-28: "little bug with ascension it didnt reset the maps"; "Full reset"): the dungeons lock again and every map starts at floor 1; the farming posts and their levels stay ("Keep posts"); Head Start skips early floors ("Skip early floors", +10% of the best floor per level); Thistledown Farm stays done and the tutorial is not replayed ("No, skip it")._

### Platforms

- [To build] **The game runs on iPhone as a home-screen web app** (user, 2026-11-28: "can we start working on the phone version in parallel tonight?"; "im on ios"; "web app thewn save it on home like pokemon team builder"; "finish and realese 0.9 0.10 first then from that point start the build"). The player opens the game's page in Safari and adds it with Share > Add to Home Screen, then starts it from its icon like an app; no App Store and no Mac. The save stays on the phone, in the web build's own storage. The build starts after 0.9 and 0.10 are released. Three chat defaults, open (section 3, Project): landscape on the one 1920x1080 design zoom with touch for hover, no web address published yet, no save transfer. Today: a web build exists (overview, Web build), not made for iPhone or published anywhere.

## 3. Open questions

### Cards and Heirlooms

- [Default] **Tutorial area: Support is the Wooden Dagger** (Claude, 2026-11-28, to confirm): the game has no Support card besides the healer staff (Roles are Tank, DPS and Support, and healing comes from the staff), so the tutorial's four roles (tank, damage dealer, support, healer) use the Wood dagger, Alley Cutpurse (fast hits, its gauge fills twice as fast), as the Support. Meanwhile the game does that.

- Card strength and tiers: a card's tier is its identity and it never moves between tiers (user, 2026-11-18: "tiers are identifiers for that card so it cant jump between them"); the game has that. The starter weapon is the one exception (user, 2026-11-20: "starters would be the exception"; section 2). Open: a pulled card starts on the Wood power step and gains each higher tier's power step as it passes the old level caps (a chat's ruling, 2026-11-16). You said "i dont know about the second part" (2026-11-18). Keep that, or should a card have its own tier's strength from level 1?
- Stars and the tier word on the card: one statement (2026-11-10, "confirmed as built") puts the name and stars side by side on the top plate and the level and tier word on the bottom plate; later statements (2026-11-14 and 2026-11-16) put the name alone on the top plate and the stars in the bottom banner, with no tier word on the banner. The game follows the later one. Which is yours? You said on 2026-11-18: "this will probably have to be revised".
- Health bar on the cards: your pick "Screen edge pulse" (2026-11-08) describes a health bar that closes on each hit and red numbers on the cards; a later statement (2026-11-12) says "the cards carry neither a health bar nor a damage tag". Which stands? Whether the game shows either on the cards was not checked here. You said on 2026-11-18 that this will be revised ("revised", in answer to whether it will be revised like the stars point).
- Frost Sigils have no use since tier-ups left, and stars come from copies alone (2026-11-08). Cores now pay for the starter weapon's seals and for opening a card's skill (section 2), and weapon levels are not bought (your picks). What are Frost Sigils spent on? Meanwhile they keep dropping with nothing to spend them on (Claude's ruling, 2026-11-16).
- The 45 extra T6 cards still use the old recoloured pictures, not the Dragon batch style. Are they redone in the batch style, or kept? Meanwhile they keep the old pictures (Claude's default).

### Base camp

- Dungeons later (section 2): does the one expanding region map replace the winding map? Meanwhile the winding map is the one being built.

### Money and coins

- With Money on the readable scale, the content ends at the Star coin, so the Moon, Sun and Crown coins are never reached. A chat proposed, and did not apply, either spacing the coins further apart so every coin is reached, or dropping the last three. Meanwhile the game keeps all eight coins as you confirmed them on 2026-11-10. Which do you want?

### Dungeons and summons

- [Default · in game] **Ascension full reset: what it leaves alone** (Claude, 2026-11-28, to confirm; section 2, Ascension; details: section 4, Dungeons and fights): the arena stays open once earned; best-floor records are kept for stats, Head Start and the posts even though the maps restart; Hard, Nightmare and the endless depths lock again and the chosen tier goes back to Normal; the Ascension challenge targets stay as they are.
- [Default] **Farming posts: three small rules** (Claude, 2026-11-28, the 0.9 build, to confirm): a post's earnings depend on the size of its team only, not on the cards' strength; ten scroll fragments become one Summon Scroll at once; Heirloom shards go to a random Heirloom. Details: section 4, Farming posts.
- The small enemy packs (Bloodroot, Obsidian Crab and the small Elie sprites) look small next to the other bodies. Double them? Whether their drawn size changed since was not checked.

### Cosmetics

- Castle Stone was withdrawn on 2026-11-14. Is it redone, and how? Its files are still in the repo and loaded, unused, and no player can own it meanwhile.
- "Carved Oak" is a working name given by a chat; you picked the look ("Replace starter", 2026-11-16) but not the name. Keep the name? The game shows "Carved Oak".
- A worn Skill nodes style other than the starter replaces the glyph inside the skill web's plates (a chat's choice, in the game). Keep it, or should the plates keep their glyphs with the style only tinting the border, or the style stay on the card enhancement chart only?

### Arena and raids

- [Default · in game] **A loadout per mode: the cost cap** (Claude, 2026-11-28, to confirm; section 2, Fights): the loadout cost cap applies to each mode's loadout on its own, and the loadout picker shows which mode is being edited. Overview: The loadout.
- Rank frames: where does a rank frame go on a card (a Wardrobe slot of its own, or the card frame slot)? Meanwhile frames are only kept and shown when a chest is opened. Rank titles are a Default (section 4): are they wanted, and what do they unlock?
- The three worker Heirlooms in the raid shops (a pickaxe and two logging axes) have no raid perk, because they never fight. Keep that, or give them a perk for working (more output)?

### Project

- The Elie asset pack's licence allows use inside a finished game but not redistribution, and the repository is public with the cut sprites in it; the Coin_Gems pack and the achievement badges sheet have no licence file. Keep them, make the repository private, or replace them?
- Are all the beta systems (presets, bonds, expeditions, Ascension challenges, autobuyers) still wanted after the 2026-11-08 changes? All five are in the game.
- [Default] **iPhone web app: first version** (Claude, 2026-11-28, to confirm; section 2, Platforms; details: section 4, Desktop app, web build and dev tools): landscape on the existing zoom with touch for hover, a phone layout of its own decided later; the public web address is yours to pick; no save transfer between PC and phone in the first version.

## 4. Choices a chat made that the user never confirmed

### Desktop app, web build and dev tools

- [Default · in game] **Web build layout and save**: a plain browser shows the desktop layout unchanged, keeps its own save in browser storage under chat-chosen key names, and has no updater and no dev cheats (Claude, 2026-11-17). Overview: Web build.
- [Default] **iPhone: landscape on the desktop zoom**: the first iPhone version is played in landscape on the one 1920x1080 design size scaled to the screen (rule 9.6), with touch doing what hover does on the PC; a phone layout of its own is a separate, later decision (Claude, 2026-11-28).
- [Default] **iPhone: no address published yet**: the public web address the page lives at (GitHub Pages or another host) is the user's call, and nothing is published before their OK (Claude, 2026-11-28).
- [Default] **iPhone: no save transfer at first**: carrying a save between the PC game and the phone (an export and import code) is not in the first version; each keeps its own save (Claude, 2026-11-28).
- [Default · in game] **Dev panel extras**: speed steps beside the user's 5x, the backup file name written before a reset, and a second button "Reset, keep cosmetics" (Claude, 2026-11-15). Overview: Sim and dev tools.
- [Default · in game] **Local dev build names**: the dev build's save folder name, its "Dev" window title and the names of its two start files (Claude, 2026-11-15). Overview: Desktop app (Electron).
- [Default · in game] **Late pacing targets**: the targets for the first Hard clear, Dungeons 4 to 6 and the first Nightmare clear, which "mostly exhausted" also asks for (Claude, 2026-11-10). Overview: Sim and dev tools.
- [Default · in game] **Tier milestones keep their targets**: the first Silver, Gold and Prismatic card milestones stand for the old rarity milestones with the same targets (Claude, 2026-11-09). Overview: Sim and dev tools.

### Production

- [Default · in game] **Price growth cuts**: a cut to price growth only takes from the growth above one and all cuts together are capped, so a price never stops growing (Claude, 2026-11-11). Overview: Production.
- [Default · in game] **Milestone shown on the level line**: the next level milestone shows on the line, reaching it plays a small celebration, and levels reset on Ascension (Claude, 2026-11-12). Overview: Production.
- [Default · in game] **How milestone picks work**: which Training levels offer a pick, a waiting pick never blocks buying, picks are kept through Ascension and cannot be changed, Vanguard Pact left out (Claude, 2026-11-15). Overview: Production.
- [Default · in game] **More gem mastery tiers**: gem mastery has tiers above Prismatic that keep the Prismatic coin and give the same bonus (Claude, 2026-11-11). Overview: Production.
- [Default · in game] **Worker power**: a worker's power comes from its tier, level and stars and multiplies its slot's output, its ability does not grow, an Heirloom counts as the top tier (Claude, 2026-11-11). Overview: Base camp.
- [Default · in game] **How the forge works**: one recipe at a time, speed times worker power, any production card can work it from a shared slot filled last, waiting for gems banks at most one craft (Claude, 2026-11-11). Overview: Production.
- [Default · in game] **Frost Sigils have no use for now**: they keep dropping and paying with nothing to spend them on since tier-ups left (Claude, 2026-11-16). Overview: Production.
- [Default · in game] **The camp's rules** (Claude, 2026-11-22, the camp build): Oak and Copper are open from the start, Ironbark and Iron after Mossy Cellar, Moonwillow and Grotto after Ember Crypt; a card stands on one slot only; the starter axe and pickaxe stand on the first slots; Second Hands became Wider Grounds (one more slot in the forest and the cave per level, to become More yield per slot, section 2); the achievements, quests and goals on trees, mines and tools now ask for camp levels, their names kept. Overview: Base camp.
- [Default · in game] **What went with the trees and mines** (Claude, 2026-11-22, the camp build): the production presets and the two production autobuyers (their Starlight refunded, 15 each); an old save's camp level is worked out from its tree, mine and tool levels and picks, capped at 40, so a very advanced save loses output, with no refund; the camp is kept through Ascension. Asked under Open questions. Overview: Base camp.
- [Default · in game] **The test dummy**: up to four owned fighting cards, the damage it deals set from 0 to its cap (100 per second at first), a readout of the team's damage per second and how long it stands, nothing in the game changed (Claude, 2026-11-22, the camp build). Overview: Base camp.

### Cards

- [Default · in game] **The power number**: a card's power number is its damage per second plus a quarter of its health (the controller, 2026-11-23, the weapon panel build). Overview: Cards.
- [Default · in game] **The stat graph**: each corner is the square root of the stat over the best card of the same tier at its level cap and six stars, never under 20% so a weak stat still shows (the controller, 2026-11-23, the weapon panel build). Overview: Cards.
- [Default · in game] **Worker abilities**: each logging and mining card has one worker ability in place of an ability and a team bonus, Thrift became Keen Eye, and the Pact perks strengthen worker abilities (Claude, 2026-11-11). Overview: Cards.
- [Default · in game] **Which cards have which role**: a card's role follows its ability and duel skill, with the type-to-role table and three off-role cards, Bronze Mystic, Silver Mage and Seraph Lancer (Claude, 2026-11-15). Overview: Cards.
- [Default · in game] **Ability and Team bonus**: the two texts are named "Ability" and "Team bonus", an ability acts on the card's own hits, a team bonus counts for the whole team, the giver included (Claude, 2026-11-15). Overview: Cards.
- [Default · in game] **Card colours follow the tier**: each card keeps the body colour its old rarity gave it, read through its tier (Claude, 2026-11-16). Overview: Cards.
- [Default · in game] **The roster in the data**: which old rarity card became which tier's card, one ability per weapon type at every tier, team bonus growing with tier, the extra cards' names and kits (Claude, 2026-11-10 and 2026-11-16). Overview: Cards.
- [Default · in game] **One copy a star**: with fixed tiers a star costs one copy of that card at every tier (Claude, 2026-11-16). Overview: Cards.
- [Default · in game] **The extra T6 cards' details**: names, own weapon names, elements, the same power as their T6 peers, and a different second bonus on some fighting cards (Claude, 2026-11-12). Overview: Cards.
- [Default · in game] **Star dust never stars an Heirloom** (Claude, 2026-11-12). Overview: Cards.
- [Default · in game] **Strength comes with the card's levels**: a card starts on its tier's fresh step (about a max-level card of the tier below, user 2026-11-29) and climbs to its full step by its level cap, with breakthrough levels that need much more XP (Claude, 2026-11-16). Overview: Cards.
- [Default · in game] **Weapon identity table**: spear crit chance, bow crit damage and lowest health, staff gauge, lance and hammer health (Claude, 2026-11-10). Overview: Cards.
- [Default · in game] **Enhancements**: they open from ★1 for every card, with a budget per tier, one more option every milestone level and an option list per job (Claude, 2026-11-11). Overview: Cards.
- [Default · in game] **Preset details**: three named presets per production job, a dungeon with nothing remembered keeps the loadout, a preset over the cost cap is flagged, a worker preset applies as far as it fits (Claude, 2026-11-11). Overview: Cards.
- [Default · in game] **The three bonds**: Oath of Dawn, Old Growth and Deep Vein with their card pairs and effects, a production pair counting while both work, found when first active (Claude, 2026-11-11). Overview: Cards.
- [Default] **Bond chain on the table**: a pixel chain links the two bonded cards on the table; not in the game (Claude, no date).
- [Default · in game] **The starter seals**: four seals, Silver, Gold, Prismatic and the full card, paid in the Cores of the first four dungeons; a later copy of the same card is an ordinary copy and the seals stay; an old save is offered the pick once and may say "Not now" (Claude, 2026-11-22, the starter build). Overview: Cards.
- [Proposed] **More cards that feel like finds in the first hours**: more cards reachable in the first hours of play that feel like a find; asked whether that is what the early game lacks, the user said "this for sure" (2026-11-20). Which cards and how they are reached is not designed (Claude, 2026-11-20).
- [Default] **One motion per weapon type, one effect per element**: every card's ultimate is made from its weapon type's motion (11) and its element's effect (five, section 2), with no paid art (Claude, 2026-11-20).
- [Default] **Effect badge details**: every badge has one gentle bob and glow pulse, done in code; the debuff tab has a red edge where the buff tab has gold (Claude, 2026-11-27, with the approved mock-up). Not in the game.

### Heirlooms and batches

- [Default · in game] **The Wildwood cards' data** (Claude, 2026-11-22, the Wildwood build): ids are the weapon names in snake case; stats, abilities and team bonuses are cloned from the Dragon card of the same type and side, as Leviathan's were; the hidden `name`s are "Wild <weapon>" and "Ash <weapon>"; earth Heirlooms take the side `mythic` and fire ones `void`; the twelve Heirloom trees reuse their type's Dragon nodes with new tree and capstone names. Overview: Heirlooms and batches.
- [Default · in game] **Two Heirloom daggers in one batch** (Claude, 2026-11-22, the Wildwood build): the fox tail dagger is a second Heirloom card with `pictureAlt`, its own board row "Wildwood II", and the Heirlooms tab groups wrap; the T6 tier's chance is split over more cards, so each older T6 card gets rarer, and the Heirloom Gate picks among 34. Overview: Heirlooms and batches.
- [Default · in game] **Heirloom Scroll**: a fourth scroll pays for the Heirloom Gate and nothing else, and is kept through Ascension (Claude, 2026-11-12). Overview: Heirlooms and batches.
- [Default · in game] **Where Heirloom Scrolls come from**: Nightmare last-floor bosses, new endless depths, the Nightmare Mythic stage chest and later Ascensions, nothing before the first Nightmare clear (Claude, 2026-11-12). Overview: Heirlooms and batches.
- [Default · in game] **The extra T6 weapons**: the extra and Leviathan T6 cards have their own picture and weapon name, Leviathan cards are cloned from their type's Dragon T6 cards, a skin covers a card's own weapon (Claude, 2026-11-12 and 2026-11-14). Overview: Heirlooms and batches.
- [Default · in game] **Heirloom details**: each Heirloom is its own card in its own section, the strongest, only from the Heirloom Gate, unlocked and starred by its shards, with its own tree, and the Leviathan names (Claude, 2026-11-12 and 2026-11-14). Overview: Heirlooms and batches.
- [Default · in game] **An Heirloom card**: it carries the side of its lean, costs more than T6, has its own tier, cap, power step and kit, starts as strong as a T6 ★6 at cap, and is not in the shard shop (Claude, 2026-11-12 and 2026-11-14). Overview: Heirlooms and batches.
- [Default · in game] **Heirloom Gate shape**: shards unlock and star each Heirloom, repeats count as shards, extra shards become card shards, a pity counter, equal picks, no wishlist, focus or 10-pull guarantee (Claude, 2026-11-12). Overview: Heirlooms and batches.
- [Default · in game] **Heirloom trees**: six nodes in two paths with a capstone, points from the Heirloom's own stars and levels, free respec, nodes act while it is in the loadout or at its place (Claude, 2026-11-12). Overview: Heirlooms and batches.
- [Default · in game] **Signature-power nodes**: they add to the Heirloom's own signature whenever it is in the loadout (Claude, no date). Overview: Heirlooms and batches.
- [Default · in game] **Arena and raid Heirloom perks**: their special perks work only in the arena (the raid ones only against raid bosses) and elsewhere they are a normal good Heirloom; each arena Heirloom enables or counters one combo archetype the sim finds; the pace is about one Heirloom every 2 to 3 seasons at an average rank, set by the sim (Claude, 2026-11-27). Overview: Arena and the raid shops.
- [Default · in game] **Last Breath's capstone**: it has a fallback effect in place of a new duel rule (author not named, 2026-11-13). Overview: Heirlooms and batches.

### Summon and pulls

- [Default · in game] **Scroll details**: old crystals in a save become scrolls, scroll amounts may be fractions while a pull needs a whole scroll, and scrolls are kept through Ascension (Claude, 2026-11-10 and 2026-11-11). Overview: Summon and pulls.
- [Default · in game] **The field cache**: a steady scroll source paid by play time while a dungeon or the Glimmer Trial is fought, online and offline, not by kills, more in harder modes (Claude, 2026-11-11). Overview: Summon and pulls.
- [Default · in game] **Focus Portal details**: the kinds are the item types, it is the Card Portal cut to one type with each tier keeping its chance, price and pity, and it cannot be pulled with no kind chosen (Claude, no date). Overview: Summon and pulls.
- [Default · in game] **Card Portal rates by tier**: each tier's chance is split equally among its cards, and T6 is split into a Mythic side and a Void side (Claude, 2026-11-10 and 2026-11-16). Overview: Summon and pulls.
- [Default · in game] **Wishlist size**: the wishlist holds two cards per tier, per side at T6, as a placeholder (Claude, 2026-11-11). Overview: Summon and pulls.
- [Default · in game] **Wardrobe Gate pool**: the pool holds Common, Legendary and Mythic items only, while its 10-pull guarantee still names Rare (Claude, no date). Overview: Summon and pulls.
- [Default · in game] **Legacy Gate details**: a pull costs the same as a Wardrobe Gate pull, a skin's rarity comes from its source art, an owned skin pays back part of a pull in Glamour Scrolls, weights fall with rarity (Claude, 2026-11-08). Overview: Summon and pulls.
- [Default · in game] **Portal level details**: the level is read from the Card Portal's pulls, the guard keeps each tier a share no bigger than its level-1 chance, and the Focus Portal shares the level, the guard and the pity (Claude, 2026-11-21). Overview: Summon and pulls.
- [Default · in game] **The T6 pity replaces the Prismatic pity**: the Card Portal's only pity counts pulls since a T6, its chance rises in a straight line from the middle of the count to the guarantee, and it stops once every T6 card is at six stars (Claude, 2026-11-21). Overview: Summon and pulls.
- [Default · in game] **Tier reward details**: each tier pays once, the Mythic and Void sides count as two tiers, the scrolls grow with the tier and the bonus is a damage percent per tier (Claude, 2026-11-21). Overview: Summon and pulls.
- [Default · in game] **Old saves and the new chances**: an existing save's Card Portal pity starts again at 0, its first 10-pull counts as made after 10 Card Portal pulls, and the tiers it had already completed are paid when it loads (Claude, 2026-11-21). Overview: Saves.

### Dungeons and fights

- [Default · in game] **Scroll supply for the days pacing** (a chat's choice, 2026-11-30): the field cache pays every 360 minutes (was 10), a cleared Hard or Nightmare floor pays its first-win scrolls at x1 and x2 and an endless depth at x0.2, farming posts make half a scroll fragment an hour, the tutorial area's boss pays 6 Summon Scrolls on its first clear. Overview: Dungeons, floors and stages

- [Default · in game] **Tutorial area: small rules** (Claude, 2026-11-28, the tutorial docs job; the rule itself is the user's and is described in the overview, Dungeons, floors and stages; name Thistledown Farm, the theme the user picked with the art controller). Ten floors ending in a small boss (the approved map art has a 10-stage path), about 3 to 5 minutes in the sim; Normal only, with no Hard, Nightmare, endless depths or farming post, so it opens no starter and drops no Core, and the starter's seals stay paid in the Cores of Mossy Cellar and the three dungeons after it; a role card is a new Wood card of that role, never a copy of one already owned; a save that already has a beaten Mossy Cellar floor counts the area as done and gets no cards from it. Overview: Dungeons, floors and stages.
- [Default · in game] **Farming posts: the numbers and the small rules** (Claude, 2026-11-28, the 0.9 build; the rule itself, the user's of 2026-11-22 and 2026-11-27, is built and described in the overview, Farming posts). A post earns the dungeon's boss-table average (Money and materials) a set number of times an hour, times a share of 25% after Normal, 50% after Hard and 100% after Nightmare, so it pays about a tenth of what fighting there pays at the first dungeon; a card adds a quarter of a full team whatever the card, so the team's strength does not matter, only its size; Heirloom shards go to a random Heirloom, ten scroll fragments become one Summon Scroll, herb bundles pay for rerolling the two traits on offer and for ten post upgrade levels; a post level takes about an hour of a full team at the start and grows by a third a level; a trait pick opens every 5 levels from a pool of eight; Ascension keeps the posts. The numbers are in `farming.json`, for the sim to set. Overview: Farming posts.
- [Default · in game] **Boss elements** (Claude, 2026-11-22, the elements build): each boss has one element, Mossy Cellar earth, Ember Crypt dark, Frostspire Vault fire, Thunderpeak Aerie water, Sunken Sanctum light, Hollow of the Void dark, taken from its old weakness; the sizes stay +50% for a win and -25% for a loss. Overview: Fights.
- [Default · in game] **Effects as averages** (Claude, 2026-11-22, the moveset build): an effect lasting part of a skill timer or ultimate period counts for that share of the time, the way crits do, so the fight keeps no timers in the save and online and offline give the same totals. Overview: Fights.
- [Default · in game] **One effect of each kind per move** (Claude, 2026-11-22, the moveset build): a move's kit, element and side layers and twist are merged, keeping one effect of each kind. Overview: Fights.
- [Default · in game] **Skills start closed** (Claude, 2026-11-22, the moveset build): an old save's cards all have their skill closed. Overview: Saves.
- [Default · in game] **Effects shown as words** (Claude, 2026-11-22, the moveset build): until their art exists, the effects a card or the enemy is under show as words above the hand cards and under the enemy name, and the card tooltip names its ultimate and skill. Overview: Fights.
- [Default · in game] **The Attacks list** (Claude, 2026-11-22, the moveset build): the weapon panel lists the hit, skill and ultimate with their names, the card's damage alone before team effects and one line per effect, and an **Open skill** button with its Cores; an Heirloom's list shows only in the dungeon's Weapon tab, since its Cards detail shows its tree. Overview: Screens.
- [Default · in game] **Cores as text** (Claude, 2026-11-22, the moveset and starter builds): a Core price reads as words, for example "8 Frost Core", until Cores have a sprite. Overview: Screens.
- [Default · in game] **The sim opens skills** (Claude, 2026-11-22, the moveset build): the sim player opens its loadout's skills when it has the Cores. Overview: Sim and dev tools.
- [Default · in game] **Challenge floor first win**: a floor's first-win scrolls pay when the best floor of a difficulty rises (Claude, no date). Overview: Dungeons, floors and stages.
- [Default · in game] **No scrolls from normal enemies**: normal enemies drop no scrolls, so pulls never grow with kill speed (Claude, 2026-11-10). Overview: Dungeons, floors and stages.
- [Default · in game] **Floor structure**: a floor is a growing share of its boss's health and attack, the same floor always holds the same wave, and the rare item and its pity belong to the last-floor boss (Claude, no date). Overview: Dungeons, floors and stages.
- [Default · in game] **Farming and Challenge**: each dungeon remembers its farmed floor per tier, the Challenge is the next floor, a lost Challenge is no knockout, changing dungeon or tier ends it (Claude, 2026-11-11). Overview: Dungeons, floors and stages.
- [Default · in game] **Challenge rules**: each dungeon has its own auto-challenge switch, open from the start and on by default with no unlock (user, 2026-11-26, asked when auto progression unlocks on the dungeons: "yeah lets change that i'd keep it as default"; built in PR 358), a knockout while farming drops the farmed floor by one, and an Ascension turns auto-challenge on for every dungeon (Claude, no date). Overview: Dungeons, floors and stages.
- [Default · in game] **Difficulty tiers**: each tier has its own waves (Claude, no date). What an Ascension keeps of the dungeons is the user's (section 2, Ascension). Overview: Dungeons, floors and stages.
- [Default · in game] **What the full reset leaves alone** (Claude, 2026-11-28, the Ascension docs job; the rule is the user's, section 2, Ascension): the arena stays open once earned; each tier's best-floor record is kept for stats, Head Start and the farming posts, though the maps restart; Hard, Nightmare and the endless depths lock again with their dungeon and the chosen tier goes back to Normal; the Ascension challenge targets are unchanged. Overview: Ascension.
- [Default · in game] **Depths**: a depth is a wave with a mini-boss at regular depths and never a boss, materials come in Nightmare's units, a run starts at half the best depth (Claude, no date). Overview: Dungeons, floors and stages.
- [Default · in game] **Dungeons 4 to 6 content**: their elements Water, Light and Dark (Storm and Void before the five elements), the names Sunken Sanctum and Hollow of the Void, their floor counts and rare items, no new mine or material (Claude, 2026-11-10). Overview: Dungeons, floors and stages.
- [Default · in game] **Stormwrack Cove**: Dungeon 4's name, for the cursed-sea theme the user asked for (Claude, 2026-11-11). Overview: Dungeons, floors and stages.
- [Default · in game] **Deeper pays more**: an enemy's purse grows with every floor below the first and every endless depth, harder tiers pay more, and materials do not grow with depth (Claude, 2026-11-10). Overview: Dungeons, floors and stages.
- [Default · in game] **Training gems**: Sharpen is paid in Copper Gems, Toughen in Ironbark Gems, Plunder in Iron Gems and Tempo in Oak Gems (Claude, no date). Overview: Dungeons, floors and stages.
- [Default] **One mini-boss per ten stages**: a dungeon's road has a mini-boss at every tenth stop instead of one per dungeon (the controller, 2026-11-23, for the enemy redraw build). Not in the game yet.
- [Default · in game] **Raid rewards and AI teams**: the AI ladder teams, their scores per boss and the rank rewards, and a boss that gets stronger by one level each time it is killed (Claude, 2026-11-22, the raids build). Overview: Raid bosses.
- [Default] **A long road on the map**: how a dungeon road of about 60 stages is shown on the winding map (Claude, 2026-11-22). Not filled in yet.
- [Default] **Stage stars already earned** (Claude, 2026-11-22; for the dungeon rework, section 2). When the stage stars go, nothing a player earned is taken back: opened star chests stay paid, and the skill points from star levels are kept as a fixed number in the save. The stage-star damage and loot bonuses end and the difficulties' loot takes their place. Not in the game.
- [Default · in game] **Element sizes and resistances** (Claude, 2026-11-22, the five-elements build): +50% against the weakness, -25% against the resistance, +15% for a worker, unchanged from before; Frostspire Vault, Sunken Sanctum and Hollow of the Void lost their resistance (storm and crystal both became water; nothing may resist light or dark). Overview: Fights.
- [Default · in game] **Water stand-ins** (Claude, 2026-11-22, the five-elements build): until water has its own art it uses the old storm blue for its wishlist dot, the old crystal colours for its code-drawn hit in the special attack (no drawn slash) and the old storm bolts for its card effect (effects are off); dark plays the void slash, and the storm, nature and crystal slashes stay unused. Overview: Stage effects.
- [Default · in game] **The boss's elements on the Dungeons panel** (Claude, 2026-11-22, the five-elements build): the Dungeons panel names the boss's weakness and resistance with their percents, and says Wood to Prismatic cards always do base damage. Overview: Screens.
- [Default · in game] **No element, no element bonus** (Claude, 2026-11-22, the five-elements build): a Wood to Prismatic card is neutral against every boss and gets no worker or expedition element bonus; no logging card is earth, so the trees' bonus is never given. Overview: Cards.
- [Default · in game] **No timed challenge star**: the stage-star rule has no timed challenge star (Claude, 2026-11-11). Overview: Dungeons, floors and stages.
- [Default · in game] **Overflow off-stage**: wave floors follow the overflow switch of the next stage below, and the endless depths follow the Nightmare last-floor boss's switch (Claude, 2026-11-11). Overview: Dungeons, floors and stages.
- [Default · in game] **A running Challenge plays out offline**: a Challenge running when the game closes is finished offline even with auto-challenge off (Claude, 2026-11-11). Overview: Fights.
- [Default · in game] **Boss abilities**: Back Strike, Sweep and Culling Blow, spread by difficulty and by boss or mini-boss, with targets set by the user (Claude, 2026-11-15). Overview: Fights.
- [Default · in game] **The team of four**: each card hits on its own interval with its own health, a knocked-out card stops until the floor is cleared, and roles by weapon type include healers, guards, glass cannons and debuffers (Claude, 2026-11-11). Overview: Fights.
- [Default] **Raid boss tricks and numbers**: which boss has which trick, the light boss's trick, and every number of the mode (Claude, 2026-11-22). Not filled in yet.

### Challenges, trials and expeditions

- [Default · in game] **More Glimmer Trial levels**: the trial score is no longer capped at 100% and extra levels pay above it, while the medal still tops out at 100% (Claude, 2026-11-11). Overview: Challenges and trials.
- [Default] **Trial materials in the forge**: Glimmer Trial materials are also spent in the forge; not in the game, where they are spent on cosmetics only (Claude, 2026-11-11).
- [Default · in game] **How Ascension challenges work**: starting one is an Ascension, a target is reaching a floor, leaving earns nothing, rules act through modifiers, a card left out does not fight (Claude, 2026-11-11 and 2026-11-15). Overview: Challenges and trials.
- [Default · in game] **The six challenges**: Lone Wolf, Common Folk, Untrained, Drought, Glass Cannon and Single Post, with their rules and target dungeons (Claude, 2026-11-11). Overview: Challenges and trials.
- [Default] **Auto-Ascend**: completing all six challenges once unlocks Auto-Ascend; only the unlock check exists and no Auto-Ascend feature is built (Claude, 2026-11-11).
- [Default · in game] **Expedition details**: three trip lengths, three places with the elements Earth, Fire and Water, extra slots from the skill web and the Starlight shop, an early recall returns nothing (Claude, 2026-11-11). Overview: Expeditions.

### Cosmetics

- [Default · in game] **Which looks are vaulted**: the table, Starlight, sticker, skill nodes and wardrobe slots; owners keep their small owned buffs with nothing refunded; no set can be completed any more, so set bonuses and the Dressed Up achievement cannot be earned; vaulted items still drop but grant no cosmetic (Claude, 2026-11-22, the shell build). Overview: Cosmetics and themes.
- [Default · in game] **Plum Pixel stays owned**: every save owns the Plum Pixel table, it left the Gilded Nocturne set, which takes Carved Oak, and a save that wore the old starter moves to Carved Oak (Claude, 2026-11-16). Overview: Cosmetics and themes.
- [Default · in game] **Set completion**: a set is complete when every piece it still has is worn, with the set bonus unchanged, and the empty finish, tick and number categories show as coming (Claude, 2026-11-12). Overview: Cosmetics and themes.
- [Default · in game] **Legacy skins are per card**: legacy skins are chosen per card like card skins, so there is one skin system (Claude, 2026-11-14). Overview: Cosmetics and themes.
- [Default · in game] **A skin covers a card's own T6 weapon**: a chosen skin covers it, and the legacy skin names are Claude's (Claude, 2026-11-14). Overview: Cosmetics and themes.
- [Default · in game] **Original and the tier models**: "Original" is the card's own picture, tier models are not skins, and a card's own weapon picture stays a skin for other cards (Claude, 2026-11-14). Overview: Cosmetics and themes.
- [Default · in game] **Sticker styles**: five sticker styles, the approved green staying the starter and the plan's stone step left out (Claude, 2026-11-10). Overview: Cosmetics and themes.
- [Default] **Tavern Wood's details**: Legendary, in no set, one level, from the Wardrobe Gate; not in the game (Claude, 2026-11-13).
- [Proposed] **Banner details**: a card-sized template with a calm header and footer, and a short frame loop that stands still under reduced motion; not designed yet (author not named, no date).
- [Proposed] **Sound pack cosmetic**: sounds sit in a registry so a sound pack can become a cosmetic slot later; no such slot exists (author not named, no date).

### Ascension

- [Default · in game] **Ascension and production**: an Ascension keeps the camp, its slots and the forge, and a new game starts with its two start cards working (Claude, 2026-11-11 and the camp build, 2026-11-22). Overview: Ascension.
- [Default · in game] **Star dust survives an Ascension**: it belongs to the collection, so its resource is kept (Claude, 2026-11-11). Overview: Ascension.
- [Default · in game] **Second Ascension's cosmetic**: the Bare Rhombus node style replaces the removed Aurora Veil finish as the second Ascension's reward (Claude, no date). Overview: Ascension.
- [Default · in game] **Which unlocks the Starlight shop sells**: More Yield per Slot (+20% per level), Third Raid Try, Faster Skill Unlocks, Lasting Training, Head Start (how it works is the user's, section 2, Ascension), Long Night and Travel Pack; Auto-push left the shop when auto-challenge became open from the start, and its owners get their 6 Starlight back (Claude, 2026-11-23, the Ascension build; Auto-push removed on the user's 2026-11-26 answer, PR 358). Overview: Ascension.
- [Default · in game] **Extra Ascension resets**: an Ascension also resets burst gauges, the boss being fought, the loadout's health and a running trial, and a repeated prestige cosmetic becomes a copy (Claude, no date). Overview: Ascension.
- [Default · in game] **Web levels kept through Ascension**: skill web levels and keystones are kept through Ascension (Claude, 2026-11-16). Overview: Ascension.

### Account, skill web and quests

- [Default · in game] **Reward track past level 50**: the track repeats one reward every five levels (Claude, 2026-11-11). Overview: Account level and reward track.
- [Default · in game] **What each arm holds**: which old branches went into which of the four arms, and the ten keystone names (author not named, 2026-11-16). Overview: Skill web.
- [Default · in game] **When a weapon circle acts**: a fighting circle acts while any loadout card is of its type, once however many, and worker circles act at their card's place (Claude, 2026-11-15). Overview: Skill web.
- [Default · in game] **Skill web rules**: each Ascension opens a depth of nodes through a gate, keystones at the third, and respec gives every point back, is free once per Ascension, then costs Starlight (Claude, 2026-11-16). Overview: Skill web.
- [Default · in game] **Skill nodes cosmetic on the web**: a worn Skill nodes style other than the starter draws its gem art inside the plates in place of the glyph (Claude, 2026-11-16). Overview: Skill web.
- [Default · in game] **Skill point sources**: one skill point per achievement and per stage star level, beside the one per account level (Claude, 2026-11-11). Overview: Skill web.
- [Default · in game] **Quest list and kinds**: quests are data with a group (Dungeons, Cards, Gathering, Account), a condition, a view and a reward, mainly Summon Scrolls (Claude, 2026-11-15). Overview: Goals, quests and achievements.
- [Default · in game] **Quest steps**: a repeat-style quest is a ladder of separate quests, each with its own claim (Claude, 2026-11-15). Overview: Goals, quests and achievements.
- [Default · in game] **Quests are one-time**: a quest is done once and stays done and claimed for good, through Ascension (Claude, 2026-11-15). Overview: Goals, quests and achievements.
- [Default · in game] **Quest popup**: claimable quests first, then the nearest unfinished ones, then one hint without reward, and "See all" opens the grouped full list (Claude, 2026-11-15). Overview: Goals, quests and achievements.
- [Default · in game] **Upgrade quests removed**: the "Upgrade a weapon to" quests left and their scrolls moved onto the "Get your first weapon" quests, and Common Folk counts Wood cards (Claude, 2026-11-16). Overview: Goals, quests and achievements.
- [Default · in game] **Plum Pixel and the cosmetics quests**: Plum Pixel does not count toward the "own cosmetics" quests and achievements (Claude, 2026-11-16). Overview: Goals, quests and achievements.
- [Default · in game] **Star fill in the shard shop**: the shard shop sells copies of every card at every tier (Claude, 2026-11-11). Overview: Goals, quests and achievements.
- [Default · in game] **Added achievements and goal rules**: achievements and goal hints for stage stars, workers, the forge, the wishlist and the skill tree, none for lucky strikes (Claude, 2026-11-11). Overview: Goals, quests and achievements.
- [Default · in game] **New achievements**: Bond Found, First Expedition and Challenger, with rewards chosen by a chat (Claude, no date). Overview: Goals, quests and achievements.
- [Default] **Rock Bottom achievement**: an achievement for reaching the last floor; not in the game (Claude, no date).

### Saves

- [Default · in game] **Saved teams get a formation**: the save update puts a team's two highest-health cards in the front row and the other two at the back, order kept (Claude, 2026-11-15). Overview: Saves.
- [Default · in game] **Loadout order kept**: a saved loadout and every preset keep their cards in the same left-to-right order when the main and support slots left (Claude, 2026-11-15). Overview: Saves.
- [Default · in game] **Saves keep their Heirlooms**: a card at the old Heirloom tier comes back at T6 ★6 with the Heirloom as its own card, and removed Dragon Heirlooms merge into kept ones (Claude, 2026-11-12). Overview: Saves.
- [Default · in game] **How a save's Heirlooms move over**: level and enhancements kept up to the T6 cap, the Heirloom takes stars and level, doubles become shards, removed Heirlooms' trees dropped (Claude, 2026-11-12). Overview: Saves.
- [Default · in game] **Saves keep their cards**: every owned card stands at its own tier with stars, level, XP and enhancements kept, and tier-up spending is not paid back (Claude, 2026-11-16). Overview: Saves.
- [Default · in game] **An old save gets a team and a farmable floor**: empty loadout slots are filled with the best owned fighting cards within the cap, and the save moves to the last dungeon with a beaten floor (Claude, 2026-11-11). Overview: Saves.
- [Default · in game] **Stars of an old save**: an old save's boss kills count as kills on its Normal last floor, and their chests count as unpaid and pay on the next kill (Claude, 2026-11-11). Overview: Saves.
- [Default · in game] **Removed cosmetics**: a reward naming a removed cosmetic grants another of the same rarity and stat, and owned removed cosmetics are refunded in Glamour Scrolls, starters excepted (Claude, 2026-11-12). Overview: Saves.
- [Default · in game] **Old saves and the web**: each node gets the share of levels matching its old skills, rounded down, the rest back as points, and a keystone only when all its old skills were bought (Claude, 2026-11-16). Overview: Saves.
- [Default · in game] **Old saves and quests**: a save from before quests gets every quest it already meets marked done and waiting, never claimed by itself (Claude, 2026-11-15). Overview: Saves.

### Screens and stage

- [Default · in game] **Where picks wait**: a waiting pick shows its two cards at the top of its line's panel, one at a time, the Upgrades pile counts them and the Upgrades view lists every milestone (Claude, 2026-11-15). Overview: Screens.
- [Default · in game] **Compare line target**: the compare line is against the weakest other loadout card by damage per second, and shows nothing when the card is alone (Claude, 2026-11-15). Overview: Screens.
- [Default · in game] **Weapon panel card switch**: four small cards in formation order, opening on the first card, remembering the choice for the session, empty slots not offered (Claude, 2026-11-15). Overview: Screens.
- [Default · in game] **Worker blocks**: a worker shows as a mini card on its plate; the worker picker shows full card faces since the user asked for it (2026-11-22, `docs/UI_RULES.md`) (Claude, 2026-11-11). Overview: Screens.
- [Default · in game] **Toasts**: toasts stand as one column under the header at the left of the dungeon window and keep that spot when a view is open (Claude, 2026-11-12). Overview: Stage effects.
- [Default · in game] **Rank titles** (Claude, 2026-11-27, the controller's follow-up to the arena build): under "You" the arena shows the best title earned as text, "S<season> <Rank>" (for example "S1 Top 10", the best frame rank of any past season, a tie to the later season), and "Contender" with none. Only text: no title is worn or unlocks anything. Overview: Arena and the raid shops.
