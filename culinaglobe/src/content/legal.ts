/**
 * Legal pages, as structured content.
 *
 * STATUS: DRAFT. These were drafted from public guidance and need review by a
 * qualified lawyer in each country CulinaGlobe launches in before going live.
 * Text in [square brackets] is a placeholder for a business decision. Flip
 * `status` to 'final' only after that review — the page shows the status.
 *
 * Two deliberate drafting choices (see docs/RESEARCH.md → Legal):
 *  1. We do NOT claim to exclude liability for death or personal injury caused
 *     by our own negligence. Consumer law in the UK (Consumer Rights Act 2015
 *     s.65), the EU and elsewhere makes such a clause void, and a void clause
 *     undermines trust in the rest. Everything else is limited "to the fullest
 *     extent permitted by law".
 *  2. Health information is framed as general information, never advice, and
 *     every page that shows it links here.
 */

export interface LegalSection {
  heading: string;
  /** Anchor for links such as /privacy#cookies. Defaults to s1, s2, … */
  id?: string;
  paragraphs: string[];
  bullets?: string[];
  table?: { columns: string[]; rows: string[][] };
  /** Paragraphs shown after the bullets / table. */
  after?: string[];
}

export interface LegalDoc {
  slug: string;
  title: string;
  summary: string;
  status: 'draft' | 'final';
  lastUpdated: string;
  sections: LegalSection[];
}

const LAST_UPDATED = '2026-11-18';
const ACCOUNTS_UPDATED = '2026-12-10';
const CONTACT = 'hello@culinaglobe.com';

