const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function bn(input: number | string): string {
  return String(input).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];
export const BN_DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const BANGLA_MONTHS = [
  'বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন',
  'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র',
];

/** Date parts in Asia/Dhaka regardless of where the code runs. */
function dhakaParts(ms: number) {
  const d = new Date(ms + 6 * 3600 * 1000); // UTC+6, no DST
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth(),
    d: d.getUTCDate(),
    wd: d.getUTCDay(),
    h: d.getUTCHours(),
    min: d.getUTCMinutes(),
  };
}

function isLeap(y: number) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** Revised Bangladesh calendar (2019): Boishakh 1 = 14 April. */
export function banglaCalendarDate(ms: number = Date.now()): string {
  const p = dhakaParts(ms);
  const afterNewYear = p.m > 3 || (p.m === 3 && p.d >= 14);
  const startYear = afterNewYear ? p.y : p.y - 1;
  const bnYear = startYear - 593;
  const start = Date.UTC(startYear, 3, 14);
  const today = Date.UTC(p.y, p.m, p.d);
  let days = Math.round((today - start) / 86400000);
  const falgunLen = isLeap(startYear + 1) ? 30 : 29;
  const lens = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, falgunLen, 30];
  let mi = 0;
  while (mi < 11 && days >= lens[mi]) {
    days -= lens[mi];
    mi++;
  }
  return `${bn(days + 1)} ${BANGLA_MONTHS[mi]} ${bn(bnYear)} বঙ্গাব্দ`;
}

export function formatBnDate(ms: number, withTime = false, withDay = false): string {
  if (!ms) return '';
  const p = dhakaParts(ms);
  let s = `${bn(p.d)} ${BN_MONTHS[p.m]} ${bn(p.y)}`;
  if (withDay) s = `${BN_DAYS[p.wd]}, ${s}`;
  if (withTime) s += `, ${formatBnTime(ms)}`;
  return s;
}

export function formatBnTime(ms: number): string {
  const p = dhakaParts(ms);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  const part = p.h < 12 ? 'পূর্বাহ্ণ' : 'অপরাহ্ণ';
  return `${bn(h12)}:${bn(String(p.min).padStart(2, '0'))} ${part}`;
}

export function formatEnDate(ms: number = Date.now()): string {
  const p = dhakaParts(ms);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${days[p.wd]}, ${p.d} ${months[p.m]} ${p.y}`;
}

/** "৫ মিনিট আগে" style relative time, falling back to a date after a week. */
export function timeAgo(ms: number, now: number = Date.now()): string {
  if (!ms) return '';
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'এইমাত্র';
  if (min < 60) return `${bn(min)} মিনিট আগে`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${bn(hr)} ঘণ্টা আগে`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${bn(day)} দিন আগে`;
  return formatBnDate(ms);
}

export function readingTime(text: string): number {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
