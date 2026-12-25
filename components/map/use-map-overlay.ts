import { useCallback, useEffect, useRef, useState } from 'react';
import { useSharedValue } from 'react-native-reanimated';

import { labelSize } from '@/components/map/map-labels';
import { pointerBox } from '@/components/map/map-pointer';
import { Settings } from '@/constants/settings';
import { BUILDINGS } from '@/lib/buildings';
import { screenAt, type Ground, type MapView, type Screen } from '@/lib/map-camera';
import { chooseLabels, labelOrder, touching, type LabelBox } from '@/lib/map-labels';

const ORDER = labelOrder(BUILDINGS);
const { chooseEveryMs, ...rules } = Settings.map.labels;

/**
 * Keeps the names and the pointer on their buildings, and the student's dot on `here`.
 * `bearing` is the way the student is going, for the arrow in place of the dot.
 * Names keep clear of the pointer on the chosen building.
 * Call `follow` for every frame drawn.
 */
export function useMapOverlay(here: Ground | null, chosenId?: number, bearing?: number) {
  const herePlace = useSharedValue<number[]>([]);
  const hereRef = useRef(here);
  useEffect(() => {
    hereRef.current = here;
  }, [here]);
  const bearingRef = useRef(bearing);
  useEffect(() => {
    bearingRef.current = bearing;
  }, [bearing]);
  const chosenRef = useRef(chosenId);
  useEffect(() => {
    chosenRef.current = chosenId;
  }, [chosenId]);
  const places = useSharedValue<number[]>([]);
  const [shown, setShown] = useState<number[]>([]);
  const showing = useRef<ReadonlySet<number>>(new Set());
  const boxes = useRef<LabelBox[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const follow = useCallback(
    (view: MapView, screen: Screen) => {
      const next: number[] = [];
      for (const {
        label_point: [x, y, z],
      } of BUILDINGS) {
        const point = screenAt({ x, y, z }, view, screen);
        next.push(point?.x ?? -1000, point?.y ?? -1000);
      }
      places.set(next);

      const me = hereRef.current && screenAt({ ...hereRef.current, y: 0 }, view, screen);
      if (me) herePlace.set([me.x, me.y, (bearingRef.current ?? 0) - view.heading]);
      else if (hereRef.current) herePlace.set([]);

      const chosen = chosenRef.current;
      const pointer =
        chosen === undefined
          ? null
          : pointerBox({ x: next[chosen * 2], y: next[chosen * 2 + 1] });
      boxes.current = ORDER.map(({ id, name }) => ({
        id,
        x: next[id * 2],
        y: next[id * 2 + 1],
        ...labelSize(name),
      })).filter(
        // Leave out names that the edge of the screen would cut.
        (b) =>
          b.x > b.width / 2 &&
          b.x < screen.width - b.width / 2 &&
          b.y > b.height / 2 &&
          b.y < screen.height - b.height / 2 &&
          (pointer === null || !touching(b, pointer, 0))
      );

      // Choosing redraws React, so do it a few times a second, and once more after the last frame.
      timer.current ??= setTimeout(() => {
        timer.current = undefined;
        const fitting = chooseLabels(boxes.current, showing.current, rules);
        const same =
          fitting.length === showing.current.size && fitting.every((id) => showing.current.has(id));
        if (same) return;
        showing.current = new Set(fitting);
        setShown(fitting);
      }, chooseEveryMs);
    },
    [herePlace, places]
  );

  return { places, herePlace, shown, follow };
}
