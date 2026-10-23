# Security review (Milestone 8)

Plain-language list of what was checked, what was fixed and what is still open. Not a substitute for a professional penetration test: get one before you handle many real customers.

## Checked and in place
- **Passwords**: stored as bcrypt hashes; never returned by any endpoint.
- **Login tokens**: signed, expire (7 days by default). Production refuses to start with a short or example secret.
- **Private data** (journal answers, moods, chat, memory): encrypted in the application with AES-256-GCM before it reaches the database. No admin endpoint returns it; admins see counts and plan status only. Users can export and delete everything.
- **Rate limits**: 100/min per visitor overall, and tighter on login, signup, password reset, contact, chat, booking, account export/delete. Fixed this milestone: behind a hosting proxy everyone shared one IP, so the limit would have counted the whole world as one person (`TRUST_PROXY`).
- **Input**: every request body is validated and unknown fields dropped. Blog Markdown is sanitised (scripts, iframes, event handlers removed).
- **Headers**: Helmet on the API; the website server adds no-sniff, referrer policy, frame protection and a permissions policy. CORS only allows your own site.
- **Payments**: prices are always computed on the server; Razorpay signatures and webhooks are verified server-side; stock decreases once.
- **Uploads**: admin only, type checked by file content (not just name), size limited.
- **Public therapist data** hides the login link and private meeting link.
- **Secrets**: `.env` is ignored by git; `.env.example` lists every setting.
- **Dependencies**: Angular 19 to 20 and NestJS 10 to 11 upgraded to clear all known high-severity advisories. `npm audit` (production dependencies): API 0; website 3 "high" all from `braces` inside `http-proxy-middleware`, which only matters if an attacker can choose the match patterns. Ours are fixed text (`/api`, `/uploads`), so it cannot be triggered.
- **Search engines**: private pages are `noindex` and disallowed in robots.txt.

## Still open (your decisions / future work)
1. **Login token is kept in the browser's local storage.** If an attacker ever got a script running on the site, they could read it. We sanitise content and do not use unsafe HTML elsewhere, but moving to a secure cookie plus CSRF protection is the stronger design. Recommended before large scale.
2. **No Content-Security-Policy yet.** The Razorpay and Google sign-in scripts need careful allow-listing; add and test once the domain and keys are final.
3. **No 2-step verification** for admin accounts. Use a very long unique admin password meanwhile.
4. **No account lock-out** after many wrong passwords beyond the rate limit.
5. **Admin actions are not yet written to an audit log.**
6. **Professional review needed**: privacy policy and terms (lawyer), the companion's safety prompt (licensed therapist), and a penetration test.
7. **Helpline numbers** in `web/src/app/site.ts` must be confirmed by you; they are intentionally blank.
