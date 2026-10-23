# Figma comparison (23 Oct 2026)

Compared the running site with Figma at 1440 px (desktop, page "Website Design_Final Version") and 390 px (phone, page "Redesign v2").
Method: a screenshot of each page placed next to its Figma frame, then fixed until they match. Frame ids are in docs/figma-frames.md.

## Site-wide
- **Everything looked too big on laptops.** The design is drawn 1440 px wide, but most laptops show websites narrower than that. Fixed: on screens 1024–1439 px wide, the whole page now shrinks proportionally (never below 80%), so it looks like the design. Phones and big screens are unchanged.
- Footer: now cream all the way down, with small icons next to the phone and email, and the soft shadow under the big PANIQUILL word.
- Header: sits on top of the photo (see-through) on Home and Shop, and turns white-text on Blog and Contact, as in the design.
- New FAQ page (/faq). Before, the FAQ was squeezed into the Contact page.
- Journal Hub on phones: new tab bar along the bottom (Hub, Meter, Prompts, Mood, Progress). The chat button sits above it.

## Page by page
| Page | What was different | Now |
|---|---|---|
| Home | Find-help heading in the wrong place; section colours; phone hero had extra text and dots | matches |
| Shop | Was a plain list of cards | Two big product halves, promise bar, bundle card, as designed |
| Product | Was a photo and a short text | Photo gallery with thumbnails, quantity +/-, share, pincode check, About the product, Inside the journal, A peek inside, Who is this for |
| Therapy | Hero headings, icon bar, filter boxes, card sizes | matches |
| Journal Hub (public) | Was a short placeholder page | Rebuilt from Figma with the real photos from the design |
| About | Hero, story, approach and team layouts | matches |
| Blog list | Plain list | Photo banner, category pills, featured post, wavy-edge cards, newsletter box |
| Blog article | Narrow plain text | Category pill, date, cover photo, "Feeling overwhelmed?" box |
| Contact | Plain blue banner, emoji icons | Photo banner, the real icons from Figma, peach cards |
| Log in / Sign up | Two-colour split screen | Photo plus a card with Log in / Sign up tabs, the 18+ and consent tick boxes separated |
| My account pages | Side menu | Title, pill tabs, peach cards |
| Hub home | Large cards | Greeting, trial card, today's reflection, compact tool list |
| Anxiety Meter, Reflection Prompts, Mood Mirror, Sample Pages | Plain forms | Peach banner, styled question card, coloured mood circles, 7-day bar chart, 5-minute writing timer, "Where to go from here" and "More free tools" |
| My progress | Did not exist | New page: mood chart, last Anxiety Meter result, journaling streak, full history with **delete** (your brief asks for this) |
| Companion | Layout | matches |
| Privacy / Terms / Shipping, 404 | Layout | matches |

## Left different on purpose (your rules: never invent facts)
- **Reviews and ratings**: the Figma numbers ("4.8 (324 reviews)", "Loved by hundreds", "100+") are not shown. The real review system is now built: stars, the average and customer quotes appear automatically once you approve real reviews from customers with delivered orders.
- **Sale prices** (₹1,700 instead of ₹2,500, "32% off", bundle ₹2,499) are not shown. The site uses the prices in your database. Set a sale price in Admin > Products and the crossed-out price and "% off" pill appear exactly as in Figma.
- **"Therapist approved" and "Loved by 100+ journalers"** promise badges are hidden until you confirm they are true.
- **Monthly / Yearly plan prices** (₹199, ₹1,999) are Figma samples. Upgrade shows "Plans are being set up" until you create plans in Admin.
- **Grey photo boxes** on the Hub tool pages and Careers are where your photos will go.
- **Careers**: now built as in Figma (you chose this): roles from Admin > Careers, application form, applications in Admin > Messages.
- **"Cancel plan" button**: not shown, because plans do not renew automatically, so there is nothing to cancel. The page says so.
- **Checkout payment choice**: Figma shows UPI / Cards / Netbanking / Wallets as on-page options. Razorpay's secure window asks for that choice, so the page describes the options instead of showing buttons that would do nothing.

## Second pass (23 Oct 2026, later)
Now also compared and fixed: Collaboration form, Order confirmation, Payment failed, Empty bag, Therapist profile, Book a session
(checked with a temporary TEST therapist, removed afterwards), all Admin screens and the Therapist portal, and every phone frame
(Shop, Product, Bag, Checkout, Order confirmation, Contact, Log in, Hub home, Therapist profile, Booking, My plan, My orders, Blog,
Blog article, Anxiety Meter, Mood Mirror, Reflection Prompts, Companion).
- Admin now has the navy sidebar from the design, a real dashboard (orders this month, revenue, active plans, trial users,
  orders in the last 7 days, "needs attention", latest orders) and an Orders screen with status filters and an edit panel.
  Staff without money permissions do not see revenue.
- UI improvements I made beyond the frames: "What happens next" steps after an order (from the phone design, also on desktop),
  full-width stacked Buy / Add to Cart buttons on phones, swipeable date row in the booking calendar on phones,
  shorter Hub banners on phones, filters on Messages, "Mark as shipped / delivered" shortcuts on orders.
- Still placeholders by design: grey photo areas waiting for your photos; the Companion's quick-reply chips from the phone frame
  were not added (the companion needs your API key and therapist review first).
