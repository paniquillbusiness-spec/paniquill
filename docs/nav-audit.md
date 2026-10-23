# Navigation and button audit

Tested with Playwright (Chromium) at 360, 390, 768, 1024, 1440 and 1920 px wide. For every page: no horizontal scrolling, no console errors, tap targets at least 44px (inline text links inside paragraphs excepted), every internal link resolves to a real page.

| Route | Status | Notes |
|---|---|---|
| / | tested | hero carousel auto-rotates (5s) and its 3 links work |
| /shop, /shop/:slug (journal, care box, bundle) | tested | add to cart / buy now work; photos are placeholders from the Figma assets |
| /cart | tested | |
| /checkout (address then Razorpay payment) | tested up to the payment window | real payment needs your Razorpay keys |
| /order/:id (confirmation, payment failed, try again) | tested by API | |
| /upgrade (plans) | tested | shows "plans being set up" until you create plans in admin |
| /login, /signup | tested | signup needs the 18+/privacy tick box |
| /forgot-password, /reset-password?token= | tested | reset email is logged to the API log until an email provider is set |
| /therapy, /therapy/:slug, /therapy/:slug/book | tested | filters work; booking form sends a request to the contact inbox until in-app booking (later milestone) |
| /about, /careers, /collaborate (3 steps), /contact (4 paths + FAQ), /faq (redirects to /contact) | tested | |
| /blog, /blog/:slug | tested | |
| /privacy, /terms, /shipping-returns | tested | placeholder text, needs lawyer review |
| /journal-hub | tested | marketing page |
| /newsletter/:status | tested | |
| /account/orders, plan, profile, data | tested logged in | upgrade, edit profile, export and delete are not built yet |
| /hub | tested logged in | tools, trial banner, reminder settings |
| /hub/anxiety-meter, /hub/sample-pages, /hub/reflection-prompts, /hub/mood-mirror | tested logged in (flows run end to end) | Sample Pages shows photo placeholders until you supply real journal page photos |
| /hub/companion (and the chat bubble on every page) | tested logged in against a simulated model; real Claude API not tested | needs ANTHROPIC_API_KEY |
| /admin (Dashboard) | tested, 6 widths | numbers only, no private data |
| /admin/orders | tested | status, courier, tracking; "shipped" emails the customer |
| /admin/products | tested: create, edit, stock, price, photo upload, hide | |
| /admin/users | tested | give free days; create/hide plans |
| /admin/blog | tested: write, publish, edit, delete | public page shows cleaned text only |
| /admin/therapists | tested: add, edit, reorder, delete | nobody shows on Therapy until added |
| /admin/messages | tested | mark handled |
| /admin/settings | tested | GST on/off, discount codes |
| Checkout discount code box | tested at 360 and 1440 | server re-checks the code |
| Download invoice (My orders, order page) | tested | PDF only for paid/shipped orders of that user |
| 404 | tested | |

Bug found and fixed during this audit: logged-in visitors were logged out on every page refresh.

## Milestone 7 (therapy booking)
| Route / button | Status | Notes |
|---|---|---|
| /therapy/:slug (date and time picker, Book full session, Book discovery call, hero buttons) | tested at 6 widths | times come from the therapist's real availability |
| /therapy/:slug/book (type switch, steps 1-3, Back, Continue, Pay/Confirm) | tested: discovery end to end; paid flow tested up to the payment window | live Razorpay not testable here |
| /account/sessions (Join, Reschedule once, Cancel with refund message) | tested | |
| /therapist-area/today, sessions, availability, profile | tested at 6 widths; therapist login, link, mark done, cancel | therapist sees first name, time, type only |
| /admin/bookings (cancel with/without refund, payout report) | tested | |
| Admin therapists: Create login, Send invite | tested | emails an invitation to set a password |
| Header menu: My sessions; Therapist portal (therapists only) | tested | |

## Milestone 8 (search engines, installable app, account, deployment)
| Route / button | Status | Notes |
|---|---|---|
| All 26 public and account routes x 6 widths (360, 390, 768, 1024, 1440, 1920), after server rendering | tested | no horizontal scroll, no console errors, no tap target under 40px (checked at 390 and 1440); every internal link opens a real page |
| /account/profile (change name, change password), /account/data (download, delete account) | tested at 360 and 1440 | delete returns to home; wrong password rejected |
| /robots.txt, /sitemap.xml, /manifest.webmanifest, /sw.js, /offline.html | tested | sitemap lists published posts, active products and active therapists only |
| Product, blog article, therapist page titles and share previews | tested | set from the real content |
| Companion chat, crisis flow, memory | re-tested on the upgraded backend | model replaced by a test stand-in; 40/40 sample conversations pass the crisis-word layer |
| Checkout, discount code, booking, refunds, admin screens | re-tested after the Angular 20 and NestJS 11 upgrades | |
Not testable here: installing the app on a phone, live payments, real email.

## Milestone 9 (admin extras)
| Route / button | Status | Notes |
|---|---|---|
| /admin/orders: Refund order… > Yes, refund now / Keep order | tested at 6 widths + API | refund once only; stock restored; non-admin gets 403 |
| /admin/newsletter: counts, list, Download CSV | tested at 6 widths + API | confirmed addresses only |

