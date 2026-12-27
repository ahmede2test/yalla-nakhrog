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

// PR #69: owners may also LINK a video instead of uploading a file — a
// YouTube or Vimeo page, or a direct media file hosted anywhere (any
// device/server). Only https links classify; anything else is rejected at
// save time rather than embedded blindly.
export type VideoLink =
  | {kind: 'youtube'; id: string}
  | {kind: 'vimeo'; id: string}
  | {kind: 'direct'; url: string};

const DIRECT_VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv|ogg)(?:[?#].*)?$/i;

export function extractVimeoId(url?: string | null): string | null {
  if (!url) return null;
  const match = /(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d+)/.exec(url);
  return match ? match[1] : null;
}

export function vimeoWatchUrl(id: string): string {
  return `https://vimeo.com/${id}`;
}

export function vimeoEmbedUrl(id: string): string {
  return `https://player.vimeo.com/video/${id}?title=0&byline=0&portrait=0`;
}

export function classifyVideoUrl(raw?: string | null): VideoLink | null {
  if (!raw) return null;
  const text = raw.trim();
  if (!text || text.length > 500) return null;
  const yt = extractYouTubeId(text);
  if (yt) return {kind: 'youtube', id: yt};
  let parsed: URL;
  try { parsed = new URL(text); } catch { return null; }
  if (parsed.protocol !== 'https:') return null;
  const vm = extractVimeoId(text);
  if (vm) return {kind: 'vimeo', id: vm};
  if (DIRECT_VIDEO_EXT.test(parsed.pathname)) return {kind: 'direct', url: parsed.href};
  return null;
}

// Canonical form stored on the place: YouTube/Vimeo watch pages, or the
// direct file URL untouched. Null = not an accepted video link.
export function normalizeVideoUrl(raw?: string | null): string | null {
  const link = classifyVideoUrl(raw);
  if (!link) return null;
  if (link.kind === 'youtube') return youtubeWatchUrl(link.id);
  if (link.kind === 'vimeo') return vimeoWatchUrl(link.id);
  return link.url;
}
