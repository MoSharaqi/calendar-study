'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Card, ErrorBanner } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { listTimeZones } from '@/lib/timezone';
import type { ProfileRow } from '@/server/db/types';

export function ProfileForm({ profile, email }: { profile: ProfileRow; email: string | null }) {
  const router = useRouter();
  const zones = useMemo(() => listTimeZones(), []);
  const [form, setForm] = useState({
    display_name: profile.display_name,
    timezone: profile.timezone,
    default_session_minutes: profile.default_session_minutes,
    active_semester: profile.active_semester ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  const detected =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      await api('/api/profile', 'PATCH', {
        ...form,
        active_semester: form.active_semester || null,
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card title="Profile & time zone">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <ErrorBanner message={error} />
        </div>
        <Input
          label="Display name"
          value={form.display_name}
          maxLength={100}
          required
          onChange={(e) => setForm({ ...form, display_name: e.target.value })}
        />
        {email && <Input label="Email" value={email} disabled hint="Your sign-in address." />}
        <Select
          label="Time zone"
          value={form.timezone}
          onChange={(e) => setForm({ ...form, timezone: e.target.value })}
          hint={
            detected && detected !== form.timezone ? (
              <button
                type="button"
                className="text-brand-700 font-medium underline"
                onClick={() => setForm({ ...form, timezone: detected })}
              >
                Use this device’s zone ({detected})
              </button>
            ) : (
              'Calendar, routine and dashboard days follow this zone.'
            )
          }
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll('_', ' ')}
            </option>
          ))}
        </Select>
        <Input
          label="Active semester"
          value={form.active_semester}
          maxLength={100}
          placeholder="e.g. Spring 2027"
          onChange={(e) => setForm({ ...form, active_semester: e.target.value })}
        />
        <Input
          label="Default study session (minutes)"
          type="number"
          min={10}
          max={240}
          value={form.default_session_minutes}
          onChange={(e) => setForm({ ...form, default_session_minutes: Number(e.target.value) })}
        />
        <div className="flex items-end gap-3 sm:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : 'Save profile'}
          </Button>
          {saved && (
            <span role="status" className="text-sm text-emerald-800">
              Saved
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
