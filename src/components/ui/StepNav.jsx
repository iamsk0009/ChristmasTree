import { Gift, Share2, Sparkles, Star, TreePine } from 'lucide-react';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectActiveStep,
  setActiveStep,
} from '../../features/configurator/configuratorSlice';

const STEPS = [
  { id: 1, label: 'Create', Icon: TreePine },
  { id: 2, label: 'Theme', Icon: Sparkles },
  { id: 3, label: 'Topper', Icon: Star },
  { id: 4, label: 'Decorate', Icon: Gift },
  { id: 5, label: 'Preview', Icon: Share2 },
];

export default function StepNav() {
  const dispatch = useAppDispatch();
  const activeStep = useAppSelector(selectActiveStep);
  const indicatorRef = useRef(null);

  // Slide the gold indicator bar under the active step
  useEffect(() => {
    if (!indicatorRef.current) return;
    gsap.to(indicatorRef.current, {
      left: `${(activeStep - 1) * 20}%`,
      duration: 0.42,
      ease: 'power3.inOut',
    });
  }, [activeStep]);

  return (
    <nav className="relative shrink-0 border-b border-[var(--ct-gold-border)]">
      {/* Animated gold indicator */}
      <div
        ref={indicatorRef}
        className="pointer-events-none absolute bottom-0 h-[2px] w-[20%] bg-gradient-to-r from-[#C9A227]/60 to-[#C9A227]"
        style={{ left: '0%' }}
      />

      <div className="flex">
        {STEPS.map(({ id, label, Icon }) => {
          const active = activeStep === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => dispatch(setActiveStep(id))}
              className={`
                group flex flex-1 flex-col items-center gap-1 py-3
                transition-colors duration-200
                ${active ? 'text-[#C9A227]' : 'text-[#FAF7F0]/28 hover:text-[#FAF7F0]/55'}
              `}
            >
              {/* Step number */}
              <span
                className={`
                  text-[8px] font-bold leading-none
                  ${active ? 'text-[#C9A227]' : 'text-[#FAF7F0]/18'}
                `}
              >
                {String(id).padStart(2, '0')}
              </span>

              {/* Icon */}
              <Icon
                className={`h-[15px] w-[15px] transition-transform duration-200 ${
                  active ? 'scale-110' : 'group-hover:scale-105'
                }`}
              />

              {/* Label */}
              <span className="text-[8.5px] font-medium tracking-[0.08em] uppercase leading-none">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
