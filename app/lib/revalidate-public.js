import { revalidatePath } from 'next/cache';

export function revalidatePublicPaths(...paths) {
  for (const raw of paths) {
    const clean = String(raw || '').replace(/\/+$/, '') || '/';
    const withSlash = clean === '/' ? '/' : `${clean}/`;
    try { revalidatePath(clean, 'page'); } catch {}
    try { revalidatePath(withSlash); } catch {}
  }
}
