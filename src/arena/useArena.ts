import { useCallback, useEffect, useRef, useState } from 'react';
import { ArenaWorld, ArenaSnapshot, ArenaOptions, Style } from './world';
import { playFx } from '../feedback';

const TICK_MS = 40; // ~25 updates per second

/**
 * Runs the Arena simulation on a timer and exposes controls.
 * `restart()` builds a fresh world (used for "Play again").
 */
export function useArena(style: Style, playerName: string, options: ArenaOptions = {}) {
  const worldRef = useRef<ArenaWorld | null>(null);
  const [snap, setSnap] = useState<ArenaSnapshot | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const world = new ArenaWorld(style, playerName, options);
    worldRef.current = world;
    setSnap(world.snapshot());

    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = (now - last) / 1000;
      last = now;
      world.step(dt);
      world.drainFx().forEach(playFx);
      setSnap(world.snapshot());
      if (world.over) clearInterval(timer);
    }, TICK_MS);

    return () => clearInterval(timer);
    // `run` changes only when the player restarts; style/name are fixed per run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const aim = useCallback((angle: number) => {
    worldRef.current?.setTarget(angle);
  }, []);

  const setBoost = useCallback((on: boolean) => {
    worldRef.current?.setBoost(on);
  }, []);

  const togglePause = useCallback(() => {
    worldRef.current?.togglePause();
    const w = worldRef.current;
    if (w) setSnap(w.snapshot());
  }, []);

  const restart = useCallback(() => setRun((r) => r + 1), []);

  return { snap, aim, setBoost, togglePause, restart };
}