## Figma pass (23 Oct 2026)
Tested with Playwright at 360, 390, 768, 1024, 1440 and 1920 px: 35 routes (public, account, Hub, admin), no horizontal scrolling at any width.
Link check: every link on 35 pages opened (38 unique internal links): none broken, no "#" links, no page errors.
| Route / button | Status | Notes |
|---|---|---|
| /faq (new page, 6 questions open/close) | tested | footer and chat-bubble FAQ links now go here |
| /shop: Buy Now on each half, SHOP BUNDLE, Add to Cart | tested | |
| /shop/:slug: thumbnails, quantity − / +, Share (copies link), pincode Check, Read More, peek arrows | tested | |
| /blog: category pills, search, featured post, cards (whole card clickable), Load More, newsletter Subscribe | tested with temporary test posts (deleted afterwards) | |
| /blog/:slug: Blogs breadcrumb, See the journal, Find a therapist | tested | |
| /login, /signup: Log in / Sign up tabs, two tick boxes, Forgot password | tested | Google button appears only once Google keys are set |
| /account/*: pill tabs incl. My progress, Log out | tested | |
| /hub: See plans, Write now, 6 tool tiles, reminder Save | tested | |
| /hub/progress (new): Retake test, Write today, Open Mood Mirror, Delete a result (with confirm) | tested | only the signed-in person's own results |
| Hub tool pages: "Where to go from here" and "More free tools" | tested | |
| Phone Hub tab bar (Hub, Meter, Prompts, Mood, Progress) | tested at 390 | chat button sits above it |
| Laptop scaling 1024–1439 px | tested at 1024 and 1280 | no sideways scroll |

## Step 2 features (23 Oct 2026)
Width check: 51 screens (public, account, Hub, every admin section) at 360, 390, 768, 1024, 1440 and 1920 px: no sideways scrolling.
(Bug found and fixed: hidden screen-reader labels inside admin tables made phone pages scroll sideways.) Link check: 35 pages, 38 links, none broken, no page errors.
| Route / button | Status | Notes |
|---|---|---|
| /admin/staff: Add to team, change role, Remove (with confirm) | tested in browser + API | owner only; staff get 403 |
| /admin/activity: Newer / Older pages | tested | owner only |
| Staff login: only allowed admin tabs shown; other sections refused by the server | tested (orders, content, support, full) | friendly message instead of "Forbidden" |
| My profile: Set up 2-step verification, Turn on, backup codes, Turn off | tested in browser + API | login then asks for the code; ticket cannot be used as a session |
| Login: code step, Start again | tested in browser | |
| /shop/:slug: Write a review (stars, text, city), Send review | tested in browser | only after the order is Delivered; one per product |
| /admin/reviews: Waiting / Approved / Rejected filters, Approve, Reject, Delete | tested in browser | |
| /shop: customer quotes | tested | only appear once a review is approved |
| /admin/orders: status "delivered", Packing slip (PDF) | tested | no prices when the gift buyer asked |
| /checkout: Buying for a loved one?, Hide prices, Send to someone else's address, Country (when more than India is on), Bag link | tested in browser | payment window needs Razorpay keys |
| /admin/settings: Shipping countries, Save | tested + API | server refuses countries that are off |
| /careers: View role / Hide role, Apply, Send application | tested in browser | |
| /admin/careers: Add a role, Edit, Delete | tested | |
| /admin/messages: Job applications: Mark handled, Delete | tested | |
| /admin/hub-prompts: filters, Approve, Back to draft, Edit, Archive, Approve all, Add your own | tested + API | members see only approved prompts |
| /hub/reflection-prompts with no approved prompts | tested | friendly "being prepared" message, free writing still works |

## Second Figma pass (23 Oct 2026)
Width check again on every public, account, Hub, admin and therapist screen at 360, 390, 768, 1024, 1440 and 1920 px: no sideways scrolling.
(Bug found and fixed: on phones, admin sections with wide tables (products, users, blog, therapists, bookings, messages, settings, staff) pushed the whole page sideways. Tables now scroll inside their own box.)
| Route / button | Status | Notes |
|---|---|---|
| Admin sidebar (navy): every section link, Back to site, Log out | tested at 360–1920 | becomes a sideways-swipe row on phones |
| /admin dashboard: "Needs attention" links (orders to ship, messages, low stock), View all | tested | only shows links the person is allowed to open |
| /admin/orders: filter chips, Open/Close, Save changes, Mark as shipped, Mark as delivered, Packing slip, Refund order… | tested | |
| /order/:id: What happens next steps, Track order, Continue shopping, Open Journal Hub, Download invoice | tested | payment-failed version: Try again, Contact us |
| /shop/:slug on phones: Add to bag / Buy now stacked full width | tested at 360 and 390 | |
| Therapist booking: date row swipes sideways on phones | tested at 360 | |
| /login on phones: photo shown above the form | tested | |
| Therapist portal (/therapist): menu links, headings | tested | |
