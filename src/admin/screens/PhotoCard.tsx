'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2, Newspaper, RotateCcw, Loader2 } from 'lucide-react';
import { useAdmin } from '../AdminApp';
import { Button, Card, Field, MediaInput, PageHeader, Toggle, useUI } from '../ui';
import ArticlePicker from '../ArticlePicker';
import { getArticle } from '../api';
import { BN_DAYS, formatBnDate } from '../../lib/bangla';

// Social photo card in the Corizon24 house style (1080×1100, like the Facebook cards).
const W = 1080;
const H = 1100;
const PHOTO_H = 610;
const FOOTER_H = 92;
const RED = '#b0060f';
const RED_DARK = '#6e0207';
const YELLOW = '#ffe14a';

interface CardState {
  title: string;
  photo: string;
  /** Indexes of the headline words shown in yellow (any words, not just the first ones). */
  yellow: number[];
  credit: string;
  showCredit: boolean;
  dateText: string;
  site: string;
  rightText: string;
  focusY: number; // 0–100: which part of a tall photo stays in frame
  zoom: number; // 100–200 %
  showLogo: boolean;
}

function todayBn(ms = Date.now()) {
  const day = BN_DAYS[new Date(ms + 6 * 3600_000).getUTCDay()];
  return `${day}  |  ${formatBnDate(ms)}`;
}

const splitWords = (title: string) => title.trim().split(/\s+/).filter(Boolean);

/** Default highlight: the words up to the first comma (house style); none if there is no comma. */
function defaultYellow(title: string): number[] {
  const words = splitWords(title);
  const comma = words.findIndex((w) => /[,،]$/.test(w));
  return comma >= 0 && comma < words.length - 1 ? words.slice(0, comma + 1).map((_, i) => i) : [];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি'));
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCamera(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = '#fff';
  roundRect(ctx, x, y + s * 0.22, s, s * 0.7, s * 0.14);
  ctx.fill();
  ctx.fillRect(x + s * 0.32, y + s * 0.1, s * 0.36, s * 0.16);
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s * 0.57, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s * 0.57, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawCalendar(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y + s * 0.12, s, s * 0.88, 4);
  ctx.stroke();
  ctx.fillRect(x, y + s * 0.12, s, s * 0.2);
  ctx.fillRect(x + s * 0.22, y, 4, s * 0.24);
  ctx.fillRect(x + s * 0.72, y, 4, s * 0.24);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) ctx.fillRect(x + s * 0.12 + c * s * 0.21, y + s * 0.42 + r * s * 0.18, s * 0.12, s * 0.1);
}

function drawGlobe(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.45, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx - r * 0.85, cy - r * 0.5);
  ctx.lineTo(cx + r * 0.85, cy - r * 0.5);
  ctx.moveTo(cx - r * 0.85, cy + r * 0.5);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.5);
  ctx.stroke();
}

/** Wraps two-colour text (first N words yellow) into centred lines, shrinking to fit. */
function layoutTitle(ctx: CanvasRenderingContext2D, title: string, yellow: number[], font: string, maxW: number, maxH: number) {
  const set = new Set(yellow);
  const words = splitWords(title).map((w, i) => ({ w, yellow: set.has(i) }));
  for (let size = 76; size >= 36; size -= 2) {
    ctx.font = `700 ${size}px ${font}`;
    const space = ctx.measureText(' ').width;
    const lines: { w: string; yellow: boolean; width: number }[][] = [[]];
    let lineW = 0;
    for (const word of words) {
      const ww = ctx.measureText(word.w).width;
      const cur = lines[lines.length - 1];
      const add = cur.length ? space + ww : ww;
      if (cur.length && lineW + add > maxW) {
        lines.push([{ ...word, width: ww }]);
        lineW = ww;
      } else {
        cur.push({ ...word, width: ww });
        lineW += add;
      }
    }
    const lineH = size * 1.42;
    if (lines.length * lineH <= maxH && lines.length <= 4) return { lines, size, lineH, space };
  }
  ctx.font = `700 36px ${font}`;
  return { lines: [words.map((w) => ({ ...w, width: ctx.measureText(w.w).width }))], size: 36, lineH: 52, space: ctx.measureText(' ').width };
}

