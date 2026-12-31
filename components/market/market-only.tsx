import type { ReactNode } from 'react';

import { MembersOnly } from '@/components/members-only';

/** Around every Marketplace screen: only signed-in students see it. */
export const MarketOnly = ({ children }: { children: ReactNode }) => (
  <MembersOnly title="Marketplace" emoji="market" heading="Buy and sell with UTA students">
    {children}
  </MembersOnly>
);
