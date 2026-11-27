'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, Loader2, UploadCloud, Link2, Image as ImageIcon, CheckCircle2, AlertTriangle, Info, Film } from 'lucide-react';
import { uploadFile, type UploadResult } from './api';

// ── Buttons ──────────────────────────────────────────────────────────────────
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
const VARIANTS: Record<BtnVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-brand/50',
  secondary: 'border border-[#d8d8d8] bg-white text-[#222] hover:bg-[#f6f6f4] disabled:opacity-50',
  ghost: 'text-[#444] hover:bg-black/5 disabled:opacity-40',
  danger: 'bg-[#c62828] text-white hover:bg-[#a51f1f] disabled:opacity-50',
  dark: 'bg-[#1d1d1f] text-white hover:bg-black disabled:opacity-50',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  loading,
  icon: Icon,
  children,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: 'sm' | 'md';
  loading?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const sz = size === 'sm' ? 'h-8 px-3 text-[13px] gap-1.5' : 'h-10 px-4 text-[14px] gap-2';
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold transition-colors ${sz} ${VARIANTS[variant]} ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

// ── Form fields ──────────────────────────────────────────────────────────────
export function Field({ label, hint, children, count, max, className = '' }: { label: string; hint?: React.ReactNode; children: React.ReactNode; count?: number; max?: number; className?: string }) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between">
        <label className="admin-label">{label}</label>
        {count !== undefined && max !== undefined && (
          <span className={`text-[11px] tabular-nums ${count > max ? 'font-semibold text-[#c62828]' : 'text-[#999]'}`}>
            {count}/{max}
          </span>
        )}
      </div>
      {children}
      {hint && <p className="mt-1 text-[12px] leading-snug text-[#888]">{hint}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; description?: string; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-[22px] w-[40px] shrink-0 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-[#cfcfcf]'}`}
      >
        <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[21px]' : 'translate-x-[3px]'}`} />
      </button>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-[14px] font-medium text-[#222]">{label}</span>}
          {description && <span className="block text-[12px] text-[#888]">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function Card({ title, actions, children, className = '', pad = true }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`rounded-xl border border-[#e7e7e7] bg-white ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efefef] px-4 py-3">
          {title && <h3 className="text-[15px] font-bold text-[#1d1d1f]">{title}</h3>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={pad ? 'p-4' : ''}>{children}</div>
    </section>
  );
}

export function Badge({ tone = 'gray', children }: { tone?: 'gray' | 'green' | 'red' | 'amber' | 'blue' | 'brand'; children: React.ReactNode }) {
  const t = {
    gray: 'bg-[#f1f1f1] text-[#555]',
    green: 'bg-[#e7f6ec] text-[#1b7a3d]',
    red: 'bg-[#fdecec] text-[#c62828]',
    amber: 'bg-[#fff4e0] text-[#a35c00]',
    blue: 'bg-[#e8f0fe] text-[#1a56c4]',
    brand: 'bg-brand-soft text-brand',
  }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${t}`}>{children}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-[22px] font-bold text-[#1d1d1f] md:text-[26px]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[14px] text-[#777]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ icon: Icon = Info, title, children }: { icon?: React.ComponentType<{ className?: string }>; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <Icon className="mb-3 h-10 w-10 text-[#c9c9c9]" />
      <p className="text-[15px] font-semibold text-[#333]">{title}</p>
      {children && <div className="mt-1 text-[13px] text-[#888]">{children}</div>}
    </div>
  );
}

// ── Modal ────────────────────────────────────────────────────────────────────
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  const w = { sm: 'md:max-w-md', md: 'md:max-w-xl', lg: 'md:max-w-3xl', xl: 'md:max-w-5xl' }[size];
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 md:items-center md:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl md:rounded-2xl ${w}`}>
        <div className="flex items-center justify-between border-b border-[#eee] px-5 py-3.5">
          <h2 className="text-[16px] font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-[#777] hover:bg-black/5" aria-label="বন্ধ করুন">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[#eee] px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// ── Toasts & confirm ─────────────────────────────────────────────────────────
type Toast = { id: number; tone: 'success' | 'error' | 'info'; text: string };
type ConfirmOpts = { title: string; body?: React.ReactNode; confirmText?: string; danger?: boolean };

const UICtx = createContext<{
  toast: (text: string, tone?: Toast['tone']) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
} | null>(null);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const idRef = useRef(0);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), []);

  const close = (v: boolean) => {
    dlg?.resolve(v);
    setDlg(null);
  };

  return (
    <UICtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[200] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6">
        {toasts.map((t) => {
          const Icon = t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? AlertTriangle : Info;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex max-w-sm items-start gap-2 rounded-xl px-4 py-3 text-[14px] font-medium shadow-lg ${
                t.tone === 'error' ? 'bg-[#c62828] text-white' : 'bg-[#1d1d1f] text-white'
              }`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${t.tone === 'success' ? 'text-[#5fd38d]' : ''}`} />
              <span>{t.text}</span>
            </div>
          );
        })}
      </div>
      <Modal
        open={!!dlg}
        onClose={() => close(false)}
        title={dlg?.title || ''}
        size="sm"
        footer={
          <>
            <Button onClick={() => close(false)}>বাতিল</Button>
            <Button variant={dlg?.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
              {dlg?.confirmText || 'নিশ্চিত'}
            </Button>
          </>
        }
      >
        <div className="text-[14px] leading-relaxed text-[#444]">{dlg?.body}</div>
      </Modal>
    </UICtx.Provider>
  );
}

export function useUI() {
  const c = useContext(UICtx);
  if (!c) throw new Error('useUI outside UIProvider');
  return c;
}

// ── Media input: upload (drag/drop/paste) or URL ─────────────────────────────
export function MediaInput({
  value,
  onChange,
  accept = 'image/*',
  label = 'ছবি',
  hint,
  aspect = 'aspect-[16/9]',
  onUploaded,
  allowVideo = false,
}: {
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  label?: string;
  hint?: React.ReactNode;
  aspect?: string;
  onUploaded?: (r: UploadResult) => void;
  allowVideo?: boolean;
}) {
  const { toast } = useUI();
  const [progress, setProgress] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [urlMode, setUrlMode] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const handle = async (file?: File | null) => {
    if (!file) return;
    setProgress(0);
    try {
      const r = await uploadFile(file, setProgress);
      onChange(r.url);
      onUploaded?.(r);
      toast(r.type === 'gif' ? 'GIF আপলোড হয়েছে (অ্যানিমেশন সংরক্ষিত)' : 'আপলোড সম্পন্ন');
    } catch (e: any) {
      toast(e.message || 'আপলোড ব্যর্থ', 'error');
    } finally {
      setProgress(null);
    }
  };

  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(value) || value.includes('/video/upload/');

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="admin-label !mb-0">{label}</span>
        <button type="button" onClick={() => setUrlMode((v) => !v)} className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand hover:underline">
          <Link2 className="h-3.5 w-3.5" /> {urlMode ? 'আপলোড করুন' : 'URL দিন'}
        </button>
      </div>
      {urlMode && (
        <input className="admin-input mb-2" value={value} onChange={(e) => onChange(e.target.value.trim())} placeholder="https://…" inputMode="url" />
      )}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handle(e.dataTransfer.files?.[0]);
        }}
        onPaste={(e) => {
          const f = Array.from(e.clipboardData.files || [])[0];
          if (f) handle(f);
        }}
        tabIndex={0}
        className={`group relative overflow-hidden rounded-xl border-2 border-dashed ${aspect} ${drag ? 'border-brand bg-brand-soft' : 'border-[#dadada] bg-[#fafafa]'} outline-none focus:border-brand`}
      >
        {value ? (
          <>
            {isVideo ? (
              <video src={value} className="absolute inset-0 h-full w-full object-contain bg-black" muted controls />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value} alt="" className="absolute inset-0 h-full w-full object-contain" />
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
              <Button size="sm" type="button" onClick={() => input.current?.click()} icon={UploadCloud}>
                বদলান
              </Button>
              <Button size="sm" type="button" variant="danger" onClick={() => onChange('')} icon={X}>
                সরান
              </Button>
            </div>
            {/\.gif(\?|$)/i.test(value) && (
              <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">GIF</span>
            )}
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[#888] hover:text-brand">
            {allowVideo ? <Film className="h-7 w-7" /> : <ImageIcon className="h-7 w-7" />}
            <span className="text-[13px] font-semibold">ক্লিক, ড্র্যাগ বা পেস্ট করে আপলোড</span>
            <span className="text-[11px]">JPG, PNG, WebP, GIF{allowVideo ? ', MP4' : ''}</span>
          </button>
        )}
        {progress !== null && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/85">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-[#eee]">
              <div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-[12px] font-semibold text-[#555]">{progress}%</span>
          </div>
        )}
        <input ref={input} type="file" accept={allowVideo ? `${accept},video/*` : accept} className="hidden" onChange={(e) => handle(e.target.files?.[0])} />
      </div>
      {hint && <p className="mt-1 text-[12px] text-[#888]">{hint}</p>}
    </div>
  );
}

/** Small helper for datetime-local inputs that work in ms. */
export function toLocalInput(ms: number | null | undefined) {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fromLocalInput(v: string): number | null {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}