export default function PhotoCardScreen({ articleId }: { articleId?: string }) {
  const { articles } = useAdmin();
  const { toast } = useUI();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState('');
  const [fontReady, setFontReady] = useState(false);
  const blank: CardState = {
    title: '',
    photo: '',
    yellow: [],
    credit: 'ছবি সংগৃহীত',
    showCredit: true,
    dateText: todayBn(),
    site: 'corizon24.com',
    rightText: 'বিস্তারিত কমেন্টে',
    focusY: 40,
    zoom: 100,
    showLogo: true,
  };
  const [c, setC] = useState<CardState>(blank);
  const set = <K extends keyof CardState>(k: K, v: CardState[K]) => setC((p) => ({ ...p, [k]: v }));

  const applyArticle = useCallback((a: { title: string; imageUrl: string; imageCredit?: string }) => {
    setC((p) => ({
      ...p,
      title: a.title,
      photo: a.imageUrl,
      yellow: defaultYellow(a.title),
      credit: a.imageCredit ? `ছবি: ${a.imageCredit}` : 'ছবি সংগৃহীত',
      focusY: 40,
      zoom: 100,
    }));
  }, []);

  // Opened from the article editor: /admin#/photocard/<id>
  useEffect(() => {
    if (!articleId) return;
    const a = articles.find((x) => x.id === articleId);
    if (a) applyArticle(a);
    else getArticle(articleId).then((d) => d && applyArticle(d));
  }, [articleId, articles, applyArticle]);

  // The admin uses the site's Hind Siliguri via next/font; make sure it is loaded before drawing.
  const fontFamily = useMemo(() => {
    if (typeof window === 'undefined') return 'sans-serif';
    const v = getComputedStyle(document.documentElement).getPropertyValue('--font-headline').trim();
    return v || '"Hind Siliguri", "Noto Sans Bengali", sans-serif';
  }, []);
  useEffect(() => {
    document.fonts.load(`700 60px ${fontFamily}`, 'বাংলা').then(() => setFontReady(true)).catch(() => setFontReady(true));
  }, [fontFamily]);

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    loadImage('/logo.png').then(setLogoImg).catch(() => {});
  }, []);
  useEffect(() => {
    setPhotoErr('');
    if (!c.photo) return setPhotoImg(null);
    let alive = true;
    loadImage(c.photo)
      .then((img) => alive && setPhotoImg(img))
      .catch(() => {
        if (!alive) return;
        setPhotoImg(null);
        setPhotoErr('ছবিটি লোড করা যায়নি (হয়তো পুরনো Cloudinary অ্যাকাউন্টের ছবি)। নতুন ছবি আপলোড করুন।');
      });
    return () => {
      alive = false;
    };
  }, [c.photo]);

  // ── Draw ──
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, W, H);

    // Photo (cover-fit with zoom + vertical focus)
    ctx.fillStyle = '#d9d9d9';
    ctx.fillRect(0, 0, W, PHOTO_H);
    if (photoImg) {
      const scale = Math.max(W / photoImg.width, PHOTO_H / photoImg.height) * (c.zoom / 100);
      const dw = photoImg.width * scale;
      const dh = photoImg.height * scale;
      const dx = (W - dw) / 2;
      const dy = (PHOTO_H - dh) * (c.focusY / 100);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, PHOTO_H);
      ctx.clip();
      ctx.drawImage(photoImg, dx, dy, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#9a9a9a';
      ctx.font = `600 34px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText('এখানে ছবি বসবে', W / 2, PHOTO_H / 2);
    }

    // Credit badge
    if (c.showCredit && c.credit) {
      ctx.font = `700 34px ${fontFamily}`;
      const tw = ctx.measureText(c.credit).width;
      const bx = 36, by = 40, bh = 64, iconW = 74;
      ctx.fillStyle = 'rgba(0,0,0,.78)';
      roundRect(ctx, bx, by, iconW + tw + 34, bh, 10);
      ctx.fill();
      ctx.fillStyle = RED;
      roundRect(ctx, bx, by, iconW, bh, 10);
      ctx.fill();
      drawCamera(ctx, bx + 16, by + 12, 42);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.credit, bx + iconW + 16, by + bh / 2 + 2);
    }

    // Logo
    if (c.showLogo && logoImg) {
      const s = 250;
      ctx.drawImage(logoImg, W - s - 20, 8, s, s);
    }

    // White divider + red panel with soft vignette
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, PHOTO_H, W, 6);
    const top = PHOTO_H + 6;
    const panelH = H - top - FOOTER_H;
    const g = ctx.createRadialGradient(W / 2, top + panelH * 0.45, 60, W / 2, top + panelH / 2, W * 0.75);
    g.addColorStop(0, '#c8101a');
    g.addColorStop(1, RED_DARK);
    ctx.fillStyle = g;
    ctx.fillRect(0, top, W, panelH);

    // Title
    if (c.title.trim()) {
      const { lines, lineH, space } = layoutTitle(ctx, c.title, c.yellow, fontFamily, W - 120, panelH - 70);
      const blockH = lines.length * lineH;
      let y = top + (panelH - blockH) / 2 + lineH / 2;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0,0,0,.35)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      for (const line of lines) {
        const lw = line.reduce((n, w, i) => n + w.width + (i ? space : 0), 0);
        let x = (W - lw) / 2;
        for (const w of line) {
          ctx.fillStyle = w.yellow ? YELLOW : '#fff';
          ctx.fillText(w.w, x, y);
          x += w.width + space;
        }
        y += lineH;
      }
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }

    // Footer bar
    const fy = H - FOOTER_H;
    ctx.fillStyle = RED;
    ctx.fillRect(0, fy, W, FOOTER_H);
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.fillRect(0, fy, W, 2);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    const mid = fy + FOOTER_H / 2 + 2;
    drawCalendar(ctx, 36, mid - 22, 42);
    ctx.font = `600 30px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillText(c.dateText, 92, mid);
    ctx.fillRect(Math.round(W * 0.42), fy + 20, 4, FOOTER_H - 40);
    drawGlobe(ctx, W * 0.42 + 46, mid, 21);
    ctx.font = `600 33px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.fillText(c.site, W * 0.42 + 82, mid);
    ctx.fillRect(Math.round(W * 0.735), fy + 20, 4, FOOTER_H - 40);
    ctx.font = `600 30px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(c.rightText, W * 0.735 + (W - W * 0.735) / 2 + 2, mid);

    // Thin red frame like the house cards
    ctx.strokeStyle = RED;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }, [c, photoImg, logoImg, fontFamily, fontReady]);

  const fileName = () => `corizon24-card-${new Date().toISOString().slice(0, 10)}.png`;
  const toBlob = () =>
    new Promise<Blob>((resolve, reject) => {
      try {
        canvasRef.current!.toBlob((b) => (b ? resolve(b) : reject(new Error('ছবি তৈরি করা যায়নি'))), 'image/png');
      } catch {
        reject(new Error('এই ছবিটি দিয়ে কার্ড ডাউনলোড করা যাচ্ছে না — ছবিটি আপলোড করে আবার চেষ্টা করুন।'));
      }
    });

  const download = async () => {
    setBusy(true);
    try {
      const blob = await toBlob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName();
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('কার্ড ডাউনলোড হয়েছে');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    try {
      const file = new File([await toBlob()], fileName(), { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: c.title });
      else await download();
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast(e.message || 'শেয়ার করা যায়নি', 'error');
    }
  };

  const words = splitWords(c.title);
  const yellowSet = new Set(c.yellow);
  const toggleWord = (i: number) => set('yellow', yellowSet.has(i) ? c.yellow.filter((x) => x !== i) : [...c.yellow, i]);
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

  return (
    <div>
      <PageHeader
        title="ফটো কার্ড"
        subtitle="সংবাদ বাছুন বা ছবি আপলোড করে শিরোনাম লিখুন — তারিখ নিজে থেকে বসবে। তারপর ডাউনলোড বা সরাসরি শেয়ার করুন।"
        actions={
          <>
            <Button icon={Newspaper} onClick={() => setPicker(true)}>সংবাদ থেকে</Button>
            <Button variant="ghost" icon={RotateCcw} onClick={() => setC({ ...blank, dateText: todayBn() })}>নতুন</Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border border-[#e7e7e7] bg-white p-2">
            <canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full" aria-label="ফটো কার্ডের প্রিভিউ" />
          </div>
          {photoErr && <p className="rounded-lg bg-[#fdecec] px-3 py-2 text-[13px] text-[#c62828]">{photoErr}</p>}
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="primary" icon={busy ? Loader2 : Download} disabled={busy || !c.title.trim()} onClick={download} className="sm:flex-1">
              ডাউনলোড (PNG)
            </Button>
            {canShare && (
              <Button icon={Share2} disabled={!c.title.trim()} onClick={share} className="sm:flex-1">
                শেয়ার
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <Card title="ছবি">
            <div className="space-y-3">
              <MediaInput label="কার্ডের ছবি" value={c.photo} onChange={(v) => set('photo', v)} aspect="aspect-[16/9]" />
              <Field label={`ছবির অবস্থান (উপর ↔ নিচ): ${c.focusY}%`}>
                <input type="range" min={0} max={100} value={c.focusY} onChange={(e) => set('focusY', Number(e.target.value))} className="w-full accent-[#a51c24]" />
              </Field>
              <Field label={`জুম: ${c.zoom}%`}>
                <input type="range" min={100} max={200} value={c.zoom} onChange={(e) => set('zoom', Number(e.target.value))} className="w-full accent-[#a51c24]" />
              </Field>
            </div>
          </Card>

          <Card title="শিরোনাম">
            <div className="space-y-3">
              <textarea
                rows={3}
                className="admin-input !font-head !text-[18px] !font-semibold"
                value={c.title}
                onChange={(e) => {
                  const t = e.target.value.replace(/\n/g, ' ');
                  setC((p) => ({ ...p, title: t, yellow: defaultYellow(t) }));
                }}
                placeholder="কার্ডের শিরোনাম লিখুন"
              />
              {words.length > 0 && (
                <Field label="হলুদ শব্দ — যে শব্দে ক্লিক করবেন সেটি হলুদ/সাদা হবে">
                  <div className="flex flex-wrap gap-1 rounded-lg bg-[#7e141a] p-2">
                    {words.map((w, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={yellowSet.has(i)}
                        onClick={() => toggleWord(i)}
                        className={`rounded px-1.5 py-0.5 font-head text-[15px] font-semibold ${yellowSet.has(i) ? 'bg-white/10 text-[#ffe14a]' : 'text-white'} hover:bg-white/15`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={() => set('yellow', [words.length - 1])}>শুধু শেষ শব্দ</Button>
                    <Button size="sm" onClick={() => set('yellow', [0])}>শুধু প্রথম শব্দ</Button>
                    <Button size="sm" onClick={() => set('yellow', words.map((_, i) => i))}>সব হলুদ</Button>
                    <Button size="sm" onClick={() => set('yellow', [])}>সব সাদা</Button>
                  </div>
                </Field>
              )}
            </div>
          </Card>

          <Card title="অন্যান্য">
            <div className="space-y-3">
              <Toggle checked={c.showCredit} onChange={(v) => set('showCredit', v)} label="ছবির ক্রেডিট দেখাবে" />
              {c.showCredit && <input className="admin-input" value={c.credit} onChange={(e) => set('credit', e.target.value)} />}
              <Toggle checked={c.showLogo} onChange={(v) => set('showLogo', v)} label="লোগো দেখাবে" />
              <Field label="তারিখ (আজকের তারিখ নিজে থেকে বসে)">
                <div className="flex gap-2">
                  <input className="admin-input" value={c.dateText} onChange={(e) => set('dateText', e.target.value)} />
                  <Button onClick={() => set('dateText', todayBn())}>আজ</Button>
                </div>
              </Field>
              <Field label="ওয়েবসাইট"><input className="admin-input" value={c.site} onChange={(e) => set('site', e.target.value)} /></Field>
              <Field label="ডান পাশের লেখা"><input className="admin-input" value={c.rightText} onChange={(e) => set('rightText', e.target.value)} /></Field>
            </div>
          </Card>
        </div>
      </div>

      <ArticlePicker open={picker} onClose={() => setPicker(false)} onPick={(a) => applyArticle(a)} />
    </div>
  );
}
