# Lab stickers

Placeholder art for `/lab/a1`, drawn for that prototype. The mascot doodles are placeholders
too; they are inline SVG in `app/lab/a1/mascot.tsx`. To swap in a photo cutout,
put a transparent PNG or WebP here and change the matching `src` in
`app/lab/a1/screens.tsx` (`<Sticker src="pigeon.svg" />` becomes `<Sticker src="pigeon.png" />`).
Trim the cutout close to its edges; the component sets the width and keeps the aspect ratio.

These files are in `public/`, so every build serves them, although the page that uses
them is dev and preview only.
