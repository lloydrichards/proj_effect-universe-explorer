import { Array as Arr } from "effect";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { settleLayout, type Projection } from "./sample-layout";

export const settleMs = 420;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribe(update: () => void) {
  reduced.addEventListener("change", update);
  return () => reduced.removeEventListener("change", update);
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => reduced.matches);
}

export function useGraphPositions(
  { graph, lens, forces, clusters, preview, selected }: Projection,
  instant: boolean,
) {
  const reducedMotion = useReducedMotion();
  const split = preview ? selected : undefined;
  const { detail, weighting, projectOnly } = clusters;
  const {
    pinCore,
    corePull,
    repulsion,
    groupSpacing,
    bridgeLayout,
    bridgeSpacing,
    bridgeSprings,
    linkPull,
  } = forces;
  const target = useMemo(
    () =>
      settleLayout(
        graph,
        lens,
        {
          pinCore,
          corePull,
          repulsion,
          groupSpacing,
          bridgeLayout,
          bridgeSpacing,
          bridgeSprings,
          linkPull,
          showCoreLinks: false,
        },
        { detail, weighting, projectOnly },
        split,
      ),
    [
      graph,
      lens,
      pinCore,
      corePull,
      repulsion,
      groupSpacing,
      bridgeLayout,
      bridgeSpacing,
      bridgeSprings,
      linkPull,
      detail,
      weighting,
      projectOnly,
      split,
    ],
  );
  const [points, setPoints] = useState(target);
  const current = useRef(target);
  useLayoutEffect(() => {
    const start = current.current;
    function finish() {
      current.current = target;
      setPoints(target);
    }
    if (
      instant ||
      reducedMotion ||
      start.length !== target.length ||
      Arr.every(
        target,
        (point, i) => point.x === start[i]?.x && point.y === start[i].y,
      )
    ) {
      finish();
      return;
    }
    let frame: number;
    const time = performance.now();
    function draw(now: number) {
      const t = Math.max(0, (now - time) / settleMs);
      if (t >= 1) return finish();
      const weight = (1 - t) ** 3;
      current.current = Arr.map(target, (end, i) => {
        const origin = start[i] ?? end;
        return {
          ...end,
          x: end.x + (origin.x - end.x) * weight,
          y: end.y + (origin.y - end.y) * weight,
        };
      });
      setPoints(current.current);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [target, instant, reducedMotion]);
  return points;
}
