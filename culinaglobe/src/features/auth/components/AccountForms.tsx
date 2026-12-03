'use client';

import { useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { SERVER_SNAPSHOT, write } from '@/lib/data/guest/guestStore';
import { Button } from '@/components/ui/Button';
import { saveConsent } from '@/features/consent/consentClient';
import { clearFoodProfile } from '@/features/profile/deviceProfileStore';
import { clearResume } from '@/features/resume/resumeStore';
import { notify } from '@/features/notify/notify';
import { clearDeviceKitchen } from '@/features/kitchen/KitchenSync';
import { getBrowserSupabase } from '../supabaseBrowser';
import { deleteAccount, updateDisplayName } from '../actions';

/** Sign out here, or on every device — with a confirmation either way. */
export function SignOutButtons() {
  const router = useRouter();
  const [pending, start] = useTransition();

  function run(scope: 'local' | 'global') {
    start(async () => {
      // Signing out in the browser clears the session cookies and tells
      // every open tab at once. The device's copy of the kitchen is cleared
      // too — it is safe in the account, and the next person on a shared
      // device must not see it.
      await getBrowserSupabase()?.auth.signOut({ scope });
      clearDeviceKitchen();
      notify({
        title: scope === 'global' ? 'Signed out on all devices' : 'Signed out',
        description:
          scope === 'global'
            ? 'Every phone, tablet and computer will need to sign in again.'
            : 'Your saved recipes stay on this device.',
      });
      router.replace('/');
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run('local')}
        className="border-line hover:bg-surface-2 inline-flex h-10 items-center gap-2 rounded-(--radius-sm) border px-4 text-sm disabled:opacity-50"
      >
        <LogOut size={15} aria-hidden /> Sign out
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run('global')}
        className="border-line hover:bg-surface-2 inline-flex h-10 items-center gap-2 rounded-(--radius-sm) border px-4 text-sm disabled:opacity-50"
      >
        <MonitorSmartphone size={15} aria-hidden /> Sign out on all devices
      </button>
    </div>
  );
}

export function NameForm({ initial }: { initial: string }) {
  const [name, setName] = useState(initial);
  const [savedName, setSavedName] = useState(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setStatus(null);
        start(async () => {
          const r = await updateDisplayName({ name });
          if (!r.ok) {
            // Errors stay next to the field, where the fix happens.
            setStatus(r.message);
            return;
          }
          setSavedName(name.trim());
          notify({ title: 'Name updated', description: `You appear as ${name.trim()}.` });
        });
      }}
      className="flex flex-wrap items-end gap-2"
    >
      <div className="grid min-w-0 flex-1 gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          Display name
        </label>
        <input
          id={id}
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className="border-line bg-surface-2 focus:border-line-strong h-10 rounded-(--radius-sm) border px-3 text-[15px] focus:outline-none"
        />
      </div>
      <Button type="submit" variant="secondary" disabled={pending || name.trim() === savedName}>
        Save
      </Button>
      {status ? (
        <p role="alert" className="text-danger w-full text-[13px]">
          {status}
        </p>
      ) : null}
    </form>
  );
}

export function TrackingToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();

  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={on}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setOn(next);
          start(async () => {
            await saveConsent(next ? 'all' : 'essential');
            notify({
              id: 'consent',
              icon: 'info',
              title: next ? 'Activity measurement on' : 'Activity measurement off',
              description: next
                ? 'Thank you — this helps us improve CulinaGlobe.'
                : 'Nothing more will be recorded from this device.',
            });
          });
        }}
        className="accent-accent mt-1 h-4 w-4"
      />
      <span>
        <span className="block text-[15px] font-medium">Measure my activity</span>
        <span className="text-text-muted block text-[13.5px]">
          Time on site and which dishes you open, to improve CulinaGlobe and, later, keep ads
          relevant. Turning this off stops it at once on this device.
        </span>
      </span>
    </label>
  );
}

export function DeleteAccountForm() {
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();
  const router = useRouter();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        start(async () => {
          const r = await deleteAccount({ confirm });
          if (!r.ok) {
            setMessage(r.message);
            return;
          }
          // Also wipe what this device holds for the account.
          write(() => ({ ...SERVER_SNAPSHOT }));
          await Promise.allSettled([clearFoodProfile(), clearResume()]);
          notify({
            title: 'Account deleted',
            description: 'Everything we held about you, and this device’s data, has been removed.',
          });
          router.replace('/');
          router.refresh();
        });
      }}
      className="grid gap-3"
    >
      <p className="text-text-muted text-[14px] leading-relaxed">
        This permanently deletes your account, your profile and all activity we recorded. It cannot
        be undone. Saved recipes and your food profile on this device are cleared too.
      </p>
      <label htmlFor={id} className="text-sm font-medium">
        Type DELETE to confirm
      </label>
      <input
        id={id}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        autoComplete="off"
        className="border-line bg-surface-2 focus:border-line-strong h-10 max-w-xs rounded-(--radius-sm) border px-3 font-mono focus:outline-none"
      />
      {message ? (
        <p role="alert" className="text-danger text-[13.5px]">
          {message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || confirm !== 'DELETE'}
        className="bg-danger h-10 w-fit rounded-(--radius-sm) px-4 text-sm font-medium text-black disabled:opacity-50"
      >
        {pending ? 'Deleting…' : 'Delete my account'}
      </button>
    </form>
  );
}
