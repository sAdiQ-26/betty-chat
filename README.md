# Betty LaBranche Real Estate — Chat Frontend

Web frontend for the **"Betty LaBranche Realtor - AI Chat Agent"** n8n workflow. Next.js
App Router, deploys to Vercel as-is.

The n8n workflow is unchanged — this only talks to its existing webhook.

---

## How it fits together

```
Visitor's browser
      │  POST /api/chat   { message, sessionId, pageUrl }
      ▼
Vercel (this app)         ← N8N_WEBHOOK_URL lives here, server-side only
      │  POST https://<n8n>/webhook/betty-labranche-chat
      ▼
n8n workflow → Ava (gpt-4o-mini) → Google Calendar / Airtable / Gmail
      │  { reply, sessionId }
      ▼
back to the browser
```

**The browser never sees your n8n URL.** It calls `/api/chat` on your own domain, and the
server relays it. That keeps the webhook out of devtools and sidesteps CORS entirely —
you do not need to configure any CORS headers in n8n.

### Routes

| Route        | What it is                                                                  |
| ------------ | --------------------------------------------------------------------------- |
| `/`          | **The website.** Full page, chat built in. This is what you deploy and share. |
| `/api/chat`  | Server-side proxy to n8n. `GET` returns a health check.                       |
| `/embed`     | _(optional, unused)_ Bare chat sized to fill an iframe.                       |
| `/widget.js` | _(optional, unused)_ Floating bubble for embedding in another site.           |

`/embed` and `/widget.js` do nothing unless something loads them — they don't affect the
website at all. They're there for later, if you ever want the chat bubbled onto
bettylabrancherealtor.com itself. Safe to delete if you'd rather keep things lean.

---

## Deploy to Vercel

**1. Push to GitHub**

```bash
cd "c:\Intern project\betty-chat"
git init
git add .
git commit -m "Betty LaBranche chat frontend"
git branch -M main
git remote add origin https://github.com/<you>/betty-chat.git
git push -u origin main
```

`.env.local` is gitignored, so nothing sensitive goes up.

**2. Import into Vercel** — vercel.com → Add New → Project → pick the repo.
Framework auto-detects as Next.js; leave all build settings at their defaults.

**3. Add the environment variable** (before the first deploy, under Settings →
Environment Variables — tick Production, Preview, and Development):

| Name              | Value                                                |
| ----------------- | ---------------------------------------------------- |
| `N8N_WEBHOOK_URL` | `https://<your-n8n-host>/webhook/betty-labranche-chat` |

Use the **Production** URL (`/webhook/`), not the Test URL (`/webhook-test/`). The test
URL only accepts a single request after you press "Listen for test event" in the editor.
Make sure the workflow toggle in n8n is set to **Active**.

**4. Deploy.** Then sanity-check the wiring:

```
https://<your-app>.vercel.app/api/chat     →  {"ok":true,"configured":true}
```

If `configured` is `false`, the env var didn't get picked up — add it and redeploy
(env var changes need a redeploy to take effect).

> After changing an environment variable, always trigger a fresh deploy. Vercel bakes
> them in at build time for the serverless function.

---

## Later (optional): putting the chat onto bettylabrancherealtor.com

Not needed for the website above — this is only if you later want the chat to appear on
the main realtor site too.

**Option A — floating bubble.** One line before `</body>` on any page:

```html
<script src="https://<your-app>.vercel.app/widget.js" defer></script>
```

Bottom-right bubble, lazy-loads the chat only when clicked, full-screen on mobile,
closes on Escape. Optional attributes: `data-position="left"`, `data-label="Chat with us"`.

**Option B — inline on a page.** Embed it in a section of the site:

```html
<iframe
  src="https://<your-app>.vercel.app/embed"
  style="width:100%;height:640px;border:0;border-radius:16px"
  title="Chat with Ava"
></iframe>
```

**Option C — just share the link** to `https://<your-app>.vercel.app/`.

---

## Local development

```bash
npm install
# put your real production webhook URL in .env.local
npm run dev            # http://localhost:3000
```

`npm run build` runs the full type-check and production build — worth doing before you push.

---

## Notes on how it behaves

- **Session continuity.** A `sessionId` is generated per visitor and kept in
  `localStorage`, along with the transcript. A refresh (or moving between pages of the
  site) resumes the same conversation, and because n8n's Conversation Buffer Memory is
  keyed on that same `sessionId`, Ava stays in sync with what's on screen. "New chat"
  mints a fresh id, which also resets the agent's memory window.
- **Plain text.** The system prompt tells Ava never to emit markdown, so the UI renders
  plain text with line breaks preserved, and auto-links URLs, emails, and phone numbers.
- **Timeouts.** The n8n agent can take 20–40s when it chains calendar + Airtable + Gmail
  tool calls. The API route allows 60s (`maxDuration`) and aborts upstream at 55s.
  If Vercel returns 504s on long chats, that's the Hobby plan's function ceiling.
- **Failures are soft.** If n8n is down, times out, or returns something unparseable, the
  visitor sees a friendly message with the office number plus a "Try again" button —
  never a stack trace or an error code.
- **Basic abuse protection.** 2,000-character message cap and ~20 requests/minute per IP.
  In-memory, so it's per serverless instance — a speed bump, not a hard limit. If the page
  gets real traffic, move this to Upstash Redis or Vercel KV.

## Optional: lock down the webhook

Right now anyone who finds your n8n URL can POST to it directly. To require a shared
secret, add a **Header Auth** credential to the Webhook node in n8n
(header name `x-webhook-secret`), then set `N8N_WEBHOOK_SECRET` to the same value in
Vercel. The proxy already sends that header when the variable is present.

## Security

No credentials live in this repo. `N8N_WEBHOOK_URL` is read server-side only and is never
sent to the browser — note it is deliberately *not* prefixed `NEXT_PUBLIC_`, which would
have inlined it into the client bundle. Airtable, Google, and Gmail credentials stay
entirely inside n8n; this frontend never touches them.
