// Home hero background video: trims a few frames off both ends of the clip (they
// contain a camera jolt) and loops seamlessly between those points. It also pauses
// while scrolled out of view or in a background tab (saves battery on phones), and
// stays on its first frame for visitors who prefer reduced motion.

const FRAME_RATE = 30;
const SKIP_START_FRAMES = 9;
const SKIP_END_FRAMES = 12;

export function initHeroVideo(video: HTMLVideoElement) {
  const startTime = SKIP_START_FRAMES / FRAME_RATE;
  const endOffset = SKIP_END_FRAMES / FRAME_RATE;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const toStart = () => { video.currentTime = startTime; };

  // Hero.astro keeps the video invisible (poster image underneath) until frames really play
  const shown = () => video.classList.add('is-playing');
  video.addEventListener('playing', shown);
  if (!video.paused && video.readyState >= 3) shown();
  if (video.readyState >= 1) toStart();
  else video.addEventListener('loadedmetadata', toStart, { once: true });

  if (reduceMotion) {
    video.removeAttribute('autoplay');
    video.pause();
    video.removeEventListener('playing', shown); // the poster image stays
    return;
  }

  const pastEnd = (t: number) => video.duration && t >= video.duration - endOffset;

  // Per-frame check where supported (accurate loop point); `timeupdate` only fires
  // ~4×/s, which lets a few of the trimmed frames slip through.
  if (typeof video.requestVideoFrameCallback === 'function') {
    const onFrame = (_now: number, meta: { mediaTime: number }) => {
      if (pastEnd(meta.mediaTime)) toStart();
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  } else {
    video.addEventListener('timeupdate', () => { if (pastEnd(video.currentTime)) toStart(); });
  }

  // Only play while the hero is on screen and the tab is visible
  let onScreen = true;
  const sync = () => {
    if (onScreen && !document.hidden) video.play().catch(() => { /* autoplay blocked (e.g. iOS Low Power Mode): the poster stays */ });
    else video.pause();
  };
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }).observe(video);
  document.addEventListener('visibilitychange', sync);

  // iOS Low Power Mode (and some iPad settings) block autoplay even for muted video; Safari then
  // offers its own play button (hidden in Hero.astro). Start the video on the visitor's first
  // touch/click anywhere instead — play() is allowed inside a user gesture.
  const kick = () => {
    if (video.paused && onScreen && !document.hidden) video.play().catch(() => {});
    if (!video.paused) ['touchend', 'click', 'keydown'].forEach((t) => document.removeEventListener(t, kick));
  };
  ['touchend', 'click', 'keydown'].forEach((t) => document.addEventListener(t, kick, { passive: true }));
}

const hero = document.getElementById('heroVideo');
if (hero instanceof HTMLVideoElement) initHeroVideo(hero);
