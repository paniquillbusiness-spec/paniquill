'use client';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';

/**
 * Reusable After-Effects-style motion-graphic icon (GSAP Timeline + Framer Motion).
 *
 * Usage:
 *   <SparkleNoteMotion size={48} color="#003366" speed={1} loop />
 *   <SparkleNoteMotion size={32} color="#003366" starColor="#D48A3B" trigger="hover" />
 */
export default function SparkleNoteMotion({
  size = 48,
  color = '#003366',
  starColor,
  strokeWidth = 4.2,
  playing = true,
  loop = true,
  speed = 1,
  delay = 0,
  repeatDelay = 0.45,
  randomRepeat = true,
  trigger = 'auto', // 'auto' | 'hover'
  focusPart = 'all', // 'all' | 'star' | 'document' | 'sparkles'
  interactive = true,
  className = '',
  ariaLabel = 'Animated AI note icon',
}) {
  const svgRef = useRef(null);
  const tlRef = useRef(null);
  const restartTimerRef = useRef(null);
  const shouldPlayRef = useRef(true);
  const speedRef = useRef(speed);
  const docGroupRef = useRef(null);
  const docFrameRef = useRef(null);
  const line1Ref = useRef(null);
  const line2Ref = useRef(null);
  const starRef = useRef(null);
  const plusTopRef = useRef(null);
  const plusBottomRef = useRef(null);

  const [hovered, setHovered] = useState(false);
  const activeStarColor = starColor || color;
  const shouldPlay = trigger === 'hover' ? hovered : playing;

  useEffect(() => {
    if (!svgRef.current) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const docFrame = docFrameRef.current;
    const line1 = line1Ref.current;
    const line2 = line2Ref.current;
    const docGroup = docGroupRef.current;
    const star = starRef.current;
    const plusTop = plusTopRef.current;
    const plusBottom = plusBottomRef.current;

    if (!docFrame || !line1 || !line2 || !star || !plusTop || !plusBottom) return;

    const frameLen = docFrame.getTotalLength();
    const line1Len = line1.getTotalLength();
    const line2Len = line2.getTotalLength();

    const animateDoc = focusPart === 'all' || focusPart === 'document';
    const animateStar = focusPart === 'all' || focusPart === 'star';
    const animateSparkles = focusPart === 'all' || focusPart === 'sparkles';
    const startHidden = !prefersReduced && trigger !== 'hover';

    const ctx = gsap.context(() => {
      // Gap exceeds dash length so round linecaps stay completely hidden when offset
      const frameGap = frameLen + 24;
      const line1Gap = line1Len + 24;
      const line2Gap = line2Len + 24;
      const frameHidden = frameLen + 14;
      const line1Hidden = line1Len + 14;
      const line2Hidden = line2Len + 14;

      gsap.set(docGroup, { x: 0, y: 0, rotation: 0, scale: 1, opacity: animateDoc ? (startHidden ? 0 : 1) : 0.22, svgOrigin: '41 41' });
      gsap.set(docFrame, { strokeDasharray: `${frameLen} ${frameGap}`, strokeDashoffset: animateDoc && startHidden ? frameHidden : 0 });
      gsap.set(line1, { strokeDasharray: `${line1Len} ${line1Gap}`, strokeDashoffset: animateDoc && startHidden ? line1Hidden : 0, opacity: animateDoc && startHidden ? 0 : 1 });
      gsap.set(line2, { strokeDasharray: `${line2Len} ${line2Gap}`, strokeDashoffset: animateDoc && startHidden ? line2Hidden : 0, opacity: animateDoc && startHidden ? 0 : 1 });

      gsap.set(star, {
        scale: animateStar && startHidden ? 0 : 1,
        rotation: animateStar && startHidden ? -65 : 0,
        opacity: animateStar ? (startHidden ? 0 : 1) : 0.22,
        svgOrigin: '22 22',
      });
      gsap.set(plusTop, {
        scale: animateSparkles && startHidden ? 0 : 1,
        rotation: animateSparkles && startHidden ? -90 : 0,
        opacity: animateSparkles ? (startHidden ? 0 : 1) : 0.22,
        svgOrigin: '55.5 6.5',
      });
      gsap.set(plusBottom, {
        scale: animateSparkles && startHidden ? 0 : 1,
        rotation: animateSparkles && startHidden ? 90 : 0,
        opacity: animateSparkles ? (startHidden ? 0 : 1) : 0.22,
        svgOrigin: '6.5 55.5',
      });

      if (prefersReduced) return;

      const nextRandomDelay = () => repeatDelay + (randomRepeat ? 0.25 + Math.random() * 1.1 : 0);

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

      // Document layer: trim-path draw + paper settle + mid-loop rewrite
      if (animateDoc) {
        tl.fromTo(
          docGroup,
          { y: 5, rotation: -3, scale: 0.94, opacity: 0 },
          { y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.52, ease: 'power3.out' },
          0
        )
          .fromTo(docFrame, { strokeDashoffset: frameHidden }, { strokeDashoffset: 0, duration: 0.52, ease: 'power3.out' }, 0)
          .fromTo(line1, { strokeDashoffset: line1Hidden, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: 0.28, ease: 'power2.out' }, 0.3)
          .fromTo(line2, { strokeDashoffset: line2Hidden, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: 0.24, ease: 'power2.out' }, 0.44)
          .to(docGroup, { y: -1.6, duration: 0.45, ease: 'sine.inOut' }, 1.45)
          .to(docGroup, { y: 0, duration: 0.45, ease: 'sine.inOut' }, 1.9)
          .to(line1, { strokeDashoffset: -line1Hidden, opacity: 0, duration: 0.22, ease: 'power2.in' }, 1.75)
          .to(line2, { strokeDashoffset: -line2Hidden, opacity: 0, duration: 0.2, ease: 'power2.in' }, 1.84)
          .set(line1, { strokeDashoffset: line1Hidden }, 1.98)
          .set(line2, { strokeDashoffset: line2Hidden }, 2.05)
          .to(line1, { strokeDashoffset: 0, opacity: 1, duration: 0.28, ease: 'power2.out' }, 2.0)
          .to(line2, { strokeDashoffset: 0, opacity: 1, duration: 0.24, ease: 'power2.out' }, 2.12);
      }

      // Main 4-point star layer: elastic pop + breathing float + 90° snap glint
      if (animateStar) {
        tl.fromTo(
          star,
          { scale: 0, rotation: -65, opacity: 0 },
          { scale: 1, rotation: 0, opacity: 1, duration: 0.62, ease: 'back.out(2.3)' },
          animateDoc ? 0.36 : 0
        )
          .to(star, { scale: 1.07, y: -1.4, duration: 0.42, ease: 'sine.inOut' }, 1.15)
          .to(star, { scale: 1, y: 0, duration: 0.42, ease: 'sine.inOut' }, 1.57)
          .to(star, { scale: 0.86, rotation: -12, duration: 0.16, ease: 'power2.in' }, 2.12)
          .to(star, { scale: 1.14, rotation: 90, duration: 0.44, ease: 'back.out(2.1)' }, 2.28)
          .to(star, { scale: 1, duration: 0.24, ease: 'power2.out' }, 2.62);
      }

      // Secondary + sparkles layer: staggered elastic pops + twinkle bursts
      if (animateSparkles) {
        const baseT = animateDoc || animateStar ? 0.58 : 0;
        tl.fromTo(
          plusTop,
          { scale: 0, rotation: -90, opacity: 0 },
          { scale: 1, rotation: 0, opacity: 1, duration: 0.48, ease: 'back.out(2.8)' },
          baseT
        )
          .fromTo(
            plusBottom,
            { scale: 0, rotation: 90, opacity: 0 },
            { scale: 1, rotation: 0, opacity: 1, duration: 0.48, ease: 'back.out(2.8)' },
            baseT + 0.14
          )
          .to(plusTop, { scale: 1.32, rotation: 90, duration: 0.26, ease: 'power2.out' }, 1.65)
          .to(plusTop, { scale: 1, duration: 0.28, ease: 'elastic.out(1, 0.5)' }, 1.91)
          .to(plusBottom, { scale: 1.32, rotation: -90, duration: 0.26, ease: 'power2.out' }, 2.25)
          .to(plusBottom, { scale: 1, duration: 0.28, ease: 'elastic.out(1, 0.5)' }, 2.51);
      }

      // Seamless loop outro
      if (loop) {
        const outroAt = 3.05;
        if (animateSparkles) {
          tl.to([plusTop, plusBottom], { scale: 0, opacity: 0, duration: 0.24, stagger: 0.06, ease: 'power2.in' }, outroAt);
        }
        if (animateStar) {
          tl.to(star, { scale: 0, rotation: 155, opacity: 0, duration: 0.28, ease: 'back.in(1.8)' }, outroAt + 0.06);
        }
        if (animateDoc) {
          tl.to([line2, line1], { strokeDashoffset: (i) => (i === 0 ? line2Hidden : line1Hidden), opacity: 0, duration: 0.18, stagger: 0.05, ease: 'power2.in' }, outroAt + 0.05);
          tl.to(docFrame, { strokeDashoffset: frameHidden, duration: 0.28, ease: 'power2.in' }, outroAt + 0.14);
          tl.to(docGroup, { opacity: 0, duration: 0.12, ease: 'power2.in' }, outroAt + 0.34);
        }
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
  }, [loop, delay, repeatDelay, randomRepeat, focusPart, trigger]);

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
          ref={docGroupRef}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            ref={docFrameRef}
            d="M 49 22 H 50.5 A 9.5 9.5 0 0 1 60 31.5 V 50.5 A 9.5 9.5 0 0 1 50.5 60 H 31.5 A 9.5 9.5 0 0 1 22 50.5 V 49"
          />
          <path ref={line1Ref} d="M 34 37 H 51" />
          <path ref={line2Ref} d="M 34 46 H 45" />
        </g>

        <path
          ref={starRef}
          d="M 22 3 Q 23.5 20.5 42 22 Q 23.5 23.5 22 41 Q 20.5 23.5 3 22 Q 20.5 20.5 22 3 Z"
          stroke={activeStarColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />

        <g stroke={activeStarColor} strokeWidth={strokeWidth} strokeLinecap="round">
          <g ref={plusTopRef}>
            <path d="M 55.5 2 V 11" />
            <path d="M 51 6.5 H 60" />
          </g>
          <g ref={plusBottomRef}>
            <path d="M 6.5 51 V 60" />
            <path d="M 2 55.5 H 11" />
          </g>
        </g>
      </svg>
    </motion.div>
  );
}