const TERMS: LegalDoc = {
  slug: 'terms',
  title: 'Terms of Use',
  summary:
    'The rules for using CulinaGlobe — including the fact that you cook at your own risk and that our ingredient and allergen information is general guidance, not a guarantee.',
  status: 'draft',
  lastUpdated: ACCOUNTS_UPDATED,
  sections: [
    {
      heading: '1. About these terms',
      paragraphs: [
        'CulinaGlobe is operated by [legal entity name], [registered address] ("we", "us"). By using the website or app you agree to these terms. If you do not agree, please do not use CulinaGlobe.',
      ],
    },
    {
      heading: '2. What CulinaGlobe is',
      paragraphs: [
        'CulinaGlobe publishes recipes for popular and special dishes from around the world, with cultural context, portion scaling, shopping lists, ingredient substitutes and — as they become available — chef videos, and listings of partner restaurants and stores. It is an information service. We do not prepare, sell or deliver food.',
      ],
    },
    {
      heading: '2A. Your account',
      id: 'accounts',
      paragraphs: [
        'You can use most of CulinaGlobe without an account. To create one you sign in with Google, with Apple (where offered) or with a one-time code sent to your email. There is no CulinaGlobe password.',
        'You must be at least the minimum age for an account in your country (never under 12; for example 13 in the United States and United Kingdom, 16 in some EU countries and 18 in Nigeria). We ask your date of birth once to check this and do not keep it. If you are under the minimum age, the account is deleted straight away, and you can still browse and cook without one.',
        'Keep access to your email or sign-in account secure — anyone who can read your email or use your Google or Apple account can sign in as you. Tell us at ' +
          CONTACT +
          ' if you think someone else has used your account.',
        'You can delete your account at any time from the account page; deletion is immediate and permanent. We may suspend or close an account that breaks these terms, is used to harm others or the service, or was created by someone under the minimum age.',
      ],
    },
    {
      heading: '3. You cook at your own risk',
      paragraphs: [
        'Cooking involves heat, sharp tools, raw ingredients and food that can cause illness if handled or stored badly. You are responsible for how you prepare, store and serve food, for the equipment you use, and for judging whether a dish and its ingredients are suitable for you and for the people you cook for.',
      ],
    },
    {
      heading: '4. Not medical, nutritional or dietary advice',
      paragraphs: [
        'Nothing on CulinaGlobe is medical, nutritional or dietary advice. If you have a medical condition, an allergy or intolerance, are pregnant, or follow a diet for health reasons, speak to a doctor or registered dietitian before relying on any recipe, ingredient or substitute.',
      ],
    },
    {
      heading: '5. Allergen, health and ingredient information',
      paragraphs: [
        'Allergen lists, health & safety notes and dietary tags (such as "vegetarian" or "gluten-free") are derived from the ingredient list we publish. They can be incomplete or wrong: brands differ, products change, ingredients can be cross-contaminated in factories and kitchens, and you may use a different product or a substitute. Always read the label of every product you use, every time. Do not rely on CulinaGlobe as your only source of allergen information.',
      ],
    },
    {
      heading: '6. Substitutes and alternative ingredients',
      paragraphs: [
        'Where an ingredient is hard to find in your country we may suggest an alternative. Substitutes are suggestions only. They can change the taste, texture, cooking time, allergens and safety of a dish. You are responsible for checking that a substitute is suitable, including reading its label for allergens.',
      ],
    },
    {
      heading: '7. Partner restaurants, stores and chefs',
      paragraphs: [
        'Restaurants, shops and chefs featured on CulinaGlobe are independent businesses and people. They — not CulinaGlobe — are responsible for the food they make or sell, its hygiene and safety, their own allergen information, prices, opening hours and availability. Always ask a restaurant directly about allergens before ordering.',
        'Where we are paid for a listing, or earn a commission when you buy, the listing is labelled as sponsored or as containing a paid link.',
      ],
    },
    {
      heading: '8. Videos and other websites',
      paragraphs: [
        'Some recipes include videos hosted by YouTube or Vimeo, and some pages link to other websites. Those services have their own terms and privacy policies, which apply when you use them. We are not responsible for their content or availability.',
        'Tutorial videos from YouTube are made by independent creators, not by CulinaGlobe, and are shown through YouTube API Services. By watching a YouTube video on CulinaGlobe you agree to be bound by the YouTube Terms of Service (https://www.youtube.com/t/terms). A video’s method, ingredients or safety advice may differ from our written recipe; the allergen and health information on our recipe page applies to our written recipe only.',
      ],
    },
    {
      heading: '9. Comments, photos and other content you post',
      paragraphs: [
        'When posting becomes available: you keep ownership of what you post, and you give us a worldwide, non-exclusive, royalty-free licence to host, display and share it on CulinaGlobe and its official channels. You must only post content you have the right to post.',
      ],
      bullets: [
        'Do not present health, allergy or safety claims as fact, or advise others to ignore food-safety guidance.',
        'Do not harass, threaten or discriminate against anyone.',
        'Do not post spam, advertising you have not told us about, or anything illegal.',
        'We may remove content or suspend accounts that break these rules. You can report content to ' +
          CONTACT +
          '.',
      ],
    },
    {
      heading: '10. Acceptable use',
      paragraphs: [
        'Do not attempt to disrupt, overload, scrape at scale, reverse-engineer or gain unauthorised access to CulinaGlobe, or to tamper with the data of other users or of the service.',
      ],
    },
    {
      heading: '11. Our content',
      paragraphs: [
        'Recipe text, photographs, videos we produce and the design of CulinaGlobe belong to us or our licensors. You may use them for your own personal, non-commercial cooking. Please ask before republishing them.',
      ],
    },
    {
      heading: '12. Our liability',
      paragraphs: [
        'Nothing in these terms excludes or limits our liability for death or personal injury caused by our negligence, for fraud, or for anything else that cannot be excluded or limited under the law that applies to you. Your statutory rights as a consumer are not affected.',
        'Subject to that, and to the fullest extent permitted by law: CulinaGlobe is provided "as is"; we do not guarantee that information on it is complete, accurate or suitable for you; and we are not liable for loss or harm arising from how you prepare, store or eat food, your choice of ingredients or substitutes, your reliance on allergen, health or dietary information, or the food, products or services of partner restaurants, stores or chefs. We are not liable for indirect or consequential losses.',
      ],
    },
    {
      heading: '13. Changes',
      paragraphs: [
        'We may update CulinaGlobe and these terms. If a change is significant we will say so on the site. The date at the top shows when these terms last changed.',
      ],
    },
    {
      heading: '14. Governing law',
      paragraphs: [
        'These terms are governed by the laws of [jurisdiction to be decided]. If you are a consumer, you also keep the protection of the mandatory laws of the country where you live.',
      ],
    },
    {
      heading: '15. Contact',
      paragraphs: [`Questions about these terms: ${CONTACT}.`],
    },
  ],
};

