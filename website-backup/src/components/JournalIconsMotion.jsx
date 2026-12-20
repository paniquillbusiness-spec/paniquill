'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import SparkleNoteMotion from './SparkleNoteMotion';

/**
 * Shared reduced-motion check helper.
 */
function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Computes strokeDasharray/hidden-offset pair whose gap strictly exceeds dash length,
 * preventing SVG `stroke-linecap="round"` from rendering stray dots at offset=len.
 */
function dashSpec(len) {
  const gap = len + 24;
  return {
    array: `${len} ${gap}`,
    hidden: len + 14,
  };
}

/**
 * 1. Daily Prompts — reuses the existing SparkleNoteMotion component.
 */
export function DailyPromptsMotion({
  size = 56,
  color = '#000000',
  accentColor,
  strokeWidth = 4.2,
  playing = true,
  loop = true,
  speed = 1,
  delay = 0,
  repeatDelay = 0.45,
  randomRepeat = true,
  trigger = 'auto',
  interactive = true,
  className = '',
  ariaLabel = 'Daily Prompts animated icon',
}) {
  return (
    <SparkleNoteMotion
      size={size}
      color={color}
      starColor={accentColor || color}
      strokeWidth={strokeWidth}
      playing={playing}
      loop={loop}
      speed={speed}
      delay={delay}
      repeatDelay={repeatDelay}
      randomRepeat={randomRepeat}
      trigger={trigger}
      interactive={interactive}
      className={className}
      ariaLabel={ariaLabel}
    />
  );
}

/**
 * 2. Anxiety Worksheets — After-Effects-style animated SVG icon.
 * Elements animated independently:
 *  - Whole sheet lift & subtle tilt settle
 *  - Outer document border trim-path draw
 *  - Top-right dog-ear fold snap & mid-loop peek
 *  - 6 worksheet bars (3 rows × 2 cols) writing on & checking off in staggered wave
 */
