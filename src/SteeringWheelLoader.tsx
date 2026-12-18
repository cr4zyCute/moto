import React, { useEffect, useRef } from 'react';
import lottie, { AnimationItem } from 'lottie-web/build/player/lottie_light';
import steeringWheelAnimation from './assets/steering-wheel-loader.json';

interface SteeringWheelLoaderProps {
  size?: number;
  label?: string;
  className?: string;
}

export const SteeringWheelLoader: React.FC<SteeringWheelLoaderProps> = ({
  size = 96,
  label = 'LOADING REEL...',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const anim: AnimationItem = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: steeringWheelAnimation,
    });
    return () => {
      anim.destroy();
    };
  }, []);

  return (
    <div className={`flex flex-col items-center justify-center gap-2 ${className}`}>
      <div
        ref={containerRef}
        style={{ width: size, height: size }}
        className="brightness-0 invert drop-shadow-[0_2px_14px_rgba(255,255,255,0.4)]"
        aria-hidden="true"
      />
      {label && (
        <span className="px-3 py-1 rounded-full bg-black/75 border border-white/15 font-space text-[9.5px] font-bold uppercase tracking-[0.18em] text-white/90">
          {label}
        </span>
      )}
    </div>
  );
};
