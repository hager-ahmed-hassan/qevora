// config.js — the one place the product's identity lives, plus the backend.
// Renaming the product: edit PRODUCT.name and PRODUCT.taglines here, then run
// `node tools/make-manifest.mjs` (it rewrites the manifest and the static
// title/meta tags in index.html). Nothing else needs to change: every screen,
// the share card, the install prompt and the About text read from here.

export const PRODUCT = {
    name: 'SkillQuest',
    taglines: {
        ar: 'تعلّم أي مهارة على شكل لعبة',
        en: 'Learn any skill as a game',
        fr: 'Apprends n’importe quelle compétence comme un jeu',
        es: 'Aprende cualquier habilidad como un juego',
    },
};

// The Supabase project behind the optional account: sign-in and progress sync.
// The publishable key is safe in a browser; row level security keeps each
// person's row to themselves.
export const SUPABASE = {
    url: 'https://knvflszbokyqjwcrwntn.supabase.co',
    key: 'sb_publishable_0tl_8dPzYxu0_N8SunDn7g_WGlUPMJq',
    // Flipped on once the Google provider is configured in Supabase. Until
    // then the button stays hidden instead of leading to an error page.
    googleEnabled: false,
};