export function AnxietyWorksheetMotion({
  size = 56,
  color = '#000000',
  accentColor,
  strokeWidth = 4.2,
  playing = true,
  loop = true,
  speed = 1,
  delay = 0,
  repeatDelay = 0.65,
  randomRepeat = true,
  trigger = 'auto',
  interactive = true,
  className = '',
  ariaLabel = 'Anxiety Worksheets animated icon',
}) {
  const svgRef = useRef(null);
  const tlRef = useRef(null);
  const restartTimerRef = useRef(null);
  const shouldPlayRef = useRef(true);
  const speedRef = useRef(speed);
  const sheetGroupRef = useRef(null);
  const outlineRef = useRef(null);
  const foldRef = useRef(null);
  const barsRef = useRef([]);

  const [hovered, setHovered] = useState(false);
  const activeAccent = accentColor || color;
  const shouldPlay = trigger === 'hover' ? hovered : playing;

  useEffect(() => {
    if (!svgRef.current) return;
    const reduced = prefersReducedMotion();
    const sheetGroup = sheetGroupRef.current;
    const outline = outlineRef.current;
    const fold = foldRef.current;
    const bars = barsRef.current.filter(Boolean);

    if (!sheetGroup || !outline || !fold || bars.length < 6) return;

    const outlineD = dashSpec(outline.getTotalLength());
    const foldD = dashSpec(fold.getTotalLength());
    const barDs = bars.map((b) => dashSpec(b.getTotalLength()));
    const startHidden = !reduced && trigger !== 'hover';

    const ctx = gsap.context(() => {
      gsap.set(sheetGroup, { x: 0, y: 0, rotation: 0, scale: 1, opacity: startHidden ? 0 : 1, svgOrigin: '32 32' });
      gsap.set(outline, {
        strokeDasharray: outlineD.array,
        strokeDashoffset: startHidden ? outlineD.hidden : 0,
      });
      gsap.set(fold, {
        strokeDasharray: foldD.array,
        strokeDashoffset: startHidden ? foldD.hidden : 0,
        opacity: startHidden ? 0 : 1,
        scale: startHidden ? 0.5 : 1,
        svgOrigin: '41 20',
      });
      bars.forEach((b, i) => {
        gsap.set(b, {
          strokeDasharray: barDs[i].array,
          strokeDashoffset: startHidden ? barDs[i].hidden : 0,
          opacity: startHidden ? 0 : 1,
          svgOrigin: i % 2 === 0 ? '22 38' : '40 38',
        });
      });

      if (reduced) return;

      const nextRandomDelay = () => repeatDelay + (randomRepeat ? 0.25 + Math.random() * 1.15 : 0);

      const tl = gsap.timeline({
        delay: trigger === 'hover' ? 0 : delay,
        repeat: 0,
        paused: !shouldPlay,
        onComplete: () => {
          if (!loop || trigger === 'hover') return;
          const wait = nextRandomDelay() / Math.max(speedRef.current, 0.1);
          restartTimerRef.current?.kill();
          restartTimerRef.current = gsap.delayedCall(wait, () => {
            restartTimerRef.current = null;
            if (shouldPlayRef.current && tlRef.current) {
              tlRef.current.restart(false);
            }
          });
        },
      });

      // Intro: page lifts into place while border draws around
      tl.fromTo(
        sheetGroup,
        { y: 5, rotation: -3, scale: 0.94, opacity: 0 },
        { y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.54, ease: 'power3.out' },
        0
      )
        .fromTo(
          outline,
          { strokeDashoffset: outlineD.hidden },
          { strokeDashoffset: 0, duration: 0.56, ease: 'power3.out' },
          0
        )
        // Dog-ear corner folds down with crisp elastic snap
        .fromTo(
          fold,
          { strokeDashoffset: foldD.hidden, scale: 0.45, opacity: 0 },
          { strokeDashoffset: 0, scale: 1, opacity: 1, duration: 0.42, ease: 'back.out(2.2)' },
          0.34
        );

      // 3 rows × 2 columns staggered handwriting reveal (row-by-row L -> R)
      bars.forEach((bar, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        const t = 0.52 + row * 0.17 + col * 0.08;
        tl.fromTo(
          bar,
          { strokeDashoffset: barDs[idx].hidden, opacity: 0 },
          { strokeDashoffset: 0, opacity: 1, duration: 0.24, ease: 'power2.out' },
          t
        );
      });

      // Mid-loop After Effects beat: subtle page float + corner curl + row rewrite wave
      tl.to(sheetGroup, { y: -1.8, duration: 0.48, ease: 'sine.inOut' }, 1.4)
        .to(sheetGroup, { y: 0, duration: 0.48, ease: 'sine.inOut' }, 1.88)
        .to(fold, { scale: 1.12, duration: 0.2, ease: 'power2.out' }, 1.52)
        .to(fold, { scale: 1, duration: 0.28, ease: 'elastic.out(1, 0.55)' }, 1.72);

      // Rewrite rows 1..3 in a crisp checklist ripple
      bars.forEach((bar, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        const wipeAt = 1.68 + row * 0.12 + col * 0.05;
        tl.to(bar, { strokeDashoffset: -barDs[idx].hidden, opacity: 0, duration: 0.18, ease: 'power2.in' }, wipeAt)
          .set(bar, { strokeDashoffset: barDs[idx].hidden }, wipeAt + 0.19)
          .to(bar, { strokeDashoffset: 0, opacity: 1, duration: 0.24, ease: 'power2.out' }, wipeAt + 0.2);
      });

      // Seamless loop outro — retract cleanly into dash gap + fade out completely
      if (loop) {
        const outroAt = 3.15;
        [...bars].reverse().forEach((bar, revIdx) => {
          const origIdx = bars.length - 1 - revIdx;
          tl.to(
            bar,
            { strokeDashoffset: barDs[origIdx].hidden, opacity: 0, duration: 0.16, ease: 'power2.in' },
            outroAt + revIdx * 0.03
          );
        });
        tl.to(fold, { strokeDashoffset: foldD.hidden, scale: 0.5, opacity: 0, duration: 0.22, ease: 'power2.in' }, outroAt + 0.12)
          .to(outline, { strokeDashoffset: outlineD.hidden, duration: 0.28, ease: 'power2.in' }, outroAt + 0.16)
          .to(sheetGroup, { opacity: 0, duration: 0.14, ease: 'power2.in' }, outroAt + 0.34);
      }

      if (trigger === 'hover') {
        tl.progress(0.42).pause();
      }
      tl.timeScale(speed);
      tlRef.current = tl;
    }, svgRef);

    return () => {
      restartTimerRef.current?.kill();
      restartTimerRef.current = null;
      tlRef.current = null;
      ctx.revert();
    };
  }, [loop, delay, repeatDelay, randomRepeat, trigger]);

  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
    speedRef.current = speed;
    const tl = tlRef.current;
    if (!tl) return;
    tl.timeScale(speed);
    if (shouldPlay) {
      if (restartTimerRef.current) {
        restartTimerRef.current.resume();
      } else if (trigger === 'hover' || tl.progress() >= 0.999) {
        tl.restart(false);
      } else {
        tl.play();
      }
    } else {
      tl.pause();
      restartTimerRef.current?.pause();
    }
  }, [shouldPlay, speed, trigger]);

  const setBarRef = (idx) => (el) => {
    barsRef.current[idx] = el;
  };

  return (
    <motion.div
      className={`inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      whileHover={interactive ? { scale: 1.07 } : undefined}
      whileTap={interactive ? { scale: 0.94 } : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 20 }}
      aria-label={ariaLabel}
      role="img"
    >
      <svg
        ref={svgRef}
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className="overflow-visible block"
      >
        <g
          ref={sheetGroupRef}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Document outer frame with dog-ear diagonal */}
          <path
            ref={outlineRef}
            d="M 41 4 H 11 A 4 4 0 0 0 7 8 V 56 A 4 4 0 0 0 11 60 H 53 A 4 4 0 0 0 57 56 V 20 L 41 4 Z"
          />
          {/* Folded top-right corner */}
          <path ref={foldRef} d="M 41 4 V 17 A 3 3 0 0 0 44 20 H 57" stroke={activeAccent} />

          {/* 3 rows × 2 columns of worksheet lines */}
          <path ref={setBarRef(0)} d="M 18 30 H 26" stroke={activeAccent} />
          <path ref={setBarRef(1)} d="M 34 30 H 46" />
          <path ref={setBarRef(2)} d="M 18 38.5 H 26" stroke={activeAccent} />
          <path ref={setBarRef(3)} d="M 34 38.5 H 46" />
          <path ref={setBarRef(4)} d="M 18 47 H 26" stroke={activeAccent} />
          <path ref={setBarRef(5)} d="M 34 47 H 46" />
        </g>
      </svg>
    </motion.div>
  );
}

/**
 * 3. Mindfulness Exercises — After-Effects-style animated meditating lotus figure.
 * Elements animated independently:
 *  - Grounded crossed lotus legs anchor first
 *  - Shoulders & torso expand smoothly on breath inhale/exhale
 *  - Left & right folded hands gently pulse in heart mudra
 *  - Head floats with subtle overlapping follow-through & serene halo breath
 */
export function MindfulnessMotion({
  size = 56,
  color = '#000000',
  accentColor,
  strokeWidth = 3.8,
  playing = true,
  loop = true,
  speed = 1,
  delay = 0,
  repeatDelay = 0.55,
  randomRepeat = true,
  trigger = 'auto',
  interactive = true,
  className = '',
  ariaLabel = 'Mindfulness Exercises animated icon',
}) {
  const svgRef = useRef(null);
  const tlRef = useRef(null);
  const restartTimerRef = useRef(null);
  const shouldPlayRef = useRef(true);
  const speedRef = useRef(speed);
  const wholeRef = useRef(null);
  const headRef = useRef(null);
  const torsoGroupRef = useRef(null);
  const torsoPathRef = useRef(null);
  const handsGroupRef = useRef(null);
  const leftHandRef = useRef(null);
  const rightHandRef = useRef(null);
  const legsGroupRef = useRef(null);
  const legsPathRef = useRef(null);
  const footLineRef = useRef(null);

  const [hovered, setHovered] = useState(false);
  const activeAccent = accentColor || color;
  const shouldPlay = trigger === 'hover' ? hovered : playing;

  useEffect(() => {
    if (!svgRef.current) return;
    const reduced = prefersReducedMotion();
    const whole = wholeRef.current;
    const head = headRef.current;
    const torsoGroup = torsoGroupRef.current;
    const torsoPath = torsoPathRef.current;
    const handsGroup = handsGroupRef.current;
    const leftHand = leftHandRef.current;
    const rightHand = rightHandRef.current;
    const legsGroup = legsGroupRef.current;
    const legsPath = legsPathRef.current;
    const footLine = footLineRef.current;

    if (
      !whole ||
      !head ||
      !torsoGroup ||
      !torsoPath ||
      !handsGroup ||
      !leftHand ||
      !rightHand ||
      !legsGroup ||
      !legsPath ||
      !footLine
    ) {
      return;
    }

    const headD = dashSpec(head.getTotalLength());
    const torsoD = dashSpec(torsoPath.getTotalLength());
    const leftHandD = dashSpec(leftHand.getTotalLength());
    const rightHandD = dashSpec(rightHand.getTotalLength());
    const legsD = dashSpec(legsPath.getTotalLength());
    const footD = dashSpec(footLine.getTotalLength());
    const startHidden = !reduced && trigger !== 'hover';

    const ctx = gsap.context(() => {
      gsap.set(whole, { y: 0, opacity: startHidden ? 0 : 1, svgOrigin: '32 34' });
      gsap.set(head, {
        strokeDasharray: headD.array,
        strokeDashoffset: startHidden ? headD.hidden : 0,
        opacity: startHidden ? 0 : 1,
        scale: startHidden ? 0.5 : 1,
        y: 0,
        svgOrigin: '32 12',
      });
      gsap.set(torsoGroup, { scaleX: 1, scaleY: 1, y: 0, opacity: startHidden ? 0 : 1, svgOrigin: '32 31' });
      gsap.set(torsoPath, {
        strokeDasharray: torsoD.array,
        strokeDashoffset: startHidden ? torsoD.hidden : 0,
      });
      gsap.set(handsGroup, { scale: startHidden ? 0.6 : 1, y: 0, opacity: startHidden ? 0 : 1, svgOrigin: '32 33' });
      gsap.set(leftHand, {
        strokeDasharray: leftHandD.array,
        strokeDashoffset: startHidden ? leftHandD.hidden : 0,
      });
      gsap.set(rightHand, {
        strokeDasharray: rightHandD.array,
        strokeDashoffset: startHidden ? rightHandD.hidden : 0,
      });
      gsap.set(legsGroup, { scaleX: 1, scaleY: 1, y: 0, opacity: startHidden ? 0 : 1, svgOrigin: '32 54' });
      gsap.set(legsPath, {
        strokeDasharray: legsD.array,
        strokeDashoffset: startHidden ? legsD.hidden : 0,
      });
      gsap.set(footLine, {
        strokeDasharray: footD.array,
        strokeDashoffset: startHidden ? footD.hidden : 0,
        opacity: startHidden ? 0 : 1,
      });

      if (reduced) return;

      const nextRandomDelay = () => repeatDelay + (randomRepeat ? 0.3 + Math.random() * 1.2 : 0);

      const tl = gsap.timeline({
        delay: trigger === 'hover' ? 0 : delay,
        repeat: 0,
        paused: !shouldPlay,
        onComplete: () => {
          if (!loop || trigger === 'hover') return;
          const wait = nextRandomDelay() / Math.max(speedRef.current, 0.1);
          restartTimerRef.current?.kill();
          restartTimerRef.current = gsap.delayedCall(wait, () => {
            restartTimerRef.current = null;
            if (shouldPlayRef.current && tlRef.current) {
              tlRef.current.restart(false);
            }
          });
        },
      });

      // 1. Grounded lotus base draws in first with soft settle
      tl.set(whole, { opacity: 1 }, 0)
        .fromTo(
          legsGroup,
          { y: 3, scaleY: 0.9, opacity: 0 },
          { y: 0, scaleY: 1, opacity: 1, duration: 0.48, ease: 'power3.out' },
          0
        )
        .fromTo(
          legsPath,
          { strokeDashoffset: legsD.hidden },
          { strokeDashoffset: 0, duration: 0.52, ease: 'power3.out' },
          0
        )
        .fromTo(
          footLine,
          { strokeDashoffset: footD.hidden, opacity: 0 },
          { strokeDashoffset: 0, opacity: 1, duration: 0.3, ease: 'power2.out' },
          0.3
        )
        // 2. Torso & shoulders rise upward
        .fromTo(
          torsoGroup,
          { opacity: 0 },
          { opacity: 1, duration: 0.2, ease: 'power1.out' },
          0.18
        )
        .fromTo(
          torsoPath,
          { strokeDashoffset: torsoD.hidden },
          { strokeDashoffset: 0, duration: 0.52, ease: 'power2.out' },
          0.18
        )
        // 3. Hands join gently at heart center
        .fromTo(
          handsGroup,
          { scale: 0.55, y: 2, opacity: 0 },
          { scale: 1, y: 0, opacity: 1, duration: 0.42, ease: 'back.out(2.1)' },
          0.42
        )
        .fromTo(
          [leftHand, rightHand],
          { strokeDashoffset: (i) => (i === 0 ? leftHandD.hidden : rightHandD.hidden) },
          { strokeDashoffset: 0, duration: 0.34, ease: 'power2.out' },
          0.42
        )
        // 4. Head pops serenely into place
        .fromTo(
          head,
          { strokeDashoffset: headD.hidden, scale: 0.55, y: 4, opacity: 0 },
          { strokeDashoffset: 0, scale: 1, y: 0, opacity: 1, duration: 0.5, ease: 'back.out(2.1)' },
          0.48
        );

      // 5. Mid-loop pranayama breath & gentle levitation cycle
      tl.to(whole, { y: -2.4, duration: 0.78, ease: 'sine.inOut' }, 1.15)
        .to(torsoGroup, { scaleX: 1.05, scaleY: 1.04, y: -1.1, duration: 0.78, ease: 'sine.inOut' }, 1.15)
        .to(handsGroup, { scale: 1.09, y: -1.5, duration: 0.72, ease: 'sine.inOut' }, 1.2)
        .to(head, { y: -2.1, scale: 1.04, duration: 0.78, ease: 'sine.inOut' }, 1.24)
        .to(whole, { y: 0, duration: 0.84, ease: 'sine.inOut' }, 2.02)
        .to(torsoGroup, { scaleX: 1, scaleY: 1, y: 0, duration: 0.84, ease: 'sine.inOut' }, 2.02)
        .to(handsGroup, { scale: 1, y: 0, duration: 0.78, ease: 'sine.inOut' }, 2.05)
        .to(head, { y: 0, scale: 1, duration: 0.84, ease: 'sine.inOut' }, 2.1);

      // 6. Seamless loop outro — retract cleanly into dash gap + full opacity zero
      if (loop) {
        const outroAt = 3.35;
        tl.to(head, { strokeDashoffset: headD.hidden, scale: 0.6, opacity: 0, duration: 0.24, ease: 'power2.in' }, outroAt)
          .to(
            [leftHand, rightHand],
            { strokeDashoffset: (i) => (i === 0 ? leftHandD.hidden : rightHandD.hidden), duration: 0.22, ease: 'power2.in' },
            outroAt + 0.05
          )
          .to(handsGroup, { opacity: 0, duration: 0.16, ease: 'power2.in' }, outroAt + 0.12)
          .to(torsoPath, { strokeDashoffset: torsoD.hidden, duration: 0.26, ease: 'power2.in' }, outroAt + 0.08)
          .to(torsoGroup, { opacity: 0, duration: 0.14, ease: 'power2.in' }, outroAt + 0.24)
          .to(footLine, { strokeDashoffset: footD.hidden, opacity: 0, duration: 0.18, ease: 'power2.in' }, outroAt + 0.1)
          .to(legsPath, { strokeDashoffset: legsD.hidden, duration: 0.26, ease: 'power2.in' }, outroAt + 0.14)
          .to(legsGroup, { opacity: 0, duration: 0.14, ease: 'power2.in' }, outroAt + 0.3)
          .to(whole, { opacity: 0, duration: 0.1, ease: 'power2.in' }, outroAt + 0.36);
      }

      if (trigger === 'hover') {
        tl.progress(0.42).pause();
      }
      tl.timeScale(speed);
      tlRef.current = tl;
    }, svgRef);

    return () => {
      restartTimerRef.current?.kill();
      restartTimerRef.current = null;
      tlRef.current = null;
      ctx.revert();
    };
  }, [loop, delay, repeatDelay, randomRepeat, trigger]);

  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
    speedRef.current = speed;
    const tl = tlRef.current;
    if (!tl) return;
    tl.timeScale(speed);
    if (shouldPlay) {
      if (restartTimerRef.current) {
        restartTimerRef.current.resume();
      } else if (trigger === 'hover' || tl.progress() >= 0.999) {
        tl.restart(false);
      } else {
        tl.play();
      }
    } else {
      tl.pause();
      restartTimerRef.current?.pause();
    }
  }, [shouldPlay, speed, trigger]);

  return (
    <motion.div
      className={`inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      whileHover={interactive ? { scale: 1.07 } : undefined}
      whileTap={interactive ? { scale: 0.94 } : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 20 }}
      aria-label={ariaLabel}
      role="img"
    >
      <svg
        ref={svgRef}
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className="overflow-visible block"
      >
        <g
          ref={wholeRef}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Head */}
          <circle ref={headRef} cx="32" cy="12" r="7" stroke={activeAccent} />

          {/* Shoulders & curved meditation arms */}
          <g ref={torsoGroupRef}>
            <path
              ref={torsoPathRef}
              d="M 21 40 H 19.5 C 14.8 40 12.6 35.4 14.6 31.1 L 17.8 24 C 19 21.6 21.4 20.2 24.1 20.2 H 39.9 C 42.6 20.2 45 21.6 46.2 24 L 49.4 31.1 C 51.4 35.4 49.2 40 44.5 40 H 43"
            />
          </g>

          {/* Joined hands in heart-center mudra */}
          <g ref={handsGroupRef} stroke={activeAccent}>
            <path ref={leftHandRef} d="M 21.5 31 L 24 35.5 H 27.6 L 32 30.8 V 38.5" />
            <path ref={rightHandRef} d="M 42.5 31 L 40 35.5 H 36.4 L 32 30.8" />
          </g>

          {/* Crossed lotus legs base */}
          <g ref={legsGroupRef}>
            <path
              ref={legsPathRef}
              d="M 21.5 40 V 42.5 L 11.2 48.6 C 7.4 50.9 8.8 57.5 13.5 57.5 H 50.5 C 55.2 57.5 56.6 50.9 52.8 48.6 L 42.5 42.5 V 40"
            />
            <path ref={footLineRef} d="M 20 51.5 L 40.5 52.8 C 43 53 43.2 57.5 40.2 57.5" />
          </g>
        </g>
      </svg>
    </motion.div>
  );
}

