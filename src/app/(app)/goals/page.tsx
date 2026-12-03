import type { Metadata } from 'next';
import { GoalsManager } from '@/components/goals/GoalsManager';
import { requireUserOrRedirect } from '@/server/db/client';
import { listGoals } from '@/server/services/goals';
import { getProfile } from '@/server/services/profile';

export const metadata: Metadata = { title: 'Personal Goals' };

export default async function GoalsPage() {
  const { db, userId } = await requireUserOrRedirect();
  const [goals, profile] = await Promise.all([listGoals(db, userId), getProfile(db, userId)]);
  return <GoalsManager goals={goals} timezone={profile.timezone} />;
}
