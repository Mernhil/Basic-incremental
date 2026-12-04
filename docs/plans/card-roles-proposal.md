# Card directions, factions and Heirlooms: proposal

Status: partly decided by the user on 2026-12-04, nothing built. Parts 2 to 4 are decided; part 5 holds the options still to pick; part 6 is a follow-up for the art side. Written on the data of 0.12.0.

Changes this makes to things already decided (each needs the user's yes when the plan is approved):

- "One ability per weapon type at every tier" (DESIGN section 4, Cards, a chat's default) is replaced by part 2.
- The Heirloom Gate shape "shards unlock and star each Heirloom, a pity counter, equal picks" and "Where Heirloom Scrolls come from" (section 4, chat defaults) are replaced by the option picked in part 5a.
- "Each Heirloom ... only from the Heirloom Gate" (section 4, a chat's default): the worker Heirlooms leave the Gate (part 5b).
- "Arena and raid Heirloom perks" (section 4, a chat's default) is widened by part 4.
- Nothing here changes a rule the user set in their own words. Fixed tiers, one card per type per tier, four-card teams, no area attacks, no summons, the Mythic starter, the five elements and the T6 rate all stay.

Correction to the first version of this doc: the Gate holds 28 fighting and 6 worker Heirlooms (not 25 and 9). The other 3 worker Heirlooms are already sold in the arena and raid shops.

## 1. Diagnosis (0.12.0)

| Group | Cards (fighting) | Different ability shapes | What differs between two cards |
|---|---|---|---|
| Wood to Prismatic | 45 | 9 (one per weapon type) | Only the tier: each tier adds a line to the same kit. |
| T6 | 95 | 58 | The same 9 kits, plus one effect from its element (5) and one from its side (2). The four leans change numbers only. 37 cards are twins of another. |
| Heirloom | 49 (28 Gate, 21 shop) | 49 | The same 9 kits, plus one extra effect each, shown as line five of six. |

- About 14 effect words build everything (Heal, Regen, Shield, Ward, Rally, Haste, Focus, Charge, Drain, Expose, Weaken, Wound, Stagger, Execute, Mark).
- The "72%": every staff's Mend is 30% × heal power 1.6 × the tier's ultimate factor 1.5 = 72% at Prismatic, T6 and Heirloom alike (48% below).
- The `role` on a card (Tank, DPS, Support) is a label; no rule reads it. Each of the four combos is paid off by one weapon type only.
- Heirloom Gate today: each pull picks 1 of 34 at equal chance; 2% give the whole card, the rest 5 to 10 shards of the picked one; 30 shards unlock; pity at 60. Median 27 pulls to the first Heirloom (20 000 simulated runs). The whole content gives 48 Heirloom Scrolls (8 per dungeon finished on Nightmare). One sim run (logins profile, seed 1) on day 16: 12 Gate pulls, the best Heirloom at 10 of 30 shards, none owned. Estimate (a model, one seed behind it): first Heirloom between day 20 and day 35, not chosen.
- T6 today: first pulled T6 after 34 pulls on average, never later than 60. The same sim run: 96 pulls on day 1, 243 by day 7, 410 by day 16; 5 different T6 by day 7, 13 by day 16. They arrive often and play like the Prismatic of their type.

## 2. Card directions: weapon + direction (decided)

User, 2026-12-04: picked "D: weapon + direction". On one role per card: "mi sembra onesto". On a main role plus a second trait: "mi sembra sensato". Earlier (2026-11-28): "jsut dont limit ytourself too much on the roles , they are there to follow but not strictly".

- Every card is two parts. Its weapon type gives the basic attack and the ultimate, as today. Its direction gives the skill (the second attack) and one passive line.
- A card has one main direction and may have a second trait (the mix). Directions are tags to build with, never a rule about who may be on a team.
- Eight direction skill sets are written once and grow with tier like the kits do. No two cards of a weapon type share a main direction.

| Direction | What it does | Built from |
|---|---|---|
| Healer | brings health back | Heal, Regen |
| Shielder | stops damage before it lands | Shield, Ward |
| Buffer | makes allies hit harder or faster | Rally, Haste, Focus |
| Battery | fills allies' gauges | Charge |
| Debuffer | weakens the enemy | Expose, Weaken, Mark |
| Controller | slows the enemy's hits | Stagger |
| Burst | one huge hit at the right moment | Execute, payoffs |
| Sustain | keeps itself alive while it fights | Drain, self Shield |

- **Base cards of one type:** five cards, five directions. Staff: Wood Healer, Bronze Sustain, Silver Shielder, Gold Buffer, Prismatic Battery. Sword: Wood Burst, Bronze Buffer, Silver Debuffer, Gold Battery, Prismatic Controller. The full table of 45 is written in the build's plan.
- **Example, Gold Staff (staff + Buffer):** basic: steady hits, gauge fills faster. Skill every 10 s: Rally on the team, +10% damage for 7.5 s. Passive: allies under Rally gain 1 gauge when they crit. Ultimate: Mend heals the team 48% of its heal power and Wards it 8% for 7.5 s. The Silver Staff next to it is a Shielder and the Prismatic a Battery.
- **Combos:** a payoff belongs to a direction, not to one weapon. Burst pays off Mark and Wound, Healer pays off Shield, Buffer pays off Ward. Every combo then has several cards on each end.
- **Team bonuses:** a third group next to element and weapon type: two, three or four cards of one direction (two Shielders: Shields 10% bigger; two Burst: +8% damage to an enemy under half health). Small, so a mixed team is as good as a stacked one. Two Shielder tanks and two Burst cards is a real team with no Support in it.
- **Screens:** a direction badge on the card and the weapon panel; a filter on the Cards page in place of Tank, DPS, Support.
- **Not on normal cards** (user, 2026-12-04: "queste non credo abbiano troppo senso nel nostro caso se non in pvp arena quindi magari le carte specializzate in arena quelle che ottieni la possono averle"): draining or blocking the enemy's energy, real control that stops an ultimate, and hitting the back line. Only the arena-shop Heirlooms carry them (part 4).
- **Cost:** 8 direction ladders and passives (data), a `direction` on each card, the schema, the direction team bonus in `synergy.ts`, the badge and filter, tests, one sim at the end. No save change. About 5 release points.

## 3. T6: factions by batch (decided)

User, 2026-12-04: "le fazioni non sono gli elementi giusto? se è una roba di buff etc ok, ma non rimpiazzano gli elementi". T6 rate: "Keep rate".

- A T6 card is weapon + direction + element + faction. The faction is its batch: Dragon, Leviathan, Wildwood and each later batch.
- **Elements stay exactly as they are**: the circle, element damage against the boss, the same-element team bonus, the farming bonus. A faction is one more layer and replaces nothing.
- **A faction has a theme**, which says which directions its cards lean to. Proposed (Claude's, to confirm with the build): Dragon is tempo and attack (Buffer, Burst, Battery), Leviathan is attrition (Debuffer, Healer, Sustain), Wildwood is protection and control (Shielder, Controller, Healer).
- **The side leans**: a hero card (Mythic) leans to its allies, a villain card (Void) to the enemy. So the hero Leviathan staff is a Healer with a Debuffer trait, the villain one a Debuffer with a Healer trait; the 37 twin cards get different directions.
- **Faction team bonus**: two, three or four cards of one faction give that faction's bonus, a buff of its theme (Dragon: gauges fill faster; Leviathan: debuffs on the enemy last longer; Wildwood: Shields and Wards are bigger). It stacks with the element bonus.
- **Example, villain Leviathan T6 staff (Debuffer, second Healer; water):** skill every 10 s: Weaken the enemy 20% for 6 s, and its water line Regens its row. Ultimate: Mend heals the team, 20% more while the enemy is Weakened. With one more Leviathan card: debuffs last 20% longer.
- The T6 "trigger" line goes; the direction's passive takes its place. The 45 extra T6 cards without a batch count as Dragon (they have no `batch` in the data today).
- **Rate unchanged.** The pity and the portal levels stay.
- **Cost:** the faction themes and bonuses, the direction of each of the 95 T6 cards (a table by faction, side and weapon), the faction line on the card. About 2 points on top of part 2, same build, no save change.

## 4. Heirlooms: one rule each, two tiers (decided)

User, 2026-12-04, on the tiers: "Sì, così". On keeping all of them: "non credo sia un problema anche afk è cosi ... sarebbe solo bloat" (no cuts).

- **Every Heirloom has a rule of its own that breaks a rule of the game**, shown first on the card as its headline, with the weapon and direction lines under it. Kinds of rule (examples, not a list): it attaches to an ally and shares what it gets; it saves an ally from a fatal hit once a fight; it copies the last buff any ally got; it swaps places with a card in the other row; its ultimate fires twice at a price.
- **Stars upgrade the rule**, not only the numbers. Example, "saves from a fatal hit once a fight": ★1 the saved card stays at 1 health; ★3 it is also Shielded 20%; ★6 it happens once per card, not once per fight.
- **Two tiers of Heirloom:**
  - **Shop Heirlooms (arena and raid shops, 24)**: earned with effort, specialists. The arena ones are the only cards with enemy-energy play, control that stops an ultimate and back-line targeting; their perks already work only in the arena. The raid ones carry anti-boss mechanics (answers to a boss's slam, its heal, its enrage) that work only against raid bosses. Elsewhere each is a normal good Heirloom.
  - **Gate Heirlooms (28 fighting)**: the rarest and strongest cards in the game, one unique rule each, working everywhere.
- Today's 49 extras and notes are the starting material: each becomes the headline where it is already a rule ("the team never drops out of Haste"), and is rewritten where it is only one more effect.
- **Cost:** 49 headline rules with their star steps. Most are new fight rules in code (attach, save, copy, swap), written test first, a few per release. About 8 to 10 points over three releases: Gate Heirlooms of one batch at a time, then the shops.

## 5. Options still to pick

### 5a. How Gate Heirlooms are obtained

Rejected by the user (2026-12-04): shards and pity ("molto cheap"); a trial boss per Heirloom ("la prova mi sembra un po troppo"). The user's idea: "facciamo una modalità tipo torre che droppa le scroll o qualcosa del genere, pensaci e dammi delle proposte". Nothing is bought with money.

What exists to reuse: the endless depths (each dungeon has them after its Nightmare last boss: no last floor, a mini-boss every 10th depth, each depth one step stronger), the dungeon fight core, the winding map screen, the summon reveal behind three doors, the Heirloom Scroll and the Gate. There is no tower mode in DESIGN or in the game.

In every option the shards go: a Gate pull gives a whole Heirloom, and a repeat gives a star. The days are estimates to be set by the sim.

**G1. The Spire: one tower, floors with a rule (recommended).** A new mode with its own team, opened by the first Nightmare last-floor boss. Fixed floors, each harder; every 5th floor has a rule that asks for a kind of team ("the enemy heals unless it is Wounded", "only Shields stop its slam"), so the directions of part 2 are what you climb with. Every floor pays 1 Heirloom Scroll on its first win, every 10th (a guardian) 5. A Gate pull costs 10 scrolls and opens three doors, each a different Gate Heirloom: the player takes one.
- Pacing: Spire open about day 8; first Heirloom at floor 7 to 10, about day 10 to 12; then one per 10 floors, about one every 6 to 8 days while the team grows. 28 Heirlooms and their stars are far past the 4 weeks of content: the long tail.
- Cost: about 5 points: `spire.json`, rules on the dungeon fight core, a save field (best floor, the Spire team), a screen on the winding map, the Gate's three doors, the sim.
- Weak point: a new mode to balance.

**G2. Faction towers.** One tower per faction (Dragon, Leviathan, Wildwood), entered only with cards of that faction. Every 10th floor of a tower gives one Heirloom of that faction, in the order the player chose. No Gate pull at all: the Gate screen becomes the list of what each tower holds.
- Pacing: a tower needs four fighting T6 of one faction, about day 10 to 14 with the wishlist; first Heirloom about day 14 to 16; then about one every 8 to 10 days per tower, three towers side by side.
- Cost: about 6 to 7 points (three towers, a team per tower, part 3 must be built first).
- Weak point: the first Heirloom comes later, and a player with bad luck in one faction is locked out of its Heirlooms.

**G3. The endless depths are the tower.** No new mode. Each dungeon's endless depths get a guardian every 25th depth; each guardian's first kill pays 10 Heirloom Scrolls. The Gate pull is G1's (10 scrolls, three doors).
- Pacing: the first endless depths open about day 9 to 10; first Heirloom at depth 25 of the first dungeon, about day 11 to 13; six dungeons give six parallel ladders, about one Heirloom every 5 to 7 days.
- Cost: about 2 points (guardians in `dungeons.json`, the scroll table, the Gate's three doors, a small save change for the Gate).
- Weak point: it is more of the same fight with a bigger number, not a new thing to play; no floor rules.

**G4. A weekly tower.** The tower resets every week with that week's rules (like the arena and raid seasons). The best floor reached that week pays Heirloom Scrolls at the reset; 10 scrolls is a whole Heirloom picked from three doors.
- Pacing: fixed by the calendar: first Heirloom at the first reset after it opens, about day 14 to 15; then one every one to two weeks whatever the team.
- Cost: about 5 points (the mode, the season clock that exists, rule sets per week).
- Weak point: a player ahead of the curve cannot go faster; it is a wait, the thing the user dislikes about today's Gate.

Pick: **G1**. It is the user's tower, it gives the directions something to solve, the first Heirloom comes about day 10 to 12 and is chosen from three, and no shard or pity is left. G3 is the cheap version of the same reward if a new mode is too much for now; G2 fits as later content once factions are in.

### 5b. How the worker Heirlooms are earned in the base camp

User, 2026-12-04: "ok che si ottengono nel campo ma come?". Six worker Heirlooms leave the Gate (two per batch: one logging, one mining); the three in the arena and raid shops stay there. The camp reaches about level 23 on day 1 and about 55 on day 28 in the sim.

**W1. Camp level milestones.** Six camp levels each pay one worker Heirloom; the player picks which.
- Pacing: milestones at levels 30, 38, 46, 54, 62, 70: first about day 4 to 5, the fourth about day 27, the last two after the content.
- Cost: 1 point (a row in `camp.json`, a pick window).
- Weak point: nothing to do for it but what the player already does.

**W2. Gem mastery makes the tool (recommended).** Each worker Heirloom belongs to a material of its element. Reaching the top mastery tier of that wood or ore gives its Heirloom: the tool is the proof of having mastered the node. The mastery bar that exists is the progress bar.
- Pacing: set by the mastery thresholds: first one about day 6 to 8 (the first wood or ore), one every 4 to 5 days after, the last with the latest node about day 28 to 32.
- Cost: 2 points (a link from material to Heirloom, thresholds re-set with the sim, the mastery panel shows the reward).
- Weak point: the player chooses the order only by where they put their slots.

**W3. Forged in the forge.** Each worker Heirloom is a forge recipe: a large pile of camp materials plus a rare piece ("heartwood", "core ore") that a slot finds now and then on its node.
- Pacing: set by the recipe: first about day 6, then about one every 4 to 5 days; the rare piece adds some luck.
- Cost: 2 to 3 points (recipes, the rare piece as a new resource and drop, the forge panel).
- Weak point: one more resource, and a drop chance on the camp, which has none today.

**W4. A camp quest line.** Six chained quests ("the old toolmaker"), each a camp task (farm an amount, reach a camp level, fill every slot of a place with Gold workers or better), each ending in one Heirloom in a fixed order.
- Pacing: written by hand: about one every 4 days, the last about day 26 to 28.
- Cost: 2 points (six quests in `quests.json`, a reward kind for a card).
- Weak point: a fixed order, and it is done once and gone.

Pick: **W2**. It uses a bar the camp already has, ties each tool to the node it works, and needs no new resource or screen.

## 6. Follow-up for the art side (no work here)

User, 2026-12-04: Heirlooms should also look special, with animated weapon sprites only for Heirlooms ("si potrebbe fare potremmo provare usando pixel fx"); on backdrop motion: "ci abbiamo provato ma sembravamo aver problemi".

- A job for the art controller: a test of animated weapon sprites on a few Heirlooms with pixelfx, shown on the picker page before anything is made for all of them.
- Backdrop motion is not part of it; the hero sky backdrop stays as DESIGN section 2 has it.

## 7. Order and size

1. Directions for base cards and T6 with factions (parts 2 and 3): about 7 points, one build, one sim.
2. The option of 5a and the option of 5b: 3 to 7 points by the picks.
3. Heirloom rules (part 4): 8 to 10 points over three releases, Gate Heirlooms first so the tower's reward is worth it.

Steps 1 and 2 touch different files and can run side by side; step 3 needs step 1.
