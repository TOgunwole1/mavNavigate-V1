import { useEffect, useEffectEvent, useState } from 'react';

import { Settings } from '@/constants/settings';
import { toCoordinate } from '@/lib/campus-coordinates';
import type { MyPosition } from '@/lib/my-position';
import { createRerouteCheck, progressAt, type Progress } from '@/lib/routes';
import { answerFor, followOnMap, isNewlyBlocked, reroute, type Trip } from '@/lib/trip';

/**
 * How far the student is along the route they're following, or null when it isn't followed.
 * Asks for a new route when they leave it, or when a crossing becomes blocked. Starting from a chosen
 * building only shows the route.
 */
export function useGuidance(trip: Trip | null, position: MyPosition): Progress | null {
  const answer = trip?.going ? answerFor(trip) : undefined;
  const route = answer?.status === 'ready' && trip?.from?.kind === 'here' ? answer.route : null;
  const at = route && position.status === 'on' ? toCoordinate(position.ground) : null;
  const progress = route && at ? progressAt(route, at) : null;

  const metersAway = position.status === 'on' ? position.metersAway : 0;

  const [offRoute] = useState(() => createRerouteCheck(Settings.route));
  const blocked = trip !== null && trip.going && isNewlyBlocked(trip);
  const building = trip?.from?.kind === 'building' ? trip.from : null;
  const check = useEffectEvent(() => {
    if (progress && at) {
      // At the door, a crossing makes no difference any more.
      const matters = blocked && progress.metersLeft >= Settings.route.arriveMeters;
      if (offRoute(progress.offMeters, Date.now(), matters)) void reroute({ kind: 'here', at, metersAway });
    } else if (building && offRoute(0, Date.now(), blocked)) void reroute(building);
  });
  const active = progress !== null;
  const checking = active || (blocked && building !== null);
  useEffect(() => {
    if (!checking) return;
    const timer = setInterval(() => check(), 1000);
    return () => clearInterval(timer);
  }, [checking]);

  useEffect(() => {
    if (active) followOnMap(metersAway);
  }, [active, metersAway]);
  return progress;
}
