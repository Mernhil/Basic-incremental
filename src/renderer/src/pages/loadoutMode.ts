import type { LoadoutMode } from '../../../game';

/**
 * Which mode's loadout the Cards page should show next (DESIGN.md section 2, A loadout per mode).
 * The Raids and Arena screens ask for theirs with their Loadout button and open the Cards view; the
 * page takes the request when it opens. View state only, never saved.
 */
let wanted: LoadoutMode | null = null;

export function requestLoadoutMode(mode: LoadoutMode): void {
  wanted = mode;
}

export function takeLoadoutRequest(): LoadoutMode | null {
  const mode = wanted;
  wanted = null;
  return mode;
}
