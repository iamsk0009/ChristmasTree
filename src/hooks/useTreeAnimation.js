import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Smoothly animates tree group scale (height + width proportions) via GSAP
 * when Redux scale or widthScale changes.
 */
export function useTreeAnimation(groupRef, targetScale, widthScale = 1) {
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return undefined;

    const targetX = targetScale * widthScale;
    const targetY = targetScale;
    const targetZ = targetScale * widthScale;

    const ctx = gsap.context(() => {
      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
        group.scale.set(targetX * 0.92, targetY * 0.92, targetZ * 0.92);
        gsap.to(group.scale, {
          x: targetX,
          y: targetY,
          z: targetZ,
          duration: 0.85,
          ease: 'power3.out',
        });
      } else {
        gsap.to(group.scale, {
          x: targetX,
          y: targetY,
          z: targetZ,
          duration: 0.42,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
    }, groupRef);

    return () => ctx.revert();
  }, [groupRef, targetScale, widthScale]);
}
