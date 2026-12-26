import { useEffect, useEffectEvent, useState } from 'react';

import { Settings } from '@/constants/settings';
import { toCoordinate } from '@/lib/campus-coordinates';
import type { MyPosition } from '@/lib/my-position';
import { createRerouteCheck, progressAt, type Progress } from '@/lib/routes';
import { answerFor, followOnMap, reroute, type Trip } from '@/lib/trip';

/**
 * How far the student is along the route they're following, or null when it isn't followed.
 * Asks for a new route when they leave it. Starting from a chosen building only shows the route.
 */
export function useGuidance(trip: Trip | null, position: MyPosition): Progress | null {
  const answer = trip?.going ? answerFor(trip) : undefined;
  const route = answer?.status === 'ready' && trip?.from?.kind === 'here' ? answer.route : null;
  const at = route && position.status === 'on' ? toCoordinate(position.ground) : null;
  const progress = route && at ? progressAt(route, at) : null;

  const metersAway = position.status === 'on' ? position.metersAway : 0;

  const [offRoute] = useState(() => createRerouteCheck(Settings.route));
  const check = useEffectEvent(() => {
    if (progress && at && offRoute(progress.offMeters, Date.now())) void reroute(at, metersAway);
  });
  const active = progress !== null;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => check(), 1000);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (active) followOnMap(metersAway);
  }, [active, metersAway]);
  return progress;
}
