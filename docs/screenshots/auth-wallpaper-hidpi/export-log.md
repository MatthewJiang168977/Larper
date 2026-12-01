# Sign-in wallpaper export log

Before (PR head 290b062): 10 files, WebP 1x only, quality ~0.46 plus up to 1.5px blur to fit 60,000 bytes. Total 554,176 bytes.

After: 20 stills (5 phases x phone/desktop x 1x/2x), each as AVIF with a WebP fallback, no blur.
AVIF quality ladder 60 down to a floor of 50, first that fits the budget (2x desktop 250,000, 2x phone 120,000; 1x has none). WebP fixed at 80.

| file | pixels | AVIF quality | AVIF bytes | WebP quality | WebP bytes | AVIF budget |
|---|---|---|---|---|---|---|
| dawn-desktop-2x | 2880x1800 | 56 | 245458 | 80 | 368644 | 250000 |
| dawn-desktop | 1440x900 | 60 | 113508 | 80 | 152562 | none |
| dawn-phone-2x | 780x1688 | 60 | 100626 | 80 | 117244 | 120000 |
| dawn-phone | 390x844 | 60 | 40394 | 80 | 41818 | none |
| day-desktop-2x | 2880x1800 | 54 | 244370 | 80 | 410136 | 250000 |
| day-desktop | 1440x900 | 60 | 116832 | 80 | 164248 | none |
| day-phone-2x | 780x1688 | 60 | 111092 | 80 | 129160 | 120000 |
| day-phone | 390x844 | 60 | 41462 | 80 | 45392 | none |
| dusk-desktop-2x | 2880x1800 | 52 | 246658 | 80 | 355666 | 250000 |
| dusk-desktop | 1440x900 | 60 | 122563 | 80 | 127326 | none |
| dusk-phone-2x | 780x1688 | 60 | 115669 | 80 | 124356 | 120000 |
| dusk-phone | 390x844 | 60 | 40518 | 80 | 38804 | none |
| golden-desktop-2x | 2880x1800 | 52 | 248372 | 80 | 410272 | 250000 |
| golden-desktop | 1440x900 | 60 | 130976 | 80 | 167272 | none |
| golden-phone-2x | 780x1688 | 60 | 116517 | 80 | 130240 | 120000 |
| golden-phone | 390x844 | 60 | 46350 | 80 | 44554 | none |
| night-desktop-2x | 2880x1800 | 60 | 207509 | 80 | 223396 | 250000 |
| night-desktop | 1440x900 | 60 | 92488 | 80 | 86860 | none |
| night-phone-2x | 780x1688 | 60 | 98815 | 80 | 107164 | 120000 |
| night-phone | 390x844 | 60 | 36067 | 80 | 34444 | none |
| **total (20 files each)** | | | **2516244** | | **3279558** | |
