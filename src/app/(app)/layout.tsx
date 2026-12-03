import { AppShell } from '@/components/layout/AppShell';
import { requireUserOrRedirect } from '@/server/db/client';
import { getProfile } from '@/server/services/profile';

/** Authenticated shell for the nine primary routes. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, userId } = await requireUserOrRedirect();
  const profile = await getProfile(db, userId);
  return <AppShell displayName={profile.display_name}>{children}</AppShell>;
}
