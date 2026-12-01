// AGI Studio, the video studio (2026-11-29): the clips the home page shows. Cut from the AGI team's own AI videos into small
// loops in public/video-studio/ by hand with ffmpeg (640 x 360, no sound, H.264, a few hundred KB each; the poster is the
// loop's first frame). They are examples of AI video, not clips made in AGI Studio: the page says so. To show your own
// Seedance 2.5 renders instead, put a short MP4 and its poster in public/video-studio/ and list them here.
// 2026-12-01, the owner ("change the three examples on the site", their folder "all examples"): three of the four are new:
// the first 5 s of AGI-1_Face_Tour_4K_clean.mp4; the whole Dreamina clip of AGI-1 swapped into a clip as anime (cropped
// to 16:9); and 28.5-33.7 s of thanos_agi_ram_parody_4K_clean.mp4 (only AGI-1 and the cube, cropped to 16:9: the parody's
// look-alikes of real people and OpenAI's logo are in other shots, not on the site).
// The hero (2026-12-01, the owner: "did you change this also like u did with that if not match it"): a 10 s reel of the same
// three videos (the face tour's wave 0-3 s, the parody's cube 29.5-33.7 s, the swap's hearts and wave 3-6 s), cut twice from
// the originals: wide (2.39:1, 1440 x 602) for the frame above 900 px, and tall (4:5, 720 x 900) for a phone's frame, each
// subject centred in its own cut; the poster is its first frame.
export const HERO = {
  video: '/video-studio/hero-reel.mp4', poster: '/video-studio/hero-reel.webp',
  tall: { video: '/video-studio/hero-reel-tall.mp4', poster: '/video-studio/hero-reel-tall.webp' },
  seconds: 10,
};
export const REEL = [
  { video: '/video-studio/ex-face-tour.mp4', poster: '/video-studio/ex-face-tour.webp', caption: 'Photoreal face tour, filmed up close' },
  { video: '/video-studio/ex-anime.mp4', poster: '/video-studio/ex-anime.webp', caption: 'Anime character, hand-drawn look' },
  { video: '/video-studio/ex-parody.mp4', poster: '/video-studio/ex-parody.webp', caption: 'Cinematic parody, a cube crushed in one hand' },
  { video: '/video-studio/ex-swap.mp4', poster: '/video-studio/ex-swap.webp', caption: 'Anime character swapped into a clip' },
];
