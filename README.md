# SwarScreen 3.0

[Job board](https://swar-screen.vercel.app/) · [Recruiter portal](https://swar-screen.vercel.app/#recruiter)

## Candidates

Browse public jobs without signing in. Choose English or Hindi / Hinglish, tap **Speak** and try “Delivery jobs in Hyderabad above twenty thousand”, “Read job one”, “Save job two” or “Apply for job one”. Hindi examples include “हैदराबाद में डिलीवरी जॉब” and “पहली जॉब अप्लाई करो”. Search uses keyword, location, minimum monthly pay, experience and shift filters on SwarScreen listings. Numbers refer to the current results.

Create a candidate account to save jobs and applications. In My profile, dictate each field or type. Always check contact details. The downloadable PDF uses image-based pages so mixed-script text keeps the browser's shaping. The structured text is available to recruiters inside SwarScreen.

Review every field and the employer before sending. Tap Voice confirmation and say “Confirm application” or “आवेदन भेजो”. Saying “Cancel” aborts. If the browser does not provide speech recognition, use keyboard dictation with Search or the confirmation form. Use My applications to take a linked interview and refresh the stage. Edits to your saved profile do not change past applications.

## Recruiters

Use I’m hiring to register or sign in. Accounts are separate from candidate accounts. Select **Publish on the public job board** to add a listing. Share the **job application link** to collect profiles and interviews together. The interview-only link works without candidate registration and stores standalone answers separately. Legacy private links remain unlisted. Update the application stage manually to inform candidates. Closing a listing prevents new applications and interviews while preserving the existing records.

## Local setup and deployment

Use Node 22.14+ and npm ci. For an isolated local database in PowerShell:

```powershell
$env:SWAR_LOCAL_DB = "memory://"
npm run dev
```

Use a clean environment without DATABASE_URL or POSTGRES_URL for these tests. PGlite in memory resets on restart. For hosting, connect dedicated PostgreSQL via server-only DATABASE_URL or POSTGRES_URL with TLS. The app creates swar_ tables on first use. The production database is separate from previews. Vercel disables local storage.

Run npm run lint and npm run build. Test against an isolated local instance in a second terminal:

```powershell
$env:SWAR_TEST_URL = "http://127.0.0.1:3000"
node --experimental-strip-types --test tests/interviews.mjs tests/market.mjs tests/voice.mjs tests/v3.mjs
```

Integration tests create synthetic accounts, temporarily publish a test listing, apply, verify access and close the listing. The speech test simulates browser recognition events.

## Limitations

Speech depends on device, language and browser support. The browser may process speech online. SwarScreen stores submitted text and profile details, not audio. Listing information and candidate statements are self-reported. Never pay a recruiter to apply. Password recovery, employer verification, automatic data deletion and external application tracking are unavailable. Save credentials securely and set a retention process before collecting personal data.

## Discovery and coaching

Employer feeds use public Greenhouse and SmartRecruiters listings for India, cached for ten minutes. External saves refer to a listing ID and appear while it is in the feed. Finish external applications on the employer website. Only internal applications reach the recruiter portal.

Try “Driver jobs in Pune”, then “Only night shifts”. Clear filters resets context. Signed-in users can toggle ranking based on preferred roles, skills, location, pay and shifts. In My profile, open Improve experience to preview and accept an edit before saving.

Cloud suggestions require opt-in. The provider may retain submitted text for training. Keep personal data out of prompts. The server checks for zero input and output rates on the configured free model before using Vercel AI Gateway with deployment OIDC or a server-only AI_GATEWAY_API_KEY. Without access, local filtering and formatting remain available. The feed test requires network access. Check the reported AI mode separately when verifying a deployment.

The on-device assistant uses a small TF-IDF nearest-neighbour classifier for questions like “Compare these jobs”, “Which pays most?” and “Why this job?”. Résumé suggestions use conservative first-person edits and highlight relevant experience for follow-up. These features have limited vocabulary. Cloud generation also depends on account eligibility and may require a payment method even for zero-priced models.
