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
  paragraphs: string[];
  bullets?: string[];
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
const CONTACT = 'hello@culinaglobe.com';

const TERMS: LegalDoc = {
  slug: 'terms',
  title: 'Terms of Use',
  summary:
    'The rules for using CulinaGlobe — including the fact that you cook at your own risk and that our ingredient and allergen information is general guidance, not a guarantee.',
  status: 'draft',
  lastUpdated: LAST_UPDATED,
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
    'What personal data CulinaGlobe handles today. Today that is almost nothing — this notice will be updated before accounts, comments or partner features launch.',
  status: 'draft',
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      heading: 'Who we are',
      paragraphs: [
        `[legal entity name], [registered address], is responsible for personal data processed by CulinaGlobe. Contact: ${CONTACT}.`,
      ],
    },
    {
      heading: 'What we collect today',
      paragraphs: [
        'CulinaGlobe has no accounts yet. Your saved recipes and shopping list are stored only in your browser, on your device ("local storage"). We cannot see them. You can delete them at any time by clearing this site’s data in your browser settings.',
        'Like every website, our hosting provider records technical information — your IP address, browser type and the pages requested — to keep the service secure and working. [Retention period to be confirmed with the hosting provider.]',
      ],
    },
    {
      heading: 'Cookies and embedded videos',
      paragraphs: [
        'We do not set advertising or analytics cookies. Some recipes embed videos from YouTube or Vimeo. We use YouTube’s privacy-enhanced mode, which does not set cookies until you play a video. When you play one, YouTube (Google) or Vimeo receives your IP address and may set cookies under its own privacy policy.',
      ],
    },
    {
      heading: 'Your rights',
      paragraphs: [
        'Depending on where you live — for example under the Nigeria Data Protection Act 2023, the EU or UK GDPR, or Californian law — you may have the right to access, correct or delete personal data we hold about you, to object to its use, and to complain to your data-protection authority (in Nigeria, the Nigeria Data Protection Commission).',
      ],
    },
    {
      heading: 'Children',
      paragraphs: [
        'CulinaGlobe is not directed at children under 13. When accounts launch we will apply the minimum age required in each country.',
      ],
    },
    {
      heading: 'Changes',
      paragraphs: [
        'Before we launch accounts, comments, photo uploads, chef profiles or partner listings, we will update this notice to explain exactly what we collect, why, how long we keep it, and who we share it with.',
      ],
    },
  ],
};

export const LEGAL_DOCS: readonly LegalDoc[] = [TERMS, HEALTH, PRIVACY];

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((d) => d.slug === slug);
}
