'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus, Trash2, ShieldCheck, KeyRound, Crown, Eye, EyeOff, Wand2, Mail, Lock } from 'lucide-react';
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, updatePassword } from 'firebase/auth';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Field, Modal, PageHeader, useUI } from '../ui';
import { auth, removeAdmin, saveAdmin, subscribeAdmins, SUPER_ADMINS } from '../api';
import type { AdminUser } from '../../types';
import { formatBnDate } from '../../lib/bangla';

/** Calls the admin-only server endpoint (needs the Admin SDK for passwords). */
async function adminUsersApi(body: Record<string, unknown>) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('লগইন সেশন শেষ — আবার লগইন করুন।');
  const res = await fetch('/api/admin-users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) throw new Error(json.error || 'কাজটি সম্পন্ন করা যায়নি।');
  return json;
}

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const bytes = crypto.getRandomValues(new Uint32Array(14));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function PasswordInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <input
          type={show ? 'text' : 'password'}
          className="admin-input !pr-9 font-mono"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="new-password"
          autoFocus={autoFocus}
          placeholder="কমপক্ষে ৮ অক্ষর"
        />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-2.5 text-[#999]" aria-label="পাসওয়ার্ড দেখুন">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <Button
        type="button"
        icon={Wand2}
        onClick={() => {
          onChange(generatePassword());
          setShow(true);
        }}
        title="শক্তিশালী পাসওয়ার্ড তৈরি করুন"
      >
        তৈরি
      </Button>
    </div>
  );
}

