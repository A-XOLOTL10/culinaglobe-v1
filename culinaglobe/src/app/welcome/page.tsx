import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerSupabase, getSignedInUserId } from '@/features/auth/supabaseServer';
import { AgeGateForm } from '@/features/auth/components/AgeGateForm';
import { safeNextPath } from '@/lib/auth/redirect';
import { countryOptions, toCountryCode } from '@/lib/geo/countries';

export const metadata: Metadata = {
  title: 'Welcome',
  robots: { index: false, follow: false },
};

/** First sign-in only: the age check. One screen, two fields. */
export default async function WelcomePage(props: PageProps<'/welcome'>) {
  const search = await props.searchParams;
  const next = safeNextPath(Array.isArray(search.next) ? search.next[0] : search.next);

  const supabase = await getServerSupabase();
  const userId = await getSignedInUserId(supabase);
  if (!supabase || !userId) redirect(`/sign-in?next=${encodeURIComponent('/welcome')}`);

  const { data: profile } = await supabase
    .from('profiles')
    .select('age_confirmed_at, display_name, country_code')
    .eq('id', userId)
    .maybeSingle();
  if (profile?.age_confirmed_at) redirect(next);

  const detected = toCountryCode((await headers()).get('x-vercel-ip-country'));
  const firstName = (profile?.display_name as string | null)?.split(' ')[0];

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-12">
      <div className="border-line bg-surface rounded-(--radius-lg) border p-6 sm:p-8">
        <p className="eyebrow text-accent">Almost there</p>
        <h1 className="display-italic mt-2 text-[2rem] leading-tight">
          Welcome{firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="text-text-muted mt-2 text-[15px] leading-relaxed">
          One quick check: the minimum age for an account depends on your country. We check your
          date of birth and then forget it — we only keep that you passed.
        </p>
        <AgeGateForm
          countries={countryOptions('en')}
          defaultCountry={(profile?.country_code as string | null) ?? detected ?? ''}
          next={next}
        />
      </div>
    </div>
  );
}