const HEALTH: LegalDoc = {
  slug: 'health-and-allergens',
  title: 'Health & Allergy Notice',
  summary:
    'What our allergen, health and dietary information means, what it cannot tell you, and what to do in an emergency.',
  status: 'draft',
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      heading: 'What we show on every recipe',
      paragraphs: [],
      bullets: [
        '"Contains" — which of the 14 major allergens recognised in the UK and EU appear in the listed ingredients: gluten, crustaceans, eggs, fish, peanuts, soy, milk, tree nuts, celery, mustard, sesame, sulphites, lupin and molluscs. This also covers the 9 major allergens recognised in the United States.',
        'Health & safety notes — general food-safety guidance for ingredients that need it, such as raw poultry, eggs, alcohol and very hot chillies.',
        'Dietary tags — checked automatically against the ingredient list, including optional ingredients.',
        'Substitutes — each one states what changes and, where we know them, its allergens.',
      ],
    },
    {
      heading: 'What we cannot know',
      paragraphs: [
        'Our information comes only from the ingredients we list. We cannot see the brand you buy, how it was made, whether it was cross-contaminated in a factory or kitchen, or what you substitute. Recipes, videos and comments from chefs and other users, and food from partner restaurants, may differ from our published ingredient list.',
      ],
    },
    {
      heading: 'If you or someone you cook for has a food allergy',
      paragraphs: [],
      bullets: [
        'Read the label of every product, every time — recipes change.',
        'At a restaurant, tell the staff about the allergy and ask them directly; do not rely on CulinaGlobe listings.',
        'Carry any medication you have been prescribed, such as an adrenaline auto-injector.',
      ],
    },
    {
      heading: 'In an emergency',
      paragraphs: [
        'Signs of a severe allergic reaction (anaphylaxis) include difficulty breathing, wheezing, swelling of the throat or tongue, feeling faint, and collapse. Use an adrenaline auto-injector if one has been prescribed, and call your local emergency number immediately.',
      ],
    },
    {
      heading: 'People at higher risk from food poisoning',
      paragraphs: [
        'People who are pregnant, children under five, adults over 65 and anyone with a weakened immune system should take extra care with raw or undercooked eggs, meat, poultry and seafood, and with unpasteurised dairy. Follow the advice of your doctor and your national food-safety authority.',
      ],
    },
    {
      heading: 'General information, not medical advice',
      paragraphs: [
        'This information is general. It is not medical, nutritional or dietary advice and does not replace advice from a doctor or registered dietitian.',
      ],
    },
    {
      heading: 'Tell us about a mistake',
      paragraphs: [
        `If you think a recipe lists an ingredient, allergen or safety note wrongly, email ${CONTACT}. We correct errors quickly and, where a recipe was wrong about safety, we show a correction notice on it.`,
      ],
    },
  ],
};

