import { img, youtubeId } from './image';

/**
 * Minimal, escape-first Markdown renderer for article bodies.
 * Everything is HTML-escaped before formatting is applied, so editor input
 * can never inject script. Supported:
 *   # / ## / ### headings, **bold**, *italic*, [link](url), > quote,
 *   - / * / 1. lists, ![caption](url "credit") images, a bare YouTube or
 *   Facebook-video URL on its own line → embedded player, --- rule.
 */

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url: string): string {
  const u = url.trim();
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(u)) return u;
  return '#';
}

function inline(text: string): string {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
    const href = safeUrl(url.replace(/&amp;/g, '&'));
    const ext = /^https?:/i.test(href);
    return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}

export interface RenderedBody {
  /** HTML blocks; callers can inject ads between them. */
  blocks: string[];
}

export function renderMarkdown(src: string, title?: string): RenderedBody {
  const lines = (src || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let quote: string[] = [];

  const flushPara = () => {
    if (para.length) blocks.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) {
      const tag = list.ordered ? 'ol' : 'ul';
      blocks.push(`<${tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${tag}>`);
    }
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) blocks.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`);
    quote = [];
  };
  const flushAll = () => {
    flushPara();
    flushList();
    flushQuote();
  };

  let first = true;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushAll();
      continue;
    }
    // Drop a leading H1 that just repeats the headline (legacy content did this).
    if (first && /^#\s+/.test(line)) {
      first = false;
      const h = line.replace(/^#\s+/, '').trim();
      if (!title || h === title.trim()) continue;
    }
    first = false;

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushAll();
      const level = Math.min(4, Math.max(2, h[1].length + 1));
      blocks.push(`<h${level}>${inline(h[2])}</h${level}>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line)) {
      flushAll();
      blocks.push('<hr />');
      continue;
    }
    const im = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (im) {
      flushAll();
      const url = safeUrl(im[2]);
      const cap = im[1] ? esc(im[1]) : '';
      const credit = im[3] ? esc(im[3]) : '';
      blocks.push(
        `<figure><img src="${esc(img(url, 960))}" alt="${cap}" loading="lazy" decoding="async" />` +
          (cap || credit ? `<figcaption>${cap}${credit ? ` <span class="credit">ছবি: ${credit}</span>` : ''}</figcaption>` : '') +
          `</figure>`,
      );
      continue;
    }
    const yt = /^https?:\/\/\S+$/.test(line) ? youtubeId(line) : null;
    if (yt) {
      flushAll();
      blocks.push(
        `<div class="embed"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`,
      );
      continue;
    }
    if (/^https?:\/\/(www\.)?facebook\.com\/.+\/videos?\//.test(line) || /^https?:\/\/fb\.watch\//.test(line)) {
      flushAll();
      blocks.push(
        `<div class="embed"><iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(line)}&show_text=false" title="Facebook video" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`,
      );
      continue;
    }
    if (line.startsWith('>')) {
      flushPara();
      flushList();
      quote.push(line.replace(/^>\s?/, ''));
      continue;
    }
    const ul = line.match(/^[-*•]\s+(.*)$/);
    const ol = line.match(/^(?:\d+|[০-৯]+)[.)]\s+(.*)$/);
    if (ul || ol) {
      flushPara();
      flushQuote();
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((ul || ol)![1]);
      continue;
    }
    flushList();
    flushQuote();
    para.push(line);
  }
  flushAll();
  return { blocks };
}

export function plainText(md: string, max = 200): string {
  const t = (md || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > max ? t.slice(0, max).trim() + '…' : t;
}
