import { useEffect, useId, useState } from "react";
import { motion, useAnimate } from "motion/react";
import { cn } from "cn";

import body from "@/assets/mascot-body.webp";
import sprout from "@/assets/mascot-sprout.webp";
import { useAssistantName } from "@/lib/queries";

/** The same 100×100 stage as the iPhone canvas and icons/source/mascot.svg.
 * The wool and sprout are separate cutouts. All facial features are drawn live. */
export type AvatarMood = "idle" | "thinking" | "happy" | "listening" | "sleepy";

type Point = { x: number; y: number };

const EYES_X = [38, 62];
const EYES_Y = 55;

// Every eye shape has the same two curves, so they morph into each other. Drawn around
// the eye's centre.
const EYE = {
  open: "M -5 0 C -5 -9 5 -9 5 0 C 5 9 -5 9 -5 0 Z",
  wide: "M -5.8 0 C -5.8 -10.4 5.8 -10.4 5.8 0 C 5.8 10.4 -5.8 10.4 -5.8 0 Z",
  // Nearly shut: a soft downward crescent.
  sleepy: "M -5.6 1.4 C -3 3.4 3 3.4 5.6 1.4 C 5.6 8.8 -5.6 8.8 -5.6 1.4 Z",
};

// Mouths share one curve too. Drawn around (50, 66).
const MOUTH = {
  smile: "M -4.4 -0.6 Q 0 3.8 4.4 -0.6",
  grin: "M -5.3 -1.3 Q 0 6 5.3 -1.3",
  hmm: "M -2.4 1.3 Q 0 1.1 2.6 0.2",
  soft: "M -3 0.2 Q 0 2.8 3 0.2",
  tiny: "M -2.4 0.8 Q 0 2.4 2.4 0.8",
};

type Pose = {
  eye: keyof typeof EYE;
  mouth: keyof typeof MOUTH;
  /** Where the face looks, before glances. */
  face: Point;
  tilt: number;
  /** The sprout's lean, in degrees. */
  leaf: number;
  blush: number;
  /** Seconds per breath. */
  breath: number;
  /** Seconds between blinks, [min, max]; null: no blinking. */
  blinks: [number, number] | null;
};

const POSES: Record<AvatarMood, Pose> = {
  idle: {
    eye: "open",
    mouth: "smile",
    face: { x: 0, y: 0 },
    tilt: 0,
    leaf: 0,
    blush: 0.96,
    breath: 4.2,
    blinks: [2.4, 6],
  },
  thinking: {
    eye: "open",
    mouth: "hmm",
    face: { x: 2.2, y: -3 },
    tilt: -4,
    leaf: 12,
    blush: 0.78,
    breath: 3.2,
    blinks: [2, 4.5],
  },
  happy: {
    eye: "open",
    mouth: "grin",
    face: { x: 0, y: -1 },
    tilt: 0,
    leaf: 0,
    blush: 1,
    breath: 3,
    blinks: [2.4, 5],
  },
  listening: {
    eye: "wide",
    mouth: "soft",
    face: { x: 0, y: 1.2 },
    tilt: 0,
    leaf: -10,
    blush: 0.9,
    breath: 3.6,
    blinks: [3.5, 8],
  },
  sleepy: {
    eye: "sleepy",
    mouth: "tiny",
    face: { x: 0, y: 1.6 },
    tilt: 2,
    leaf: -19,
    blush: 0.55,
    breath: 6,
    blinks: null,
  },
};

const SPRING = { type: "spring", stiffness: 420, damping: 38 } as const;
const SOFT_SPRING = { type: "spring", stiffness: 380, damping: 34 } as const;
const INSTANT = { duration: 0 } as const;

const between = ([min, max]: [number, number]) => (min + Math.random() * (max - min)) * 1000;

