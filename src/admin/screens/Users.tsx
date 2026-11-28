'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus, Trash2, ShieldCheck, KeyRound, Crown } from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import firebaseConfig from '../../../firebase-applet-config.json';
import { useAdmin } from '../AdminApp';
import { Badge, Button, Card, Field, Modal, PageHeader, useUI } from '../ui';
import { auth, removeAdmin, saveAdmin, subscribeAdmins, SUPER_ADMINS } from '../api';
import type { AdminUser } from '../../types';
import { formatBnDate } from '../../lib/bangla';

/** A second Firebase app instance lets an admin create accounts without being signed out. */
function secondaryAuth() {
  const existing = getApps().find((a) => a.name === 'c24-secondary');
  return getAuth(existing || initializeApp(firebaseConfig, 'c24-secondary'));
}

export default function UsersScreen() {
  const { user } = useAdmin();
  const { toast, confirm } = useUI();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', role: 'editor' as 'admin' | 'editor', create: true });
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeAdmins(setUsers), []);

  const add = async () => {
    const email = form.email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('সঠিক ইমেইল দিন', 'error');
    setBusy(true);
    try {
      await saveAdmin({ email, name: form.name.trim(), role: form.role });
      let note = 'যুক্ত হয়েছে';
      if (form.create) {
        const sa = secondaryAuth();
        try {
          // Random throwaway password; the user sets their own via the reset email.
          const tmp = crypto.getRandomValues(new Uint32Array(4)).join('-') + 'Aa!';
          await createUserWithEmailAndPassword(sa, email, tmp);
          await signOut(sa);
          note = 'অ্যাকাউন্ট তৈরি হয়েছে';
        } catch (e: any) {
          if (!String(e?.code).includes('email-already-in-use')) throw e;
          note = 'আগের অ্যাকাউন্টে অনুমতি যুক্ত হয়েছে';
        }
        await sendPasswordResetEmail(auth, email);
        note += ' — পাসওয়ার্ড সেট করার লিংক ইমেইলে পাঠানো হয়েছে';
      }
      toast(note);
      setOpen(false);
      setForm({ email: '', name: '', role: 'editor', create: true });
    } catch (e: any) {
      toast(`ব্যর্থ: ${e?.message || e}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="ব্যবহারকারী"
        subtitle="এডিটর: সংবাদ লেখা, সম্পাদনা, প্রচ্ছদ ও ব্রেকিং। অ্যাডমিন: এর সাথে বিজ্ঞাপন, বিভাগ, সেটিংস, ব্যবহারকারী ও ব্যাকআপ।"
        actions={<Button variant="primary" icon={UserPlus} onClick={() => setOpen(true)}>ব্যবহারকারী যোগ</Button>}
      />
      <Card pad={false}>
        <ul className="divide-y divide-[#f0f0f0]">
          {SUPER_ADMINS.map((e) => (
            <li key={e} className="flex items-center gap-3 px-4 py-3">
              <Crown className="h-5 w-5 text-[#b8860b]" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{e}</div>
                <div className="text-[12px] text-[#999]">প্রধান অ্যাডমিন (সার্ভার কনফিগারেশনে নির্ধারিত)</div>
              </div>
              <Badge tone="brand">সুপার অ্যাডমিন</Badge>
            </li>
          ))}
          {users.filter((u) => !SUPER_ADMINS.includes(u.email)).map((u) => (
            <li key={u.email} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <ShieldCheck className={`h-5 w-5 ${u.role === 'admin' ? 'text-brand' : 'text-[#999]'}`} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{u.name || u.email}</div>
                <div className="text-[12px] text-[#999]">{u.email}{u.addedAt ? ` · যুক্ত ${formatBnDate(u.addedAt)}` : ''}</div>
              </div>
              <select
                className="admin-input !h-8 !w-auto !py-0 text-[13px]"
                value={u.role}
                onChange={async (e) => {
                  await saveAdmin({ email: u.email, name: u.name, role: e.target.value as 'admin' | 'editor' });
                  toast('ভূমিকা বদলানো হয়েছে');
                }}
                aria-label="ভূমিকা"
              >
                <option value="editor">এডিটর</option>
                <option value="admin">অ্যাডমিন</option>
              </select>
              <button
                className="rounded p-1.5 text-[#666] hover:bg-black/5"
                title="পাসওয়ার্ড রিসেট লিংক পাঠান"
                aria-label="পাসওয়ার্ড রিসেট"
                onClick={async () => {
                  try {
                    await sendPasswordResetEmail(auth, u.email);
                    toast('রিসেট লিংক পাঠানো হয়েছে');
                  } catch (e: any) {
                    toast(`ব্যর্থ: ${e?.message}`, 'error');
                  }
                }}
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                className="rounded p-1.5 text-[#c62828] hover:bg-[#fdecec] disabled:opacity-30"
                disabled={u.email === user.email?.toLowerCase()}
                aria-label="অনুমতি সরান"
                onClick={async () => {
                  if (await confirm({ title: `${u.email}-এর অনুমতি সরাবেন?`, body: 'তিনি আর প্যানেলে প্রবেশ করতে পারবেন না। লগইন অ্যাকাউন্ট Firebase-এ থেকে যাবে।', confirmText: 'সরান', danger: true })) {
                    await removeAdmin(u.email);
                    toast('অনুমতি সরানো হয়েছে');
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="ব্যবহারকারী যোগ"
        size="sm"
        footer={<><Button onClick={() => setOpen(false)}>বাতিল</Button><Button variant="primary" loading={busy} onClick={add}>যোগ করুন</Button></>}
      >
        <div className="space-y-3">
          <Field label="ইমেইল *"><input type="email" className="admin-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoFocus /></Field>
          <Field label="নাম"><input className="admin-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="ভূমিকা">
            <select className="admin-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'admin' | 'editor' })}>
              <option value="editor">এডিটর</option>
              <option value="admin">অ্যাডমিন</option>
            </select>
          </Field>
          <label className="flex items-start gap-2 text-[13px]">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#a51c24]" checked={form.create} onChange={(e) => setForm({ ...form, create: e.target.checked })} />
            <span>লগইন অ্যাকাউন্ট তৈরি করে পাসওয়ার্ড সেট করার লিংক ইমেইলে পাঠান</span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
