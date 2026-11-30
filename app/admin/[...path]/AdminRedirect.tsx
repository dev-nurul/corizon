'use client';

import { useEffect } from 'react';

export default function AdminRedirect({ route }: { route: string }) {
  useEffect(() => {
    window.location.replace(`/admin#/${route}`);
  }, [route]);
  return null;
}
