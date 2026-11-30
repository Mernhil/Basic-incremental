import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/data';
import {
  buildTeam,
  collectModifiers,
  createInitialState,
  fightStage,
  secondsPerKill,
  survivalSeconds,
  loadoutPower,
  powerStanding,
  stageRecommendedPower,
  teamPower,
} from '../src/game';

const content = loadContent();

describe('recommended power (DESIGN.md Pacing in days, with walls)', () => {
  it('grows from stage to stage and from difficulty to difficulty', () => {
    const cellar = content.dungeonById.get('mossy_cellar')!;
    const first = stageRecommendedPower(content, cellar.id, 'normal', 1)!;
    const boss = stageRecommendedPower(content, cellar.id, 'normal', cellar.floors)!;
    expect(first).toBeGreaterThan(0);
    expect(boss).toBeGreaterThan(first);
    expect(stageRecommendedPower(content, cellar.id, 'hard', cellar.floors)!).toBeGreaterThan(boss);
  });

  it('rises with every dungeon boss', () => {
    const bosses = content.dungeons.map((d) =>
      stageRecommendedPower(content, d.id, 'normal', d.floors)!,
    );
    for (let i = 1; i < bosses.length; i++) expect(bosses[i]!).toBeGreaterThan(bosses[i - 1]!);
  });

  it('is null for something that is not a dungeon', () => {
    expect(stageRecommendedPower(content, 'glimmer_trial', 'normal', 1)).toBeNull();
    expect(stageRecommendedPower(content, 'nowhere', 'normal', 1)).toBeNull();
  });

  it("measures the team with the arena's power formula", () => {
    const s = createInitialState(content);
    const mods = collectModifiers(s, content);
    const id = 'mossy_cellar';
    expect(loadoutPower(s, content, id, mods)).toBeCloseTo(
      teamPower(buildTeam(s, content, mods, id)),
      6,
    );
  });

  it('colours the team against the recommendation: red below, amber near, green above', () => {
    expect(powerStanding(50, 100)).toBe('below');
    expect(powerStanding(100, 100)).toBe('near');
    expect(powerStanding(75, 100)).toBe('near');
    expect(powerStanding(150, 100)).toBe('above');
    expect(powerStanding(0, 100)).toBe('below');
    expect(powerStanding(10, 0)).toBe('above');
  });

  it('predicts the Challenge: a team far above wins a stage, far below loses it', () => {
    const s = createInitialState(content);
    const mods = collectModifiers(s, content);
    let above = 0;
    let below = 0;
    for (const d of [content.tutorialArea!, ...content.dungeons]) {
      const power = loadoutPower(s, content, d.id, mods);
      for (let floor = 1; floor <= d.floors; floor++) {
        const rec = stageRecommendedPower(content, d.id, 'normal', floor)!;
        const stage = fightStage(s, content, d.id, mods, floor, 'normal')!;
        const kill = secondsPerKill(s, content, d.id, mods, floor, 'normal')!;
        const lasts = survivalSeconds(s, content, d.id, mods, floor, 'normal')!;
        const wins = kill <= Math.min(lasts, content.combat.challenge.timerSeconds[stage.kind]);
        if (power >= rec * 2) {
          above++;
          expect(wins, `${d.id} ${floor} ${power / rec}`).toBe(true);
        } else if (power <= rec / 2) {
          below++;
          expect(wins, `${d.id} ${floor} ${power / rec}`).toBe(false);
        }
      }
    }
    expect(above).toBeGreaterThan(0);
    expect(below).toBeGreaterThan(0);
  });
});
