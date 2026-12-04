import { COPY } from '../../copy';
import type { ViewPackage } from '../../table/contract';
import { createSpireView } from './spire';
import './spire.css';

/** The Spire view (DESIGN.md: Gate Heirlooms come from the Spire), opened from the dungeon map. */
export const spireViews: ViewPackage = {
  views: [
    {
      id: 'spire',
      title: COPY.view.titles.spire,
      mount: (host, ctx) => createSpireView(host, ctx),
    },
  ],
};
