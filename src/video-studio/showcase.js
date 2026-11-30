// AGI Studio, the video studio (2026-11-29): the clips the home page shows. Cut from the AGI team's own AI videos (the memes
// library, public/memes/videos/) into small loops in public/video-studio/ by hand with ffmpeg (no sound, H.264, a few hundred
// KB each). They are examples of AI video, not clips made in AGI Studio: the page says so. To show your own Seedance 2.5
// renders instead, put a short MP4 and its poster in public/video-studio/ and list them here.
export const HERO = { video: '/video-studio/hero.mp4', poster: '/video-studio/hero.webp', seconds: 10 };
export const REEL = [
  { video: '/video-studio/ex-portrait.mp4', poster: '/video-studio/ex-portrait.webp', caption: 'Photoreal portrait on a subway platform' },
  { video: '/video-studio/ex-anime.mp4', poster: '/video-studio/ex-anime.webp', caption: 'Anime character, hand-drawn look' },
  { video: '/video-studio/ex-scifi.mp4', poster: '/video-studio/ex-scifi.webp', caption: 'Flying car over a city in fog' },
  { video: '/video-studio/ex-city.mp4', poster: '/video-studio/ex-city.webp', caption: 'Glass headquarters at night, after rain' },
];
