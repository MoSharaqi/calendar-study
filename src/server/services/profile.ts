import 'server-only';

import type { Db } from '../db/client';
import type { ProfileRow } from '../db/types';
import type { ProfileUpdate } from '../validation/profile';
import { one } from './_db';

const PROFILE_COLUMNS =
  'id, display_name, timezone, default_session_minutes, break_buffer_minutes, active_semester, created_at, updated_at';

export async function getProfile(db: Db, userId: string): Promise<ProfileRow> {
  return one<ProfileRow>(
    await db.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).single(),
    'Profile',
  );
}

export async function updateProfile(
  db: Db,
  userId: string,
  patch: ProfileUpdate,
): Promise<ProfileRow> {
  return one<ProfileRow>(
    await db.from('profiles').update(patch).eq('id', userId).select(PROFILE_COLUMNS).single(),
    'Profile',
  );
}
