import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSupabase } from '@/features/auth/supabaseServer';
import {
  DeleteAccountForm,
  NameForm,
  SignOutButtons,
  TrackingToggle,
} from '@/features/auth/components/AccountForms';
import { formatMinutes } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Your account',
  robots: { index: false, follow: false },
};

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  apple: 'Apple',
  email: 'Email code',
};

export default async function AccountPage() {
  const supabase = await getServerSupabase();
  // getUser() asks Supabase directly (not just the cookie) — right for a page
  // that shows account details and offers deletion.
  const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const user = data.user;
  if (!supabase || !user) redirect('/sign-in?next=/account');

  const [{ data: profile }, { data: sessions }] = await Promise.all([
    supabase
      .from('profiles')
      .select('display_name, country_code, analytics_consent, age_confirmed_at, created_at')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.from('visit_sessions').select('active_seconds').limit(5000),
  ]);
  if (profile && !profile.age_confirmed_at) redirect('/welcome?next=/account');

  const providers = [...new Set((user.identities ?? []).map((i) => i.provider))];
  const visits = sessions?.length ?? 0;
  const minutes = Math.round(
    (sessions ?? []).reduce((sum, s) => sum + (s.active_seconds as number), 0) / 60,
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <p className="eyebrow text-accent">Your account</p>
        <h1 className="display-italic mt-2 text-[2rem] leading-tight">
          {(profile?.display_name as string | null) ?? 'Welcome'}
        </h1>
        <p className="text-text-muted mt-1 text-[14px]">{user.email}</p>
      </header>

      <Section title="Profile">
        <NameForm initial={(profile?.display_name as string | null) ?? ''} />
        <p className="text-text-dim mt-3 text-[13px]">
          Signs in with: {providers.map((p) => PROVIDER_NAMES[p] ?? p).join(', ') || 'Email code'}
          {profile?.country_code ? ` · Country: ${profile.country_code as string}` : ''}
        </p>
      </Section>

      <Section title="Privacy">
        <TrackingToggle initial={profile?.analytics_consent === true} />
        <p className="text-text-dim mt-3 text-[13px]">
          What we have recorded for you: {visits} {visits === 1 ? 'visit' : 'visits'},{' '}
          {formatMinutes(minutes)} of active time. Your saved recipes and shopping list are in your
          account; your allergies and health needs stay on your device — we never receive them.{' '}
          <Link href="/privacy" className="underline">
            Privacy Notice
          </Link>
        </p>
      </Section>

      <Section title="Devices">
        <SignOutButtons />
      </Section>

      <Section title="Delete account" danger>
        <DeleteAccountForm />
      </Section>
    </div>
  );
}

function Section({
  title,
  danger,
  children,
}: {
  title: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`bg-surface rounded-(--radius-lg) border p-5 sm:p-6 ${danger ? 'border-danger/40' : 'border-line'}`}
    >
      <h2 className="mb-4 text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}
