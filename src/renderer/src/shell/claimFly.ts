import { flyLayer } from '../stage/fly';
import { reducedMotion, stageHidden } from '../stage/motion';
import { heldByResource, planClaimFlights, type RewardLine } from './claimPlan';
import type { Shell } from './shell';
import './claimFly.css';

/**
 * The quest claim animation (art controller brief 2026-11-28, option A "Arc and pop"): each
 * reward icon lifts off the quest's Claim button and flies in a curved arc to its header counter,
 * 560 ms, one after another 60 ms apart. The game state is paid at once; only the number shown in
 * the header waits for each landing (`shell.holdClaim` / `landCurrency`), and a fallback timer
 * lands every icon even if its animation never reports back, so the number always ends right.
 */

const FLIGHT_MS = 560;
const LIFT_PX = 160;
const SAMPLES = 20;

export interface ClaimBatch {
  /** Where the batch starts, in viewport px (the quest's Claim button). */
  from: { x: number; y: number };
  rewards: RewardLine[];
}

type ClaimShell = Pick<Shell, 'currencyGlyph' | 'holdClaim' | 'landCurrency'>;

/** Flies the rewards of a claim to their counters. Resources without a header counter are paid silently. */
export function playClaim(
  shell: ClaimShell,
  batches: ClaimBatch[],
  hasCounter: (id: string) => boolean,
): void {
  const skip = stageHidden() || reducedMotion();
  const planned = planClaimFlights(
    batches.map((b) => b.rewards.filter((r) => hasCounter(r.resource))),
  );
  if (planned.length === 0) return;
  for (const [id, amount] of heldByResource(planned)) shell.holdClaim(id, amount);
  planned.forEach((f) => {
    let landed = false;
    const land = (): void => {
      if (landed) return;
      landed = true;
      shell.landCurrency(f.resource, f.delta, !skip);
    };
    const glyph = shell.currencyGlyph(f.resource);
    if (skip || !glyph) {
      // reduced motion / hidden window: no flight; the counter catches up with a short fade
      window.setTimeout(land, skip ? 120 : 0);
      return;
    }
    const from = batches[f.batch]!.from;
    const end = glyph.getBoundingClientRect();
    const dx = end.left + end.width / 2 - from.x;
    const dy = end.top + end.height / 2 - from.y;
    const el = document.createElement('span');
    el.className = 'cl-fly';
    el.innerHTML = glyph.innerHTML;
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    // hidden until its take-off (the delay below); `forwards` keeps the end frame, not the first
    el.style.opacity = '0';
    flyLayer().append(el);
    // the arc lifts 160 px, less when the button sits near the top so the icon never leaves the screen
    const lift = Math.min(LIFT_PX, Math.max(40, (from.y + end.top + end.height / 2) / 2 - 24));
    const frames: Keyframe[] = [];
    for (let s = 0; s <= SAMPLES; s++) {
      const t = s / SAMPLES;
      const rise = -lift * Math.sin(Math.PI * t);
      frames.push({
        opacity: 1,
        transform: `translate(${dx * t}px, ${dy * t + rise}px) scale(${1 - 0.25 * t}) rotate(${-20 * t}deg)`,
      });
    }
    const anim = el.animate(frames, {
      delay: f.startMs,
      duration: FLIGHT_MS,
      easing: 'cubic-bezier(.45,0,.2,1)',
      fill: 'forwards',
    });
    const finish = (): void => {
      el.remove();
      land();
    };
    anim.addEventListener('finish', finish);
    anim.addEventListener('cancel', finish);
    window.setTimeout(finish, f.startMs + FLIGHT_MS + 400);
  });
}
