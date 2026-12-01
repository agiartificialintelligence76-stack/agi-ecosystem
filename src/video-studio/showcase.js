// AGI Studio, the video studio (2026-11-29): the clips the home page shows. Cut from the AGI team's own AI videos into small
// loops in public/video-studio/ by hand with ffmpeg (640 x 360, no sound, H.264, a few hundred KB each; the poster is the
// loop's first frame). They are examples of AI video, not clips made in AGI Studio: the page says so. To show your own
// Seedance 2.5 renders instead, put a short MP4 and its poster in public/video-studio/ and list them here.
// 2026-12-01, the owner ("change the three examples on the site", their folder "all examples"): three of the four are new:
// the first 5 s of AGI-1_Face_Tour_4K_clean.mp4; the whole Dreamina clip of AGI-1 swapped into a clip as anime (cropped
// to 16:9); and 28.5-33.7 s of thanos_agi_ram_parody_4K_clean.mp4 (only AGI-1 and the cube, cropped to 16:9: the parody's
// look-alikes of real people and OpenAI's logo are in other shots, not on the site).
export const HERO = { video: '/video-studio/hero.mp4', poster: '/video-studio/hero.webp', seconds: 10 };
export const REEL = [
  { video: '/video-studio/ex-face-tour.mp4', poster: '/video-studio/ex-face-tour.webp', caption: 'Photoreal face tour, filmed up close' },
  { video: '/video-studio/ex-anime.mp4', poster: '/video-studio/ex-anime.webp', caption: 'Anime character, hand-drawn look' },
  { video: '/video-studio/ex-parody.mp4', poster: '/video-studio/ex-parody.webp', caption: 'Cinematic parody, a cube crushed in one hand' },
  { video: '/video-studio/ex-swap.mp4', poster: '/video-studio/ex-swap.webp', caption: 'Anime character swapped into a clip' },
];
