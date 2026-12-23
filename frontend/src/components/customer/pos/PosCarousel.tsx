'use client';

import Image from 'next/image';
import { useCallback, useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  photos: string[];
  alt: string;
  className?: string;
  sizes?: string;
}

export function PosCarousel({ photos, alt, className = '', sizes = '(max-width: 768px) 100vw, 800px' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const count = photos.length;

  const scrollTo = useCallback((index: number) => {
    ref.current?.children[index]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  }, []);

  const paused = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = () => {
      const w = el.clientWidth;
      if (w === 0) return;
      setCurrent(Math.round(el.scrollLeft / w));
    };
    el.addEventListener('scroll', handler, { passive: true });
    return () => el.removeEventListener('scroll', handler);
  }, []);

  // Autoplay: 4 s, pause on hover/touch
  useEffect(() => {
    if (count <= 1) return;
    const id = setInterval(() => {
      if (paused.current) return;
      setCurrent((c) => { const next = (c + 1) % count; scrollTo(next); return c; });
    }, 4000);
    return () => clearInterval(id);
  }, [count, scrollTo]);

  return (
    <div
      className={`group relative h-full w-full overflow-hidden ${className}`}
      onMouseEnter={() => { paused.current = true; }}
      onMouseLeave={() => { paused.current = false; }}
      onTouchStart={() => { paused.current = true; }}
      onTouchEnd={() => { paused.current = false; }}
    >
      <div ref={ref} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto">
        {photos.map((src, i) => (
          <div key={src} className="h-full w-full shrink-0 snap-start">
            <Image
              src={src}
              alt={i === 0 ? alt : `${alt} – photo ${i + 1}`}
              width={800}
              height={600}
              sizes={sizes}
              priority={i === 0}
              className="block h-full w-full object-cover"
            />
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Photo précédente"
            onClick={() => scrollTo((current - 1 + count) % count)}
            className="absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Photo suivante"
            onClick={() => scrollTo((current + 1) % count)}
            className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
            {photos.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Photo ${i + 1}`}
                onClick={() => scrollTo(i)}
                className={`h-1.5 rounded-full transition-all ${i === current ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
