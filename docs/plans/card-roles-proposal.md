# Card directions, Heirloom availability and T6: proposal

Status: proposal to pick from, nothing built. Written 2026-12-04 on the data of 0.12.0.

The user's words (2026-12-04): "i was scrolling throught the abilities/ultimates and they look all the same example all the staffs seem to heal for 72% of the damage and then do other stuff but cards dont feel much unique, i think we should do like afk arena so give some sort of direction to cards so like buffer, healer shielder and then mix them as well etc, also as of now heirlooms feel impossible to get and t6 feel almost too easy or maybe its just they dont feel unique ability wise".
Earlier (2026-11-28): "also not only supports buff so you might get combos with no supports and 2 tanks that give shields and reduciton and like 2 dps jsut dont limit ytourself too much on the roles , they are there to follow but not strictly".

Changes this would make to things already decided (each needs the user's yes):

- "One ability per weapon type at every tier" (DESIGN section 4, Cards, a chat's default, never confirmed) is replaced by any of the options in part 2.
- The Heirloom Gate shape "equal picks, no wishlist, focus or 10-pull guarantee" (section 4, a chat's default) is replaced by any option in part 3.
- Nothing here touches a rule the user set in their own words. Fixed tiers, one card per type per tier, four-card teams, no area attacks, no summons and the Mythic starter all stay.

## 1. Diagnosis

### How many different abilities there are

| Group | Cards (fighting) | Different ability shapes | What differs between two cards |
|---|---|---|---|
| Wood to Prismatic | 45 | 9 (one per weapon type) | Only the tier: each tier adds a line to the same kit. No per-card difference at all. |
| T6 | 95 | 58 | The same 9 kits, plus one effect from its element (5) and one from its side (2). The four leans change numbers only (+20% strike, 20% faster, 50% longer, +25% effect). |
| Heirloom | 49 (25 from the Gate, 24 from the arena and raid shops) | 49 | The same 9 kits, plus one extra effect each. All 49 extras are different, but each is one line on top of four or five shared ones. |

- All of it is built from about 14 effect words (Heal, Regen, Shield, Ward, Rally, Haste, Focus, Charge, Drain, Expose, Weaken, Wound, Stagger, Execute, Mark).
- The "72%" the user saw: every staff's Mend is 30% × heal power 1.6 × the tier's ultimate factor 1.5 = 72% at Prismatic, T6 and Heirloom alike (48% below). Every staff shows the same number because none has its own.
- The weapon type is the direction today: sword buffs (Rally, Haste), greatsword and spear Expose, hammer Weakens and Staggers, lance Shields, dagger feeds gauges and Wounds, scythe Executes and Drains, bow gives Focus, staff heals. So there are 9 directions and a player who owns one staff has seen every staff.
- The `role` on a card (Tank, DPS, Support) is a label and a filter. No rule reads it. Of the 45 base cards only 3 are Support.
- The four combos (Mark then strike, Wound then execute, Ward then counter, Shield then mend) are each paid off by exactly one kit, so a combo is "own that weapon type", not a team idea.

### How T6 and Heirloom differ today

- A T6 card is its type's Prismatic kit + a "trigger" line (mostly "+1 or +2 gauge to someone") + 1 element line + 1 side line. Two T6 swords of the same element and side are the same card with other names; that happens for 37 of the 95.
- An Heirloom is the T6 shape with a "chain" line and its own extra. The extra is the only truly unique thing in the game's abilities, and it reads as line five of six.

### Heirloom odds, as the game is now

- The Gate picks one of 34 Heirlooms at equal chance on every pull (25 fighting, 9 workers). 2% of pulls give the whole card; the rest give 5 to 10 shards of the picked one; 30 shards unlock it; pity at 60 pulls. No wishlist, no guarantee.
- Pulls to the first Heirloom (20 000 simulated runs): median 27, one run in ten needs 48 or more. After 8 pulls 15% have one, after 16 pulls 30%, after 32 pulls 63%.
- Heirloom Scrolls: 8 per dungeon finished on Nightmare (5 for the last boss, 3 for the top chest), then 1 per 250 boss kills and 1 per 10 endless depths. Six dungeons give 48 scrolls for the whole content. So the median first Heirloom from the Gate needs more than three dungeons finished on Nightmare, and the last sim (PR 414) only reaches the first Nightmare floor on day 8 to 9.
- Farming posts also drop shards, each to a random Heirloom among the 34: 0.8 an hour × dungeon tier × 0.25 on Normal (0.5 Hard, 1 Nightmare). Three early posts on Normal give about 19 shards a day, which is a first Heirloom around day 34; at 40 a day it is day 17.
- The same sim run on day 16: 12 Gate pulls made, 83 shards spread over 12 Heirlooms, the best one at 10 of 30, no Heirloom owned. (The sim player got no shards from posts in that run.)
- Estimate (a model, one seed behind it): the first Heirloom lands between day 20 and day 35, the player cannot choose which, and one time in four it is a logging or mining Heirloom. Until then the Heirlooms tab shows 34 bars creeping up 1 shard at a time. That is why it feels impossible.
- The shop Heirlooms (24) are paced at one every 2 to 3 arena seasons.

### Why T6 feels easy

- The starter weapon is a Mythic from the first second (the user's rule; not touched here).
- The Card Portal's pity (added after the user's 2026-11-20 "too much junk and t6 almostr never comes") gives the first pulled T6 after 34 pulls on average, never later than 60; about 2.6 T6 in the first 100 pulls, 10.5 in 300, 24 in 600.
- One sim run (logins profile, seed 1, 16 days): 96 pulls on day 1, 243 by day 7, 410 by day 16. Two pulled T6 cards on day 1 next to the starter, 5 different T6 by day 7, 10 by day 10, 13 by day 16. So the first T6 comes in the first session or two, and a new one about every day and a half after that.
- There are 111 T6 cards and they play like the Prismatic of their type with two more lines. So a T6 arrives often and changes little: it is a bigger number, not a new card. My reading is the user's second guess: the rate is fine, the cards are not unique.

## 2. Options for card directions

Eight directions are used below. A card has one main direction and may have a second (the "mix"). They are tags to build with, never a rule about who may be on a team.

| Direction | What it does | Built from |
|---|---|---|
| Healer | brings health back | Heal, Regen |
| Shielder | stops damage before it lands | Shield, Ward |
| Buffer | makes allies hit harder or faster | Rally, Haste, Focus |
| Battery | fills allies' gauges | Charge |
| Debuffer | weakens the enemy | Expose, Weaken, Mark |
| Controller | stops the enemy acting | Stagger |
| Burst | one huge hit at the right moment | Execute, payoffs |
| Sustain | keeps itself alive while it fights | Drain, self Shield |

### Option A: every card hand-made

Each of the 45 base cards gets its own kit, written one by one: the five cards of a weapon type share the basic attack and nothing else.

- **Base cards of one type:** five different cards. Staff: Wood heals one card, Bronze is a Regen healer, Silver a Shielder (Shield in place of the heal), Gold a Buffer (Rally and a small heal), Prismatic a Healer and Battery.
- **T6 and Heirloom:** every T6 gets a signature written for it; every Heirloom gets a rule of its own as its headline.
- **Combos and team bonuses:** combos are written into single cards, so each one names its partners.
- **Example, Silver Staff "Warding Staff" (Shielder, second Healer):** skill every 10 s: Shield on the lowest card, 12% of its health; ultimate: Shield on the team 15%, and any card still shielded after 5 s is healed 10%. It sets up "Shield, then mend" by itself and feeds the Prismatic lance.
- **Cost:** very large. 45 + 95 + 49 kits written and balanced one by one, the sim cannot cover them in one pass. About 12 to 15 release points over three or more releases, all on Opus or Fable because every kit is design.
- **Weak point:** a higher tier is always stronger, so the Wood and Bronze kits are thrown away within days; most of the work lands on cards nobody keeps.

### Option B: the player picks the direction

A card keeps its type's kit, and the player picks one of three stances for it on the weapon panel; the stance swaps the ultimate's effect.

- **Base cards of one type:** identical until the player sets them. Staff stances: Mender (team heal), Warder (team Shield and Ward), Herald (Rally and Haste, a small heal).
- **T6 and Heirloom:** T6 gets a fourth stance from its element; an Heirloom has its own fifth one.
- **Combos and team bonuses:** the player bends a team toward a combo by switching stances, so any four cards can try any combo.
- **Example, any staff set to Warder:** ultimate: Shield on the team 15% and Ward 8% for 5 s, no heal.
- **Cost:** medium to large. 27 stance blocks of data, but also a new save field per card (version bump, migration, test), a picker on the weapon panel, the arena AI and the sim must choose stances. About 6 to 8 points.
- **Weak point:** it does not answer the complaint. Scrolling the cards, every staff still shows the same three choices; the uniqueness is in the player's settings, not in the card. Pulling a new card is not a find.

### Option C: base cards stay, T6 and Heirlooms carry the identity

The 45 base cards keep the 9 kits (they are stepping stones the player leaves in days). All the work goes into the cards the player keeps.

- **Base cards of one type:** as today, but each tier's own number is shown so they stop reading the same.
- **T6:** each batch gives its weapon types a direction of its own, different from the base type. Dragon staff heals, Leviathan staff is a Debuffer (Weaken and Regen), Wildwood staff a Shielder; hero and villain sides lean support and attack. 95 cards become about 54 clearly different kits (9 types × 3 batches × 2 sides).
- **Heirloom:** its extra becomes a headline rule shown first on the card ("Solaris: the team never drops out of Haste"), with the shared lines under it.
- **Combos and team bonuses:** combos become batch ideas (a Leviathan team is a Weaken and Regen attrition team), next to the element bonus.
- **Example, Leviathan T6 staff, villain side "Brine Hexer" (Debuffer, second Healer):** skill every 10 s: Weaken the enemy 20% for 6 s; ultimate: heals the team 20%, and 20% more while the enemy is Weakened.
- **Cost:** medium. About 54 T6 kits and 49 Heirloom headlines, data only, no save change. About 6 points over two releases.
- **Weak point:** the first two weeks, when the player only has Wood to Prismatic, stay exactly as they are now, and that is when the user scrolled the list.

### Option D: two parts per card, weapon and direction (recommended)

Every card is two parts. Its weapon type gives the basic attack and the ultimate, as today. Its direction gives the skill (the second attack) and one passive line. Eight direction skill sets are written once and grow with tier like the kits do; every card is one weapon + one direction, and no two cards of a weapon type share a direction.

- **Base cards of one type:** five cards, five directions. Staff: Wood Healer, Bronze Sustain, Silver Shielder, Gold Buffer, Prismatic Battery. Sword: Wood Burst, Bronze Buffer, Silver Debuffer, Gold Battery, Prismatic Controller. The weapon's ultimate stays, so a staff always heals something, but what else it does changes with every card.
- **The mix:** 9 weapons × 8 directions = 72 pairs, 45 used by the base cards. A lance with Healer is a tank that mends; a dagger with Debuffer is a Mark and Wound card; two Shielder tanks and two Burst cards is a real team with no Support in it, which is what the user asked for on 2026-11-28.
- **T6:** weapon + direction + element. The side picks from two directions per element (hero leans to allies, villain to the enemy), so the 37 twin T6 cards get different directions. The T6 "trigger" line goes: the direction's passive takes its place.
- **Heirloom:** weapon + direction + its own headline rule (today's unique extra, moved to the top of the card and made bigger where it is small). An Heirloom is the only card that breaks a rule.
- **Combos:** a payoff belongs to a direction, not to one weapon. Burst pays off Mark and Wound, Healer pays off Shield, Buffer pays off Ward. Every combo then has several cards on each end.
- **Team bonuses:** a third group next to element and weapon type: two, three or four cards of one direction (two Shielders: Shields 10% bigger; two Burst: +8% damage to an enemy under half health). Small, so mixing stays as good as stacking.
- **Screens:** one direction badge on the card and the weapon panel, a filter on the Cards page in place of Tank, DPS, Support.
- **Example, Gold Staff "Herald's Staff" (staff + Buffer):** basic: steady hits, gauge fills faster (staff). Skill every 10 s (Buffer, Gold step): Rally on the team, +10% damage for 7.5 s. Passive: allies under Rally gain 1 gauge when they crit. Ultimate (staff, Gold step): Mend heals the team 48% of its heal power and Wards it 8% for 7.5 s. Next to it the Silver Staff is a Shielder and the Prismatic a Battery, so three staffs are three different cards.
- **Cost:** medium. 8 direction skill ladders and passives (data), a `direction` on each card and the table of who gets which, the schema, the direction team bonus in `synergy.ts`, the badge and filter, tests, then the one sim at the end. No save change. About 5 points for base cards and T6, 2 more for the Heirloom headlines; two releases.
- **Weak point:** a direction's skill is shared by about six base cards across weapons, so it is less unique than hand-made cards. The Heirloom headlines and the weapon's ultimate cover that.

## 3. Heirloom availability and T6

### Heirlooms

**H1. Wishlist and a sure first one.** The player marks 3 Heirlooms; half of all shards (Gate and posts) go to the marked ones. Pity 60 → 30. The first Gate 10-pull gives one whole marked Heirloom.
Pacing: the first Heirloom on the first dungeon finished on Nightmare plus 2 scrolls, about day 10 to 14, and it is one the player chose. After that about one per two Nightmare dungeons. Cost: small, 2 points, one save field.

**H2. One shard for all, spent by choice (recommended).** Posts and the Gate's shard pulls give Heirloom shards that are not tied to a card; the player spends them on the Heirloom they want on the Heirlooms tab. The Gate's 2% whole pull and pity stay as the lucky part. Unlock cost rises from 30 to about 150, stars to match, set by the sim.
Pacing: with about 19 shards a day from posts and 8 scrolls (60 shards) per Nightmare dungeon, the first chosen Heirloom around day 9 to 12, then one every 5 to 7 days, faster as Hard and Nightmare posts open. The bar on screen moves every day toward a card the player picked. Cost: medium, 3 points, save migration (shards held per card are turned into the shared pile).

**H3. A promised first Heirloom, the Gate left alone.** The first Nightmare last-floor boss pays "pick 1 of 3" fighting Heirlooms. The Gate, posts and odds stay as they are.
Pacing: first Heirloom on day 9 to 14, the second still at random around day 30 or later. Cost: small, 1 to 2 points. It fixes the first wait and nothing after it.

### T6

**T-A. Leave the rate, fix the cards (recommended).** The pity was added on the user's own complaint two weeks ago, and the count is not high: about one T6 in 35 to 40 pulls. With part 2 a pulled T6 is a new direction and element for the team. No pacing change.

**T-B. A T6 arrives asleep.** A pulled T6 plays as its weapon's Prismatic kit; its direction skill and passive open at ★2 or for Cores (the skill-opening the game already has), its element effect at ★3. Getting one stays easy; getting it whole takes weeks. Pacing: first complete T6 around the third or fourth copy, with the wishlist about 150 to 250 pulls. Cost: small, 2 points, needs part 2 first.

**T-C. Slower.** Pity 60 → 90 with the rise from 45, T6 chance × 0.6. First T6 at about 50 pulls in place of 34, about 6 by 300 pulls in place of 10.5. Cost: 1 point. I do not recommend it: it brings back "t6 almostr never comes".

## 4. Recommendation

1. **Directions: Option D**, with Option C's Heirloom headline as its last step. It is the only one that makes the base cards differ from the first hour, lets roles mix freely the way the user described, and gives combos and team bonuses several cards on each end. It needs no save change and is data the sim can balance in one pass.
2. **Heirlooms: H2.** It turns a 34-way lottery into a bar the player fills toward a card they chose, and the pace becomes a number the sim sets.
3. **T6: T-A now**, T-B only if T6 still feels cheap once the cards are unique.
4. Order: directions for base cards and T6 (5 points), then Heirloom headlines and H2 in the next release (5 points), one sim after each.

Open points for the user are in the controller's report, not here.