export default function UsersScreen() {
  const { user } = useAdmin();
  const { toast, confirm } = useUI();
  const me = (user.email || '').toLowerCase();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [busy, setBusy] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', role: 'editor' as 'admin' | 'editor', mode: 'password' as 'password' | 'email', password: '' });
  const [pwFor, setPwFor] = useState<AdminUser | null>(null);
  const [newPw, setNewPw] = useState('');
  const [mine, setMine] = useState({ current: '', next: '' });

  useEffect(() => subscribeAdmins(setUsers), []);

  const add = async () => {
    const email = form.email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('সঠিক ইমেইল দিন', 'error');
    if (form.mode === 'password' && form.password.length < 8) return toast('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন', 'error');
    setBusy(true);
    try {
      const r = await adminUsersApi({ action: 'create', email, name: form.name, role: form.role, password: form.mode === 'password' ? form.password : undefined });
      if (form.mode === 'email') {
        await sendPasswordResetEmail(auth, email);
        toast(`${email} যুক্ত হয়েছে — পাসওয়ার্ড সেট করার লিংক ইমেইলে পাঠানো হয়েছে`);
      } else {
        toast(`${email} ${r.created ? 'যুক্ত হয়েছে' : 'হালনাগাদ হয়েছে'} — এখনই এই পাসওয়ার্ড দিয়ে লগইন করতে পারবেন`);
      }
      setAddOpen(false);
      setForm({ email: '', name: '', role: 'editor', mode: 'password', password: '' });
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const setPassword = async () => {
    if (!pwFor) return;
    if (newPw.length < 8) return toast('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন', 'error');
    setBusy(true);
    try {
      await adminUsersApi({ action: 'setPassword', email: pwFor.email, password: newPw });
      toast(`${pwFor.email}-এর নতুন পাসওয়ার্ড সেট হয়েছে। আগের সব লগইন থেকে বের করে দেওয়া হয়েছে।`);
      setPwFor(null);
      setNewPw('');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const changeMine = async () => {
    const u = auth.currentUser;
    if (!u?.email) return;
    if (mine.next.length < 8) return toast('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন', 'error');
    setBusy(true);
    try {
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, mine.current));
      await updatePassword(u, mine.next);
      setMine({ current: '', next: '' });
      toast('আপনার পাসওয়ার্ড বদলানো হয়েছে');
    } catch (e: any) {
      const code = String(e?.code || '');
      toast(
        code.includes('invalid-credential') || code.includes('wrong-password')
          ? 'বর্তমান পাসওয়ার্ড সঠিক নয়'
          : code.includes('weak-password')
            ? 'পাসওয়ার্ডটি দুর্বল'
            : `ব্যর্থ: ${e?.message || e}`,
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const others = users.filter((u) => !SUPER_ADMINS.includes(u.email));

  return (
    <div>
      <PageHeader
        title="ব্যবহারকারী ও পাসওয়ার্ড"
        subtitle="এডিটর: সংবাদ লেখা, সম্পাদনা, প্রচ্ছদ ও ব্রেকিং। অ্যাডমিন: এর সাথে বিজ্ঞাপন, বিভাগ, সেটিংস, ব্যবহারকারী ও ব্যাকআপ।"
        actions={<Button variant="primary" icon={UserPlus} onClick={() => setAddOpen(true)}>ব্যবহারকারী যোগ</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card title="সম্পাদকীয় দল" pad={false}>
          <ul className="divide-y divide-[#f0f0f0]">
            {SUPER_ADMINS.map((e) => (
              <li key={e} className="flex items-center gap-3 px-4 py-3">
                <Crown className="h-5 w-5 text-[#b8860b]" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{e}</div>
                  <div className="text-[12px] text-[#999]">সার্ভার কনফিগারেশনে নির্ধারিত</div>
                </div>
                <Badge tone="brand">সুপার অ্যাডমিন</Badge>
              </li>
            ))}
            {others.map((u) => {
              const isMe = u.email === me;
              return (
                <li key={u.email} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <ShieldCheck className={`h-5 w-5 ${u.role === 'admin' ? 'text-brand' : 'text-[#999]'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">
                      {u.name || u.email} {isMe && <span className="text-[12px] font-normal text-[#999]">(আপনি)</span>}
                    </div>
                    <div className="text-[12px] text-[#999]">
                      {u.email}
                      {u.addedAt ? ` · যুক্ত ${formatBnDate(u.addedAt)}` : ''}
                    </div>
                  </div>
                  <select
                    className="admin-input !h-8 !w-auto !py-0 text-[13px]"
                    value={u.role}
                    disabled={isMe}
                    title={isMe ? 'নিজের ভূমিকা নিজে বদলানো যায় না' : undefined}
                    onChange={async (e) => {
                      await saveAdmin({ email: u.email, name: u.name, role: e.target.value as 'admin' | 'editor' });
                      toast('ভূমিকা বদলানো হয়েছে');
                    }}
                    aria-label="ভূমিকা"
                  >
                    <option value="editor">এডিটর</option>
                    <option value="admin">অ্যাডমিন</option>
                  </select>
                  {!isMe && (
                    <Button size="sm" icon={KeyRound} onClick={() => { setPwFor(u); setNewPw(''); }}>
                      পাসওয়ার্ড
                    </Button>
                  )}
                  <button
                    className="rounded p-1.5 text-[#c62828] hover:bg-[#fdecec] disabled:opacity-30"
                    disabled={isMe}
                    title={isMe ? 'নিজেকে সরানো যায় না' : 'অনুমতি সরান'}
                    aria-label="অনুমতি সরান"
                    onClick={async () => {
                      if (await confirm({ title: `${u.email}-এর অনুমতি সরাবেন?`, body: 'তিনি আর অ্যাডমিন প্যানেলে প্রবেশ করতে পারবেন না।', confirmText: 'সরান', danger: true })) {
                        await removeAdmin(u.email);
                        toast('অনুমতি সরানো হয়েছে');
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title={<span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4" /> আমার পাসওয়ার্ড বদলান</span>}>
          <div className="space-y-3">
            <p className="text-[13px] text-[#777]">{user.email}</p>
            <Field label="বর্তমান পাসওয়ার্ড">
              <input type="password" className="admin-input" autoComplete="current-password" value={mine.current} onChange={(e) => setMine({ ...mine, current: e.target.value })} />
            </Field>
            <Field label="নতুন পাসওয়ার্ড">
              <PasswordInput value={mine.next} onChange={(v) => setMine({ ...mine, next: v })} />
            </Field>
            <Button variant="primary" className="w-full" loading={busy} disabled={!mine.current || mine.next.length < 8} onClick={changeMine}>
              পাসওয়ার্ড বদলান
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="ব্যবহারকারী যোগ"
        footer={<><Button onClick={() => setAddOpen(false)}>বাতিল</Button><Button variant="primary" loading={busy} onClick={add}>যোগ করুন</Button></>}
      >
        <div className="space-y-3">
          <Field label="ইমেইল *"><input type="email" className="admin-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoFocus /></Field>
          <Field label="নাম"><input className="admin-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="ভূমিকা">
            <select className="admin-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'admin' | 'editor' })}>
              <option value="editor">এডিটর — সংবাদ লেখা ও সম্পাদনা</option>
              <option value="admin">অ্যাডমিন — পূর্ণ নিয়ন্ত্রণ</option>
            </select>
          </Field>
          <Field label="লগইন পাসওয়ার্ড">
            <div className="mb-2 grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setForm({ ...form, mode: 'password' })} className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border text-[13px] font-semibold ${form.mode === 'password' ? 'border-brand bg-brand-soft text-brand' : 'border-[#e0e0e0]'}`}>
                <KeyRound className="h-4 w-4" /> এখনই পাসওয়ার্ড দিন
              </button>
              <button type="button" onClick={() => setForm({ ...form, mode: 'email' })} className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border text-[13px] font-semibold ${form.mode === 'email' ? 'border-brand bg-brand-soft text-brand' : 'border-[#e0e0e0]'}`}>
                <Mail className="h-4 w-4" /> ইমেইলে লিংক পাঠান
              </button>
            </div>
            {form.mode === 'password' ? (
              <>
                <PasswordInput value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
                <p className="mt-1 text-[12px] text-[#888]">পাসওয়ার্ডটি তাঁকে নিরাপদভাবে জানান। তিনি পরে নিজে বদলাতে পারবেন।</p>
              </>
            ) : (
              <p className="text-[12px] text-[#888]">তিনি ইমেইলের লিংক থেকে নিজের পাসওয়ার্ড সেট করবেন।</p>
            )}
          </Field>
        </div>
      </Modal>

      <Modal
        open={!!pwFor}
        onClose={() => setPwFor(null)}
        title="নতুন পাসওয়ার্ড সেট করুন"
        size="sm"
        footer={
          <>
            <Button
              icon={Mail}
              onClick={async () => {
                if (!pwFor) return;
                try {
                  await sendPasswordResetEmail(auth, pwFor.email);
                  toast('রিসেট লিংক ইমেইলে পাঠানো হয়েছে');
                  setPwFor(null);
                } catch (e: any) {
                  toast(`ব্যর্থ: ${e?.message}`, 'error');
                }
              }}
            >
              লিংক পাঠান
            </Button>
            <Button variant="primary" loading={busy} disabled={newPw.length < 8} onClick={setPassword}>সেট করুন</Button>
          </>
        }
      >
        <p className="mb-3 text-[14px] text-[#555]">
          <b>{pwFor?.email}</b>-এর জন্য নতুন পাসওয়ার্ড। সেট করলে আগের পাসওয়ার্ড আর কাজ করবে না।
        </p>
        <PasswordInput value={newPw} onChange={setNewPw} autoFocus />
      </Modal>
    </div>
  );
}
