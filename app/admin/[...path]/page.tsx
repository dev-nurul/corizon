import type { Metadata } from 'next';
import AdminRedirect from './AdminRedirect';

export const metadata: Metadata = { title: 'অ্যাডমিন', robots: { index: false, follow: false } };

/** /admin/articles, /admin/ads, … → the admin app's own routes (/admin#/articles). */
export default async function AdminPathPage({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return <AdminRedirect route={path.map(encodeURIComponent).join('/')} />;
}
