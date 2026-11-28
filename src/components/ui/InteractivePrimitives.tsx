import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Wine } from 'lucide-react';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

/**
 * React Bits-inspired SpotlightCard: tracks cursor with zero React re-renders
 * via CSS custom properties for smooth 60fps interaction on desktop & mobile.
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  onPointerMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
      el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    }
    onPointerMove?.(e);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`spotlight-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

interface SplitRevealTextProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
}

export const SplitRevealText: React.FC<SplitRevealTextProps> = ({
  text,
  className = '',
  as = 'h1',
}) => {
  const Tag = motion[as];
  return (
    <Tag
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {text}
    </Tag>
  );
};

interface AnimatedCounterProps {
  value: number;
  formatter?: (val: number) => string;
  className?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  formatter = (v) => v.toLocaleString('id-ID'),
  className = '',
}) => {
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;
    const duration = 260;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayed(Math.round(start + (end - start) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = end;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{formatter(displayed)}</span>;
};

interface BrandAssetImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const BrandAssetImage: React.FC<BrandAssetImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel = 'ORTUKILL KEDIRI',
}) => {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  if (errored || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0810] to-[#120306] text-[#E5C07B] p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Wine className="w-8 h-8 mb-2 opacity-80" aria-hidden="true" />
        <span className="font-cinzel text-xs tracking-wider text-center">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};
