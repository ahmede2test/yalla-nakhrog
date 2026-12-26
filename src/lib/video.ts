// YouTube URL handling for the optional place video. Only real YouTube
// links are accepted; anything else is rejected rather than embedded blindly.
const ID_PATTERN = '[A-Za-z0-9_-]{11}';
const PATTERNS = [
  new RegExp(`youtu\\.be/(${ID_PATTERN})`),
  new RegExp(`youtube\\.com/(?:watch\\?(?:[^#]*&)?v=|embed/|shorts/|live/)(${ID_PATTERN})`),
  new RegExp(`youtube-nocookie\\.com/embed/(${ID_PATTERN})`),
];

export function extractYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  for (const pattern of PATTERNS) {
    const match = pattern.exec(url);
    if (match) return match[1];
  }
  return null;
}

export function youtubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
}
