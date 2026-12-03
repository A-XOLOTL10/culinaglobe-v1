'use client';

import { useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { confirmAge } from '../actions';
import { notify } from '@/features/notify/notify';

export function AgeGateForm({
  countries,
  defaultCountry,
  next,
}: {
  countries: { code: string; name: string }[];
  defaultCountry: string;
  next: string;
}) {
  const router = useRouter();
  const [dob, setDob] = useState('');
  const [country, setCountry] = useState(defaultCountry);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = { dob: useId(), country: useId(), msg: useId() };
  const today = new Date().toISOString().slice(0, 10);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await confirmAge({ dateOfBirth: dob, country, next });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      // The under-age path also returns ok (to /sign-in with an explanation
      // there), so only celebrate when the account was kept.
      if (!result.redirectTo.startsWith('/sign-in')) {
        notify({ title: 'You’re all set', description: 'Welcome to CulinaGlobe.' });
      }
      router.replace(result.redirectTo);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      {message ? (
        <p
          id={ids.msg}
          role="alert"
          className="border-danger/40 bg-danger-soft rounded-(--radius-sm) border p-3 text-[13.5px]"
        >
          {message}
        </p>
      ) : null}

      <div className="grid gap-2">
        <label htmlFor={ids.dob} className="text-sm font-medium">
          Date of birth
        </label>
        <input
          id={ids.dob}
          type="date"
          required
          max={today}
          min="1900-01-01"
          autoComplete="bday"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          className="border-line bg-surface-2 focus:border-line-strong h-12 rounded-(--radius-sm) border px-4 text-[15px] [color-scheme:dark] focus:outline-none"
        />
      </div>

      <div className="grid gap-2">
        <label htmlFor={ids.country} className="text-sm font-medium">
          Country you live in
        </label>
        <select
          id={ids.country}
          required
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          autoComplete="country"
          className="border-line bg-surface-2 focus:border-line-strong h-12 rounded-(--radius-sm) border px-3 text-[15px] focus:outline-none"
        >
          <option value="" disabled>
            Choose a country
          </option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <p className="text-text-dim text-[12.5px]">
          You can change this later. It also decides which dishes show as “popular near you”.
        </p>
      </div>

      <Button type="submit" size="lg" block disabled={pending || !dob || !country}>
        {pending ? 'Checking…' : 'Continue'}
      </Button>
    </form>
  );
}