/**
 * 4. Reflection Pages — After-Effects-style animated stacked journal pages.
 * Elements animated independently:
 *  - Back stacked page L-bracket fans out from underneath
 *  - Front rounded page draws on with tactile card lift
 *  - 3 reflection lines write on left-to-right
 *  - Mid-loop page-turn nudge where back page peeks & lines refresh cleanly
 */
export function ReflectionPagesMotion({
  size = 56,
  color = '#000000',
  accentColor,
  strokeWidth = 4.2,
  playing = true,
  loop = true,
  speed = 1,
  delay = 0,
  repeatDelay = 0.75,
  randomRepeat = true,
  trigger = 'auto',
  interactive = true,
  className = '',
  ariaLabel = 'Reflection Pages animated icon',
}) {
  const svgRef = useRef(null);
  const tlRef = useRef(null);
  const restartTimerRef = useRef(null);
  const shouldPlayRef = useRef(true);
  const speedRef = useRef(speed);
  const backGroupRef = useRef(null);
  const backPathRef = useRef(null);
  const frontGroupRef = useRef(null);
  const frontFrameRef = useRef(null);
  const line1Ref = useRef(null);
  const line2Ref = useRef(null);
  const line3Ref = useRef(null);

  const [hovered, setHovered] = useState(false);
  const activeAccent = accentColor || color;
  const shouldPlay = trigger === 'hover' ? hovered : playing;

  useEffect(() => {
    if (!svgRef.current) return;
    const reduced = prefersReducedMotion();
    const backGroup = backGroupRef.current;
    const backPath = backPathRef.current;
    const frontGroup = frontGroupRef.current;
    const frontFrame = frontFrameRef.current;
    const line1 = line1Ref.current;
    const line2 = line2Ref.current;
    const line3 = line3Ref.current;

    if (!backGroup || !backPath || !frontGroup || !frontFrame || !line1 || !line2 || !line3) return;

    const backD = dashSpec(backPath.getTotalLength());
    const frontD = dashSpec(frontFrame.getTotalLength());
    const lines = [line1, line2, line3];
    const lineDs = lines.map((l) => dashSpec(l.getTotalLength()));
    const startHidden = !reduced && trigger !== 'hover';

    const ctx = gsap.context(() => {
      gsap.set(backGroup, {
        x: startHidden ? -6 : 0,
        y: startHidden ? -6 : 0,
        opacity: startHidden ? 0 : 1,
        svgOrigin: '38 42',
      });
      gsap.set(backPath, {
        strokeDasharray: backD.array,
        strokeDashoffset: startHidden ? backD.hidden : 0,
      });
      gsap.set(frontGroup, { x: 0, y: 0, rotation: 0, scale: 1, opacity: startHidden ? 0 : 1, svgOrigin: '28 28' });
      gsap.set(frontFrame, {
        strokeDasharray: frontD.array,
        strokeDashoffset: startHidden ? frontD.hidden : 0,
      });
      lines.forEach((l, i) => {
        gsap.set(l, {
          strokeDasharray: lineDs[i].array,
          strokeDashoffset: startHidden ? lineDs[i].hidden : 0,
          opacity: startHidden ? 0 : 1,
        });
      });

      if (reduced) return;

      const nextRandomDelay = () => repeatDelay + (randomRepeat ? 0.25 + Math.random() * 1.2 : 0);

      const tl = gsap.timeline({
        delay: trigger === 'hover' ? 0 : delay,
        repeat: 0,
        paused: !shouldPlay,
        onComplete: () => {
          if (!loop || trigger === 'hover') return;
          const wait = nextRandomDelay() / Math.max(speedRef.current, 0.1);
          restartTimerRef.current?.kill();
          restartTimerRef.current = gsap.delayedCall(wait, () => {
            restartTimerRef.current = null;
            if (shouldPlayRef.current && tlRef.current) {
              tlRef.current.restart(false);
            }
          });
        },
      });

      // 1. Front page draws in with subtle tilt settle
      tl.fromTo(
        frontGroup,
        { y: 5, rotation: -3, scale: 0.94, opacity: 0 },
        { y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.52, ease: 'power3.out' },
        0
      )
        .fromTo(
          frontFrame,
          { strokeDashoffset: frontD.hidden },
          { strokeDashoffset: 0, duration: 0.54, ease: 'power3.out' },
          0
        )
        // 2. Back page fans out from behind bottom-right
        .fromTo(
          backGroup,
          { x: -7, y: -7, opacity: 0 },
          { x: 0, y: 0, opacity: 1, duration: 0.48, ease: 'back.out(1.9)' },
          0.26
        )
        .fromTo(
          backPath,
          { strokeDashoffset: backD.hidden },
          { strokeDashoffset: 0, duration: 0.44, ease: 'power2.out' },
          0.26
        );

      // 3. Three reflection lines write on left-to-right
      lines.forEach((line, idx) => {
        tl.fromTo(
          line,
          { strokeDashoffset: lineDs[idx].hidden, opacity: 0 },
          { strokeDashoffset: 0, opacity: 1, duration: 0.26, ease: 'power2.out' },
          0.48 + idx * 0.14
        );
      });

      // 4. Mid-loop page-stack fan & reflection rewrite beat
      tl.to(frontGroup, { x: -2.4, y: -2.4, rotation: -2.2, duration: 0.34, ease: 'power2.out' }, 1.48)
        .to(backGroup, { x: 2.2, y: 2.2, duration: 0.34, ease: 'power2.out' }, 1.48)
        .to(frontGroup, { x: 0, y: 0, rotation: 0, duration: 0.46, ease: 'elastic.out(1, 0.6)' }, 1.94)
        .to(backGroup, { x: 0, y: 0, duration: 0.46, ease: 'elastic.out(1, 0.6)' }, 1.94);

      // Sweep lines out and rewrite cleanly on the turned page
      lines.forEach((line, idx) => {
        const t = 1.62 + idx * 0.08;
        tl.to(line, { strokeDashoffset: -lineDs[idx].hidden, opacity: 0, duration: 0.18, ease: 'power2.in' }, t)
          .set(line, { strokeDashoffset: lineDs[idx].hidden }, t + 0.2)
          .to(line, { strokeDashoffset: 0, opacity: 1, duration: 0.24, ease: 'power2.out' }, t + 0.22);
      });

      // 5. Seamless loop outro — retract cleanly into dash gap + full opacity zero
      if (loop) {
        const outroAt = 3.25;
        [...lines].reverse().forEach((line, rIdx) => {
          const orig = lines.length - 1 - rIdx;
          tl.to(
            line,
            { strokeDashoffset: lineDs[orig].hidden, opacity: 0, duration: 0.16, ease: 'power2.in' },
            outroAt + rIdx * 0.05
          );
        });
        tl.to(
          backGroup,
          { x: -6, y: -6, opacity: 0, duration: 0.24, ease: 'power2.in' },
          outroAt + 0.08
        )
          .to(backPath, { strokeDashoffset: backD.hidden, duration: 0.22, ease: 'power2.in' }, outroAt + 0.08)
          .to(frontFrame, { strokeDashoffset: frontD.hidden, duration: 0.28, ease: 'power2.in' }, outroAt + 0.14)
          .to(frontGroup, { opacity: 0, duration: 0.14, ease: 'power2.in' }, outroAt + 0.34);
      }

      if (trigger === 'hover') {
        tl.progress(0.42).pause();
      }
      tl.timeScale(speed);
      tlRef.current = tl;
    }, svgRef);

    return () => {
      restartTimerRef.current?.kill();
      restartTimerRef.current = null;
      tlRef.current = null;
      ctx.revert();
    };
  }, [loop, delay, repeatDelay, randomRepeat, trigger]);

  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
    speedRef.current = speed;
    const tl = tlRef.current;
    if (!tl) return;
    tl.timeScale(speed);
    if (shouldPlay) {
      if (restartTimerRef.current) {
        restartTimerRef.current.resume();
      } else if (trigger === 'hover' || tl.progress() >= 0.999) {
        tl.restart(false);
      } else {
        tl.play();
      }
    } else {
      tl.pause();
      restartTimerRef.current?.pause();
    }
  }, [shouldPlay, speed, trigger]);

  return (
    <motion.div
      className={`inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      whileHover={interactive ? { scale: 1.07 } : undefined}
      whileTap={interactive ? { scale: 0.94 } : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 20 }}
      aria-label={ariaLabel}
      role="img"
    >
      <svg
        ref={svgRef}
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        className="overflow-visible block"
      >
        {/* Back stacked page L-bracket */}
        <g
          ref={backGroupRef}
          stroke={activeAccent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path ref={backPathRef} d="M 55 21 V 50.5 A 7.5 7.5 0 0 1 47.5 58 H 17" />
        </g>

        {/* Front page + 3 reflection lines */}
        <g
          ref={frontGroupRef}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            ref={frontFrameRef}
            d="M 16.5 6 H 41.5 A 5.5 5.5 0 0 1 47 11.5 V 42.5 A 5.5 5.5 0 0 1 41.5 48 H 16.5 A 5.5 5.5 0 0 1 11 42.5 V 11.5 A 5.5 5.5 0 0 1 16.5 6 Z"
          />
          <path ref={line1Ref} d="M 20 18 H 38" stroke={activeAccent} />
          <path ref={line2Ref} d="M 20 27 H 38" />
          <path ref={line3Ref} d="M 20 36 H 38" stroke={activeAccent} />
        </g>
      </svg>
    </motion.div>
  );
}

/**
 * Unified reusable dispatcher — drop any of the 4 animated journal icons anywhere:
 *   <JournalIconMotion name="anxiety-worksheets" size={56} color="#000000" speed={1} />
 */
const ICON_MAP = {
  'daily-prompts': DailyPromptsMotion,
  'anxiety-worksheets': AnxietyWorksheetMotion,
  'mindfulness-exercises': MindfulnessMotion,
  'reflection-pages': ReflectionPagesMotion,
};

export default function JournalIconMotion({ name = 'daily-prompts', ...props }) {
  const Component = ICON_MAP[name] || DailyPromptsMotion;
  return <Component {...props} />;
}
