import { useCallback, useEffect, useRef, useState } from 'react';
import { useSharedValue } from 'react-native-reanimated';

import { CLASS_WIDTH, classBox } from '@/components/map/class-marker';
import { labelSize } from '@/components/map/map-labels';
import { MARKER_WIDTH, markerBox, markerPlace } from '@/components/map/map-marker';
import { pointerBox } from '@/components/map/map-pointer';
import { Settings } from '@/constants/settings';
import { BUILDINGS } from '@/lib/buildings';
import { screenAt, type Ground, type MapView, type Point, type Screen } from '@/lib/map-camera';
import { chooseLabels, labelOrder, touching, type LabelBox } from '@/lib/map-labels';
import { chooseWide, type DayStop } from '@/lib/my-schedule';
import type { Marker } from '@/lib/reports';

const ORDER = labelOrder(BUILDINGS);
const NAME_BELOW = 11;
const { chooseEveryMs, ...rules } = Settings.map.labels;

/**
 * Keeps the names and the pointer on their buildings, and the student's dot on `here`.
 * `bearing` is the way the student is going, for the arrow in place of the dot.
 * Names keep clear of the pointer on the chosen building.
 * Markers that would cover a more important one wait until the map is closer, and names keep clear of
 * markers too. Class markers are always all there: without space for the time, one shows its numbers only.
 * Call `follow` for every frame drawn.
 */
export function useMapOverlay(
  here: Ground | null,
  markers: Marker[],
  /** A shuttle's stops and buses. */
  spots: Ground[],
  /** The class buildings to mark. */
  stops: DayStop[],
  chosenId?: number,
  bearing?: number
) {
  const markerPlaces = useSharedValue<Record<number, Point>>({});
  const [shownMarkers, setShownMarkers] = useState<number[]>([]);
  const showingMarkers = useRef<LabelBox[]>([]);
  const markersRef = useRef<{ id: number; on: number; place: Ground & { y: number } }[]>([]);
  useEffect(() => {
    markersRef.current = markers.map((marker) => ({
      id: marker.id,
      on: BUILDINGS.findIndex(({ name }) => name === marker.building),
      place: markerPlace(marker),
    }));
  }, [markers]);
  const spotPlaces = useSharedValue<number[]>([]);
  const spotsRef = useRef(spots);
  useEffect(() => {
    spotsRef.current = spots;
  }, [spots]);
  const stopPlaces = useSharedValue<Record<number, Point>>({});
  const [wideStops, setWideStops] = useState<number[]>([]);
  const showingWide = useRef<number[]>([]);
  const stopsRef = useRef(stops);
  useEffect(() => {
    stopsRef.current = stops;
  }, [stops]);
  /** The class markers as drawn now, by building. */
  const stopBoxes = useRef<{ wide: LabelBox; narrow: LabelBox }[]>([]);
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
  const markersNow = useRef<LabelBox[]>([]);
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

      const stopTips: Record<number, Point> = {};
      stopBoxes.current = stopsRef.current.flatMap((stop) => {
        const tip = { x: next[stop.building * 2], y: next[stop.building * 2 + 1] };
        stopTips[stop.building] = tip;
        next[stop.building * 2 + 1] += NAME_BELOW;
        const box = (wide: boolean) => ({ id: stop.building, ...classBox(stop, tip, wide) });
        return [{ wide: box(true), narrow: box(false) }];
      });
      stopPlaces.set(stopTips);

      const tips: Record<number, Point> = {};
      const markerBoxes: LabelBox[] = [];
      for (const { id, on, place } of markersRef.current) {
        const tip = screenAt(place, view, screen);
        if (!tip) continue;
        // Beside a class marker on the same building, or it could never be seen.
        if (stopTips[on]) tip.x = Math.max(tip.x, stopTips[on].x + (CLASS_WIDTH + MARKER_WIDTH) / 2 + 2);
        tips[id] = tip;
        markerBoxes.push({ id, ...markerBox(tip) });
        // The building's own name goes just under its marker.
        if (on >= 0 && Math.abs(next[on * 2] - tip.x) < 60)
          next[on * 2 + 1] = Math.max(next[on * 2 + 1], tip.y + NAME_BELOW);
      }
      places.set(next);
      markerPlaces.set(tips);
      markersNow.current = markerBoxes;

      if (spotsRef.current.length > 0) {
        spotPlaces.set(
          spotsRef.current.flatMap((spot) => {
            const at = screenAt({ ...spot, y: 0 }, view, screen);
            return [at?.x ?? -1000, at?.y ?? -1000];
          })
        );
      }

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
        const boxesNow = stopBoxes.current;
        const wide = chooseWide(boxesNow.map((box) => box.wide), boxesNow.map((box) => box.narrow));
        const stopsNow = boxesNow.map((box, index) => (wide[index] ? box.wide : box.narrow));
        const nextWide = stopsNow.filter((_, index) => wide[index]).map(({ id }) => id);
        if (nextWide.join() !== showingWide.current.join()) {
          showingWide.current = nextWide;
          setWideStops(nextWide);
        }

        const fittingMarkers = chooseLabels(
          markersNow.current.filter((marker) => !stopsNow.some((stop) => touching(stop, marker, 0))),
          new Set(showingMarkers.current.map(({ id }) => id)),
          { most: Infinity, gap: 0 }
        );
        const sameMarkers =
          fittingMarkers.length === showingMarkers.current.length &&
          fittingMarkers.every((id) => showingMarkers.current.some((box) => box.id === id));
        showingMarkers.current = markersNow.current.filter(({ id }) => fittingMarkers.includes(id));
        if (!sameMarkers) setShownMarkers(fittingMarkers);

        const taken = [...showingMarkers.current, ...stopsNow];
        const free = boxes.current.filter((box) => !taken.some((marker) => touching(box, marker, 0)));
        // The names of class buildings come before any other.
        const isStop = ({ id }: LabelBox) => stopsNow.some((stop) => stop.id === id);
        const inOrder = [...free.filter(isStop), ...free.filter((box) => !isStop(box))];
        const first = new Set([...showing.current, ...stopsNow.map(({ id }) => id)]);
        const fitting = chooseLabels(inOrder, first, rules);
        const same =
          fitting.length === showing.current.size && fitting.every((id) => showing.current.has(id));
        if (same) return;
        showing.current = new Set(fitting);
        setShown(fitting);
      }, chooseEveryMs);
    },
    [herePlace, markerPlaces, places, spotPlaces, stopPlaces]
  );

  /** The marker under a tap, or null. */
  const markerAt = useCallback(({ x, y }: Point) => {
    const hit = markersNow.current.find(
      (box) =>
        showingMarkers.current.some(({ id }) => id === box.id) &&
        touching(box, { x, y, width: 0, height: 0 }, 2)
    );
    return hit?.id ?? null;
  }, []);

  /** The building of the class marker under a tap, or null. */
  const stopAt = useCallback(({ x, y }: Point) => {
    const hit = stopBoxes.current.find(({ wide, narrow }) =>
      touching(showingWide.current.includes(wide.id) ? wide : narrow, { x, y, width: 0, height: 0 }, 2)
    );
    return hit?.wide.id ?? null;
  }, []);

  return { places, stopPlaces, wideStops, stopAt, herePlace, spotPlaces, shown, markerPlaces, shownMarkers, markerAt, follow };
}
