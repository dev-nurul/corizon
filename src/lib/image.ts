/**
 * Returns an optimised URL for a news image at the requested width.
 * - Cloudinary: injects f_auto,q_auto,w_X (WebP/AVIF negotiated automatically)
 * - Unsplash: sets w / auto=format
 * GIFs are left untouched by default so animated creatives keep animating.
 */
export function img(url: string | undefined | null, width = 800, opts: { keepGif?: boolean } = {}): string {
  if (!url) return '';
  const keepGif = opts.keepGif ?? false;
  if (keepGif && /\.gif(\?|$)/i.test(url)) return url;
  try {
    if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
      // Avoid double-transforming if a transform is already present.
      return url.replace(/\/upload\/(?:[a-z]_[^/]+\/)?/, `/upload/f_auto,q_auto,c_limit,w_${width}/`);
    }
    if (url.includes('images.unsplash.com')) {
      const u = new URL(url);
      u.searchParams.set('w', String(width));
      u.searchParams.set('auto', 'format');
      u.searchParams.set('q', '75');
      return u.toString();
    }
  } catch {
    /* fall through */
  }
  return url;
}

export function srcSet(url: string | undefined | null, widths: number[] = [320, 480, 640, 960, 1280]): string | undefined {
  if (!url) return undefined;
  if (!url.includes('res.cloudinary.com') && !url.includes('images.unsplash.com')) return undefined;
  return widths.map((w) => `${img(url, w)} ${w}w`).join(', ');
}

export function youtubeId(url: string | undefined | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export function videoThumb(article: { imageUrl?: string; videoUrl?: string }): string {
  if (article.imageUrl) return article.imageUrl;
  const id = youtubeId(article.videoUrl);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
}

export const PLACEHOLDER_IMG = '/placeholder-news.svg';