const PRIVACY: LegalDoc = {
  slug: 'privacy',
  title: 'Privacy Notice',
  summary:
    'What CulinaGlobe collects, why, where it is stored, who it is shared with, how long we keep it, and how to delete it — including exactly what we receive when you sign in with Google. Your allergies and health information never leave your device.',
  status: 'draft',
  lastUpdated: ACCOUNTS_UPDATED,
  sections: [
    {
      heading: '1. Who we are',
      id: 'who-we-are',
      paragraphs: [
        `CulinaGlobe ("we", "us") is a recipe website for popular and special dishes from around the world. [Legal entity name], [registered address], is the controller responsible for the personal data described here. Contact us about privacy at ${CONTACT}.`,
      ],
    },
    {
      heading: '2. The short version',
      id: 'summary',
      paragraphs: [],
      bullets: [
        'You can browse and cook on the website without an account. The installable CulinaGlobe app (added to your home screen) asks you to sign in first, so your kitchen is kept with your account. An account needs only an email address — there is no password.',
        'If you sign in with Google we receive your name, email address, profile picture and Google account ID — nothing else. We do not see your Google password, Gmail, contacts, Drive or YouTube history.',
        'Your saved recipes, shopping list and taste preferences are kept in your account, so they follow you to every device.',
        'Your allergies, diet, health needs and where you stopped in a recipe are stored only on your device. We never receive them.',
        'We measure time on site and which dishes you open only if you press "Accept" on the cookie banner. You can turn this off at any time.',
        'We do not sell your personal data, and we never use health or allergy information for advertising.',
        'You can delete your account and everything we hold about it in one step, from your account page.',
      ],
    },
    {
      heading: '3. What we collect and why',
      id: 'what-we-collect',
      paragraphs: [],
      table: {
        columns: ['Information', 'Where it comes from', 'Why we use it', 'Legal basis'],
        rows: [
          [
            'Account details: email address, name, profile picture link, and the ID of your Google or Apple account',
            'You, or Google / Apple when you sign in with them',
            'To create your account, sign you in, and show your name and picture on your account page',
            'Contract (providing the account you asked for)',
          ],
          [
            'Age check result: that you passed, when, the minimum age applied, and your country',
            'The one-time age question after your first sign-in',
            'To meet the minimum age for accounts in your country. We check your date of birth and then discard it — we do not store it',
            'Legal obligation',
          ],
          [
            'Your kitchen: saved recipes, your shopping list, and taste preferences (favourite cuisines, spice level, cooking skill, units, whether to personalise)',
            'You, when you use those features while signed in',
            'To keep them in your account and show them on every device you sign in on',
            'Contract',
          ],
          [
            'Activity (only if you accept): visit start and end, seconds you were active, pages and dishes viewed, dishes saved, how far you watched a video, what you typed in search, whether you installed or opened the CulinaGlobe app from your home screen, device type, operating system, browser, and country (worked out from your IP address — never your precise location)',
            'Your browser, while you use CulinaGlobe',
            'To understand what people cook and improve the site; to show each signed-in user their own activity; later, to measure and keep ads relevant (see section 9)',
            'Consent — withdraw it any time',
          ],
          [
            'Technical logs: IP address, browser type, pages requested, errors',
            'Your browser, recorded by our hosting provider',
            'To keep the service working and secure, and to stop abuse',
            'Legitimate interests (security)',
          ],
          ['Messages you send us', 'You', 'To answer you', 'Legitimate interests / contract'],
        ],
      },
      after: [
        'We do not collect passwords, payment details, precise location, your contacts, or any health, allergy or diet information.',
      ],
    },
    {
      heading: '4. Signing in with Google — how we use Google user data',
      id: 'google',
      paragraphs: [
        'When you choose "Continue with Google", or tap the Google sign-in prompt ("One Tap"), Google asks your permission and then shares with CulinaGlobe only the basic profile information covered by the "openid", "email" and "profile" permissions: your name, email address, whether Google has verified that email, your profile picture, and your Google account ID. We do not request any other Google data.',
      ],
      bullets: [
        'Access: we receive this information once at each sign-in, through our authentication provider, Supabase.',
        'Use: only to create your CulinaGlobe account, sign you in, keep your account secure, and show your name and picture to you on your account page. We do not use Google user data for advertising, we do not sell it, and we do not use it to train artificial-intelligence models.',
        'Storage: it is stored in our Supabase authentication database (section 10), protected as described in section 13, and kept until you delete your account.',
        'Sharing: we do not share or transfer Google user data with anyone, except the service providers that host CulinaGlobe for us (Supabase, Vercel) and where the law requires it.',
        'Deletion: delete your account from your account page and your Google user data is deleted from our systems at once. You can also remove CulinaGlobe’s access at any time at myaccount.google.com/connections.',
      ],
      after: [
        'CulinaGlobe’s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.',
      ],
    },
    {
      heading: '5. Signing in with Apple or an email code',
      id: 'apple-and-email',
      paragraphs: [
        'Where "Sign in with Apple" is offered, Apple shares your name (the first time only) and either your email address or a private relay address Apple creates for you. We use them in the same limited way as Google data above.',
        'If you sign in with your email, we send a one-time code to that address through our email delivery provider. The code expires after a short time and can only be used once.',
      ],
    },
    {
      heading: '6. What stays only on your device',
      id: 'on-device',
      paragraphs: [
        'These are stored in your browser’s own storage (IndexedDB) on the device you use. They are never sent to us, so we cannot see, share or lose them:',
      ],
      bullets: [
        'Your health-related food information: allergies, foods to avoid, diets (such as gluten-free or dairy-free, which can reveal a medical condition) and needs such as pregnancy-safe or low-salt. Setting these up requires an account, so only you can change them — but they never leave the device.',
        '"Continue where you left off" positions — how far you read or watched a recipe (stored compressed).',
      ],
      after: [
        'Because they are only on your device, they are not copied to your other devices, and clearing this site’s data in your browser deletes them. Deleting your account from a device also clears them on that device.',
        'Your device also keeps a working copy of your saved recipes and shopping list, so they open instantly and work offline. It is removed from the device when you sign out.',
      ],
    },
    {
      heading: '7. How we use information',
      id: 'how-we-use',
      paragraphs: [],
      bullets: [
        'To provide CulinaGlobe and your account, and to keep you signed in.',
        'To apply the minimum age for accounts in your country.',
        'With your consent, to measure how CulinaGlobe is used and improve it — for example which dishes people open and how long they spend cooking along.',
        'To keep the service secure, prevent abuse and fix problems.',
        'To meet legal obligations and respond to lawful requests.',
      ],
      after: [
        'We do not make decisions about you that have legal or similarly significant effects using automated processing.',
      ],
    },
    {
      heading: '8. Cookies and similar technologies',
      id: 'cookies',
      paragraphs: [
        'Essential cookies keep you signed in and remember your cookie choice; the site cannot work without them, so they are always on. Analytics cookies are set only after you press "Accept".',
      ],
      table: {
        columns: ['Name', 'What it does', 'Type', 'How long'],
        rows: [
          [
            'sb-…-auth-token',
            'Keeps you signed in (holds your sign-in session)',
            'Essential',
            'Until you sign out; renewed while you use the site',
          ],
          [
            'sb-…-code-verifier',
            'Protects a Google or Apple sign-in while it is in progress',
            'Essential',
            'A few minutes',
          ],
          ['cg_consent', 'Remembers your cookie choice', 'Essential', '12 months'],
          [
            'cg_vid',
            'A random visitor ID, so visits from the same browser can be counted together',
            'Analytics (only after "Accept")',
            '13 months',
          ],
          [
            'cg_sid',
            'Groups one visit together for time-on-site',
            'Analytics (only after "Accept")',
            '30 minutes after your last activity',
          ],
        ],
      },
      after: [
        'Google sign-in prompt: if you accepted cookies, or when you open the sign-in page, we load Google’s sign-in script from accounts.google.com so Google can offer "Continue as …". Google may read or set its own cookies under Google’s Privacy Policy.',
        'Videos: recipe videos are embedded from YouTube (in privacy-enhanced mode, which sets no cookies until you press play) or Vimeo. When you play one, YouTube (Google) or Vimeo receives your IP address and may set cookies under its own privacy policy.',
        'CulinaGlobe uses YouTube API Services to find and show cooking tutorials. When you watch a YouTube video here, the YouTube Terms of Service (https://www.youtube.com/t/terms) and the Google Privacy Policy (https://policies.google.com/privacy) apply to that video. CulinaGlobe does not access, store or share any data from your YouTube or Google account through YouTube API Services; we only store public information about the videos themselves (title, channel, length, chapters), which we refresh or delete within 30 days.',
        'To change your choice, use "Measure my activity" on your account page, or clear this site’s cookies in your browser — the banner will ask again.',
      ],
    },
    {
      heading: '9. Advertising',
      id: 'advertising',
      paragraphs: [
        'CulinaGlobe does not show ads yet. We plan to show ads from food and ingredient brands, chosen by the country you browse from and by the dish on screen. When we do:',
      ],
      bullets: [
        'Health, allergy and diet information will never be used to choose ads — it never leaves your device.',
        'Activity data will be used to measure and tailor ads only if you have accepted analytics cookies.',
        'Advertisers will receive only totals (for example "1,200 people saw this ad in Ghana"), never your name, email or individual activity.',
        'We will update this notice, and ask again where the law requires, before ads start.',
      ],
    },
    {
      heading: '10. Who we share information with',
      id: 'sharing',
      paragraphs: [
        'We do not sell or rent personal data. We share it only with service providers that run CulinaGlobe for us, under contracts that let them use it only on our instructions:',
      ],
      table: {
        columns: ['Provider', 'What they do for us', 'What they handle'],
        rows: [
          [
            'Supabase',
            'Database and sign-in (authentication)',
            'Account details, age check result, saved recipes, shopping list, taste preferences, activity (if you accepted)',
          ],
          ['Vercel', 'Hosts the website', 'Technical logs (IP address, browser, pages requested)'],
          [
            'Google / Apple',
            'Sign-in, only if you choose them',
            'They already hold your account; they learn that you signed in to CulinaGlobe',
          ],
          ['[Email delivery provider]', 'Sends sign-in codes', 'Your email address'],
          [
            'Cloudflare (Turnstile)',
            'Checks that a real person, not an automated script, is signing in',
            'IP address and technical signals from your browser, at sign-in only; not used for advertising',
          ],
          [
            'YouTube / Vimeo',
            'Play recipe videos, only when you press play',
            'IP address, their own cookies',
          ],
        ],
      },
      after: [
        'We may also disclose information if the law requires it, to protect people’s safety or our legal rights, or as part of a merger or sale of CulinaGlobe (in which case this notice would continue to apply).',
      ],
    },
    {
      heading: '11. International transfers',
      id: 'transfers',
      paragraphs: [
        'Our providers may process data outside your country, including in the European Union and the United States [Supabase project region to be confirmed]. Where data protection law requires, these transfers are covered by appropriate safeguards such as the providers’ data processing agreements and standard contractual clauses.',
      ],
    },
    {
      heading: '12. How long we keep information',
      id: 'retention',
      paragraphs: [],
      table: {
        columns: ['Information', 'Kept for'],
        rows: [
          ['Account details and age check result', 'Until you delete your account'],
          [
            'Saved recipes, shopping list, taste preferences',
            'Until you remove them, or delete your account',
          ],
          ['Individual activity events (pages, dishes, videos, searches)', '180 days'],
          ['Visit totals (time on site) of signed-in users', 'Until you delete your account'],
          ['Visit totals of people not signed in', '400 days'],
          ['Hosting logs', '[As set by Vercel — to be confirmed]'],
          ['Messages to us', 'Up to 2 years after the conversation ends'],
        ],
      },
      after: [
        'When you delete your account, your profile, visit totals and activity are deleted immediately. Backups held by our providers are overwritten on their normal cycle.',
      ],
    },
    {
      heading: '13. How we protect information',
      id: 'security',
      paragraphs: [],
      bullets: [
        'Everything is sent over encrypted connections (HTTPS).',
        'There are no passwords to steal: sign-in uses Google, Apple or a one-time email code that expires.',
        'Sign-in uses PKCE and one-time nonces, so intercepted sign-in links or tokens cannot be reused.',
        'Our database enforces row-level security: each signed-in person can read only their own records, and analytics records can be written only by our server.',
        'Secret keys live only on our servers, never in the website code sent to your browser; analytics cookies cannot be read by page scripts.',
        'Only the people who run CulinaGlobe can see the admin reports and staff pages; each request is checked against a fixed staff list on our server.',
        'To stop automated scripts, sign-in may use a bot check (Cloudflare Turnstile) and we limit how often codes can be requested. The IP address used for these limits is held in memory for a few minutes and not stored.',
      ],
      after: [
        'No system is perfectly secure. If a breach affects your personal data, we will tell you and the relevant authority as the law requires.',
      ],
    },
    {
      heading: '14. Your rights and choices',
      id: 'your-rights',
      paragraphs: [
        'Depending on where you live — for example under the Nigeria Data Protection Act 2023, the EU or UK GDPR, or Californian law — you have the right to:',
      ],
      bullets: [
        'Access your data — your account page shows what we have recorded; email us for a full copy.',
        'Correct it — change your name on your account page, or ask us.',
        'Delete it — use "Delete my account" on your account page; it takes effect immediately.',
        'Withdraw consent to activity measurement at any time, using "Measure my activity" on your account page.',
        'Object to or restrict how we use your data, and receive it in a portable format.',
        `Complain to a data protection authority — in Nigeria, the Nigeria Data Protection Commission (NDPC); in the UK, the ICO; in the EU, your local authority. We would appreciate the chance to help first at ${CONTACT}.`,
      ],
      after: [
        'We answer requests within one month and may ask you to confirm the request from your account’s email address.',
      ],
    },
    {
      heading: '15. Children',
      id: 'children',
      paragraphs: [
        'CulinaGlobe accounts are only for people who have reached the minimum age in their country — never under 12; for example 13 in the United States and the United Kingdom, 16 in some EU countries and 18 in Nigeria. If someone under that age tries to sign up, the account is deleted immediately and we keep nothing about them. Anyone can browse and cook without an account. If you believe a child has an account, contact us and we will delete it.',
      ],
    },
    {
      heading: '16. Changes to this notice',
      id: 'changes',
      paragraphs: [
        'We will update this notice when we change what we collect or how we use it — for example before ads, comments, photo uploads or chef profiles launch. The date at the top shows the latest version. If a change is significant we will tell you on the site or by email before it applies.',
      ],
    },
    {
      heading: '17. Contact',
      id: 'contact',
      paragraphs: [
        `Privacy questions and requests: ${CONTACT}. Post: [legal entity name], [registered address].`,
      ],
    },
  ],
};

export const LEGAL_DOCS: readonly LegalDoc[] = [TERMS, HEALTH, PRIVACY];

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((d) => d.slug === slug);
}