export function AssistantAvatar({
  size = 64,
  mood = "idle",
  decorative = false,
  label,
  className,
}: {
  /** Width and height in pixels. Tiny faces get bolder features. */
  size?: number;
  mood?: AvatarMood;
  /** Hidden from assistive technology when it only decorates something already named. */
  decorative?: boolean;
  /** Accessible name; defaults to the assistant's name. */
  label?: string;
  className?: string;
}) {
  const name = useAssistantName();
  const id = useSvgId();
  const pose = POSES[mood];
  const small = size < 40;
  const [scope, animate] = useAnimate<SVGSVGElement>();
  const awake = useAwake(scope);
  const [glance, setGlance] = useState<Point>({ x: 0, y: 0 });

  // Blinks at uneven intervals, sometimes twice in a row.
  useEffect(() => {
    if (!awake || !pose.blinks) return;
    const range = pose.blinks;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const blink = async () => {
      const times = Math.random() < 0.22 ? 2 : 1;
      for (let i = 0; i < times; i++) {
        if (stopped) return;
        await animate("[data-eyes]", { scaleY: 0.1 }, { duration: 0.075, ease: "easeIn" });
        if (stopped) return;
        await animate("[data-eyes]", { scaleY: 1 }, { duration: 0.13, ease: "easeOut" });
      }
      if (!stopped) timer = setTimeout(blink, between(range));
    };
    timer = setTimeout(blink, between(range));
    return () => {
      stopped = true;
      clearTimeout(timer);
      if (scope.current) animate("[data-eyes]", { scaleY: 1 }, INSTANT);
    };
  }, [awake, mood, pose.blinks, animate, scope]);

  // Now and then a small look around; while thinking, the eyes wander up and aside.
  useEffect(() => {
    setGlance({ x: 0, y: 0 });
    if (!awake || mood === "happy" || mood === "sleepy") return;
    let timer: ReturnType<typeof setTimeout>;
    let side = 1;
    const look = () => {
      if (mood === "thinking") {
        side = -side;
        setGlance({ x: side > 0 ? 0 : -4, y: Math.random() * 0.8 });
        timer = setTimeout(look, between([1.6, 2.8]));
      } else if (Math.random() < 0.5) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        setGlance({ x: dir * (1.6 + Math.random() * 1.2), y: Math.random() * 1.6 - 0.8 });
        timer = setTimeout(() => {
          setGlance({ x: 0, y: 0 });
          timer = setTimeout(look, between([5, 11]));
        }, between([1.1, 2.2]));
      } else {
        timer = setTimeout(look, between([5, 11]));
      }
    };
    timer = setTimeout(look, between(mood === "thinking" ? [0.8, 1.2] : [3, 7]));
    return () => clearTimeout(timer);
  }, [awake, mood]);

  const t = awake ? SPRING : INSTANT;
  const soft = awake ? SOFT_SPRING : INSTANT;
  const face = { x: pose.face.x + glance.x, y: pose.face.y + glance.y };

  return (
    <svg
      ref={scope}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn(
        "assistant-avatar shrink-0 overflow-visible select-none",
        !awake && "aa-paused",
        mood === "happy" && "aa-happy",
        className,
      )}
      style={{ ["--aa-breath" as string]: `${pose.breath}s` }}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label ?? name })}
    >
      <defs>
        <radialGradient id={`${id}-shadow`}>
          <stop stopColor="#383007" stopOpacity=".32" />
          <stop offset="1" stopColor="#383007" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-blush`}>
          <stop offset=".25" stopColor="#ff7990" />
          <stop offset=".6" stopColor="#ff858d" stopOpacity=".75" />
          <stop offset="1" stopColor="#ff9991" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-glass`} cx=".33" cy=".35" r=".7">
          <stop stopColor="#444048" />
          <stop offset=".68" stopColor="#201e20" />
          <stop offset="1" stopColor="#100d09" />
        </radialGradient>
      </defs>

      <g className="aa-shadow">
        <ellipse className="aa-contact" cx="50" cy="92" rx="38" ry="6" fill={`url(#${id}-shadow)`} />
      </g>

      <g className="aa-hop">
        <motion.g
          initial={false}
          animate={{ rotate: pose.tilt }}
          transition={soft}
          style={{ originX: 0.5, originY: 0.66 }}
        >
          <g className="aa-breath">
            <motion.g
              initial={false}
              animate={{ rotate: pose.leaf }}
              transition={awake ? { type: "spring", stiffness: 185, damping: 12 } : INSTANT}
              style={{ originX: 0.545, originY: 0.92 }}
            >
              <g className="aa-leaf">
                <image className="aa-tip" href={sprout} x="27" y="2" width="44" height="24" preserveAspectRatio="none" />
              </g>
            </motion.g>
            <image href={body} x="6" y="21" width="88" height="74" preserveAspectRatio="none" />

            <motion.g initial={false} animate={face} transition={soft}>
              <motion.g initial={false} animate={{ opacity: pose.blush }} transition={t}>
                {[27, 73].map((cx) => (
                  <ellipse key={cx} cx={cx} cy="63.5" rx="8.5" ry="6.8" fill={`url(#${id}-blush)`} />
                ))}
              </motion.g>
              <motion.g data-eyes style={{ originX: 0.5, originY: 0.5 }}>
                {EYES_X.map((cx) => (
                  <g key={cx} transform={`translate(${cx} ${EYES_Y})${small ? " scale(1.22)" : ""}`}>
                    {pose.eye !== "sleepy" && (
                      <ellipse cy=".45" rx="8" ry="10" fill={`url(#${id}-shadow)`} />
                    )}
                    <motion.path
                      initial={false}
                      animate={{ d: EYE[pose.eye] }}
                      transition={t}
                      fill={`url(#${id}-glass)`}
                      stroke="#171207"
                      strokeWidth=".7"
                      strokeLinejoin="round"
                    />
                    <motion.circle
                      initial={false}
                      cx="1.8"
                      cy="-3"
                      r="1.95"
                      fill="#fffefa"
                      animate={{ opacity: pose.eye === "sleepy" ? 0 : 0.94 }}
                      transition={t}
                    />
                  </g>
                ))}
              </motion.g>
              <g transform="translate(50 66)">
                <motion.path
                  initial={false}
                  animate={{ d: MOUTH[pose.mouth] }}
                  transition={t}
                  fill="none"
                  stroke="#171207"
                  strokeWidth={small ? 3.2 : 2.1}
                  strokeLinecap="round"
                />
              </g>
            </motion.g>
          </g>
        </motion.g>
      </g>
    </svg>
  );
}

/** The favicon is also the resting pose inside LogoMark. */
export function AssistantGlyph({ className }: { className?: string }) {
  return <img src="/favicon.png" className={className} alt="" draggable={false} />;
}

/** A per-instance prefix for gradient ids, safe inside url(#…). */
function useSvgId() {
  return "aa" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
}

/** True while the element is on screen and motion is allowed. */
function useAwake(ref: React.RefObject<Element | null>) {
  const [motionQuery] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)"));
  const [reduced, setReduced] = useState(motionQuery.matches);
  useEffect(() => {
    const update = () => setReduced(motionQuery.matches);
    motionQuery.addEventListener("change", update);
    return () => motionQuery.removeEventListener("change", update);
  }, [motionQuery]);
  const [onScreen, setOnScreen] = useState(true);
  const [visible, setVisible] = useState(() => typeof document === "undefined" || !document.hidden);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return onScreen && visible && !reduced;
}
