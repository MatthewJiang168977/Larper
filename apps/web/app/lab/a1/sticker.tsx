"use client";
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";

/** The tweaks panel's deep-fry switch. Only photo stickers (`src`) are fried. */
export const FryContext = createContext(false);

// Low resolution plus a cruel JPEG pass, keeping the cutout's own transparency.
// The colour and contrast boost is CSS (a1.css), on top of this.
function fry(url: string, aspect: number): Promise<string> {
  const load = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  const w = 76;
  const h = Math.max(1, Math.round(w * aspect));
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  return load(url).then(async (img) => {
    const flat = canvas();
    const a = flat.getContext("2d")!;
    a.fillStyle = "#fff";
    a.fillRect(0, 0, w, h);
    a.drawImage(img, 0, 0, w, h);
    const crunched = await load(flat.toDataURL("image/jpeg", 0.08));
    const out = canvas();
    const b = out.getContext("2d")!;
    b.drawImage(crunched, 0, 0);
    b.globalCompositeOperation = "destination-in";
    b.drawImage(img, 0, 0, w, h);
    return out.toDataURL("image/png");
  });
}

type Props = {
  /** File name in /public/lab/stickers/. Swap a placeholder for a photo cutout here. */
  src?: string;
  /** A doodle in place of a photo. */
  children?: ReactNode;
  name: string;
  /** Shows when the sticker density is at least this. */
  level: 1 | 2 | 3;
  width: number;
  /** Degrees at the default tilt. */
  tilt: number;
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
};

export function Sticker({ src, children, name, level, width, tilt, ...place }: Props) {
  const [taps, setTaps] = useState(0);
  const [fried, setFried] = useState<string>();
  const [aspect, setAspect] = useState(0);
  const wantsFry = useContext(FryContext) && Boolean(src);
  const url = src ? `/lab/stickers/${src}` : undefined;

  useEffect(() => {
    if (!wantsFry || !url || !aspect) return;
    let live = true;
    fry(url, aspect).then((data) => live && setFried(data), () => {});
    return () => {
      live = false;
    };
  }, [wantsFry, url, aspect]);

  const measure = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) setAspect(img.naturalHeight / img.naturalWidth);
  };
  const wobble = taps ? "is-wobbling" : "";

  return (
    <button
      type="button"
      className={`a1-sticker ${src ? "is-photo" : "is-doodle"}`}
      data-level={level}
      data-name={name}
      tabIndex={-1}
      aria-hidden
      onClick={() => setTaps((n) => n + 1)}
      style={{ ...place, width, "--tilt": `${tilt}deg` } as CSSProperties}
    >
      {/* The key restarts the wobble on every tap. */}
      {url ? (
        // A plain img: the file is swapped by hand, and deep-fry swaps in a data URL.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={taps}
          ref={measure}
          onLoad={(e) => measure(e.currentTarget)}
          className={`${wobble} ${wantsFry && fried ? "is-fried" : ""}`}
          src={wantsFry && fried ? fried : url}
          alt=""
          draggable={false}
        />
      ) : (
        <span key={taps} className={wobble}>{children}</span>
      )}
    </button>
  );
}
