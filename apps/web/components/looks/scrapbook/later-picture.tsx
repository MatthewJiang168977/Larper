"use client";

import { useEffect, useRef, useState } from "react";

// How far below the screen a picture may still be when it starts loading, once someone is scrolling.
// Before that, only what's on the screen loads.
const AHEAD = "300px";

/**
 * A decorative picture that isn't downloaded until someone scrolls near it. `loading="lazy"` isn't
 * enough: Chrome starts those two to three phone screens ahead, so all of them would load at once.
 * Its place is kept from the start (`style` sizes it), so nothing moves when it arrives.
 */
export function LaterPicture({ src, className, style }: { src: string; className?: string; style?: React.CSSProperties }) {
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    let watch: IntersectionObserver | undefined;
    const look = (rootMargin: string) => {
      watch?.disconnect();
      watch = new IntersectionObserver((seen) => seen.some((s) => s.isIntersecting) && setNear(true), { rootMargin });
      watch.observe(box.current!);
    };
    const ahead = () => look(AHEAD);
    if (window.scrollY > 0) ahead();
    else {
      look("0px");
      window.addEventListener("scroll", ahead, { once: true, passive: true });
    }
    return () => {
      watch?.disconnect();
      window.removeEventListener("scroll", ahead);
    };
  }, [near]);
  return (
    <span ref={box} className={className} style={style} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
      {near && <img src={src} alt="" decoding="async" draggable={false} />}
    </span>
  );
}
