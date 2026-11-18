import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/**
 * Whether content is under the top bar, so the bar can fade in its material and
 * hairline (like macOS toolbars). A tiny store rather than React state in the shell:
 * scrolling past the edge must re-render only the bar's material, not every screen.
 */
export function createScrollEdge() {
  // Every scroll area that is off its top edge right now. A set rather than one flag,
  // so an area that goes away takes only its own report with it.
  const sources = new Set<object>();
  let scrolled = false;
  const listeners = new Set<() => void>();
  const update = () => {
    const next = sources.size > 0;
    if (next === scrolled) return;
    scrolled = next;
    for (const l of listeners) l();
  };
  return {
    get: () => scrolled,
    /** Notifies only on a change, so it's cheap to call on every scroll event. */
    report(source: object, isScrolled: boolean) {
      if (isScrolled) sources.add(source);
      else sources.delete(source);
      update();
    },
    /** A new view starts at the top: forget what the last one reported. */
    reset() {
      sources.clear();
      update();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
export type ScrollEdge = ReturnType<typeof createScrollEdge>;

export const ScrollEdgeContext = createContext<ScrollEdge>(createScrollEdge());

/**
 * An `onScroll` handler that reports the scroll edge to the top bar. Scroll events alone
 * aren't enough: a scroll area that is removed, or whose content is swapped for
 * something shorter, sends none, and the bar would keep its scrolled look over a page
 * that is at the top. So the area is measured again whenever its component renders or
 * its content changes size, and its report is dropped when it goes away.
 */
export function useScrollEdge() {
  const edge = useContext(ScrollEdgeContext);
  const [source] = useState(() => ({}));
  const area = useRef<HTMLElement | null>(null);
  const sizes = useRef<ResizeObserver | null>(null);
  const measure = useCallback(() => {
    const el = area.current;
    edge.report(source, !!el && el.isConnected && el.scrollTop > 4);
  }, [edge, source]);
  useLayoutEffect(measure);
  useEffect(
    () => () => {
      sizes.current?.disconnect();
      sizes.current = null;
      area.current = null;
      edge.report(source, false);
    },
    [edge, source],
  );
  return useCallback(
    (e: React.UIEvent<HTMLElement>) => {
      const el = e.currentTarget;
      if (area.current !== el) {
        area.current = el;
        sizes.current?.disconnect();
        sizes.current = new ResizeObserver(measure);
        sizes.current.observe(el);
        for (const child of el.children) sizes.current.observe(child);
      }
      measure();
    },
    [measure],
  );
}

/** Whether the view under the bar is scrolled off its top edge. */
export function useScrolled() {
  const edge = useContext(ScrollEdgeContext);
  return useSyncExternalStore(edge.subscribe, edge.get);
}
