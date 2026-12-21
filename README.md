# SwarScreen

Voice and text interviews for frontline hiring, with English and Hindi/Hinglish prompts.

## Recruiter and candidate workflow

1. Create a recruiter account with a unique username and a password of at least 12 characters. Save these securely. There is no email recovery.
2. Set the role, city and default language, then create the interview. Only share the candidate link shown in the dashboard. The URL includes the entire `#join/…` fragment.
3. Candidates open the HTTPS link without an account, enter a name or ID, choose a language and answer three questions. Rule-based follow-ups are optional. Candidates can edit their responses before submitting.
4. Sign in with the original recruiter account, open My interviews and refresh results. The owner can permanently close a link while retaining submitted responses.

Speech features depend on the device and browser. The browser may process speech online. SwarScreen stores submitted text, not microphone recordings. Names, IDs and responses are self-reported. Review the responses manually.

## Setup

Use Node 22.14+ and run `npm ci`. For local development in PowerShell:

```powershell
$env:SWAR_LOCAL_DB = "memory://"
npm run dev
```

Local PGlite memory resets on restart. To persist locally use a path under the ignored .swar-data directory. The original JSON demo links are not imported or available through the authenticated dashboard.

For hosted environments connect a dedicated PostgreSQL database through the server-only DATABASE_URL or POSTGRES_URL environment variable. Use the provider's pooled TLS URL. Set it before deploying to Vercel. Never expose it with a NEXT_PUBLIC_ prefix. The app creates its swar_ tables on first request and requires DDL privileges. Production on Vercel disables local storage. Keep preview databases separate from production.

Recruiter registration is open. Database sessions expire after seven days. Closing a job does not delete candidate records. Set a retention and deletion process before collecting real candidate information. Do not use production credentials on local or untrusted preview builds.

## Testing

Run `npm run lint` and `npm run build`. Start a local server against an isolated test database, then run in a second PowerShell window:

```powershell
$env:SWAR_TEST_URL = "http://127.0.0.1:3000"
node --experimental-strip-types --test tests/interviews.mjs
```

The HTTP test creates synthetic accounts, a closed interview and two submissions. Without SWAR_TEST_URL only the follow-up tests run.
