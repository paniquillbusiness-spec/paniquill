import Image from 'next/image';
import Link from 'next/link';
import Untangle from '@/components/site/Untangle';
import Icon from '@/components/shared/Icon';
import TherapyTabs from '@/components/home/TherapyTabs';
import Stories from '@/components/home/Stories';
import ContactForm from '@/components/home/ContactForm';
import FaqAccordion from '@/components/site/FaqAccordion';
import { rupees, safeApi, getPublicSettings } from '@/lib/api';
import s from '@/components/home/home.module.css';

const BARS = [['M', 60, 'var(--sage)'], ['T', 92, 'var(--apricot)'], ['W', 48, 'var(--rose)'], ['T', 110, 'var(--apricot)'], ['F', 78, 'var(--sage)'], ['S', 124, 'var(--apricot)'], ['S', 100, 'var(--clay)']];
const FAQ = [
  ['Is Paniquill a replacement for therapy?', 'No. The journal and Hub tools support your wellbeing, but they are not a substitute for professional care. If you need more support, our therapists are a click away.'],
  ['How does the 7 day free trial work?', 'Sign up and every Journal Hub tool is open to you for 7 days, no card needed. After that, pick a plan or keep using the free tools.'],
  ['Is my journal data private?', 'Yes. Entries and notes are encrypted before they are saved. Only you can read them, and you can download or delete everything at any time.'],
  ['How do I book a therapy session?', 'Use the Matchmaker or browse our therapists, then pick a time for a free 15 minute matching call.'],
  ['Can I send the journal as a gift?', 'Yes. Add a personal note at checkout and we will tuck it into the gift box.'],
  ['How long does delivery take?', 'Orders are packed by hand in Bangalore and usually arrive in 3–5 business days across India.']
];

function Head({ eyebrow, title, it, after = '', sub, dark }) {
  return (
    <div className={s.head}>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}<em>{it}</em>{after}</h2>
      {sub && <p className={s.sub}>{sub}</p>}
    </div>
  );
}

export default async function Home() {
  const [{ products }, { posts }, cfg] = await Promise.all([
    safeApi('/products', { products: [] }, { revalidate: 0 }),
    safeApi('/posts', { posts: [] }, { revalidate: 0 }),
    getPublicSettings(),
  ]);
  const journal = products.find((p) => p.slug === 'journal') || products[0];
  const shopItems = products.filter((p) => p.slug !== 'bundle').slice(0, 2);
  return (
    <>
      <Untangle />

      <div className={s.trust}><div className={s.inner}>
        {[['shield', 'Qualified, verified therapists'], ['lock', 'Private by design'], ['clock', 'Free 15 minute matching call'], ['truck', 'Free shipping across India']].map(([k, t]) => <span key={t}><Icon name={k} />{t}</span>)}
      </div></div>

      <section className={`${s.pad} ${s.about}`}><div className={s.inner}>
        <div className={s.aboutRow}>
          <div className={s.aboutText}>
            <p className="eyebrow">About Paniquill</p>
            <h2>Healing through <em>words</em>, guided by care.</h2>
            <p>Paniquill began as a journal and grew into a gentle space where writing, therapy and simple digital tools meet, so you can understand your emotions, manage anxiety and find your way back to calm.</p>
            <div className={s.pillars}>
              {[['01', 'Guided journaling', 'Prompts that meet you where you are'], ['02', 'Qualified therapists', 'Real people, matched to you'], ['03', 'Calm digital tools', 'Check ins, moods and gentle reflection']].map(([n, t, d]) => <div key={n}><b><small>{n}</small>{t}</b><span>{d}</span></div>)}
            </div>
            <Link href="/about" className="btn btn-dark">Read our story<Icon name="arrow" /></Link>
          </div>
          <div className={s.collage} aria-hidden="true">
            <img src="/img/cozy/aboutGlow.svg" alt="" className={s.glow} />
            <div className={s.arch}><img src="/img/cozy/aboutArch.webp" alt="" loading="lazy" /></div>
            <div className={s.round}><img src="/img/cozy/aboutRound.webp" alt="" loading="lazy" /></div>
            <img src="/img/cozy/illoQuillJournal.png" alt="" className={s.quillIllo} loading="lazy" />
            <span className={s.badge}>From our community sessions</span>
          </div>
        </div>
        <div className={s.numbers}>
          {[['90', 'days of guided pages, written to be a companion'], ['3', 'gentle monthly chapters, from mindfulness to acceptance'], ['15', 'minute matching call with a therapist, free']].map(([n, t]) => <div key={n}><b>{n}</b><span>{t}</span></div>)}
        </div>
      </div></section>

      <section className={`${s.pad} ${s.journal}`}><div className={`${s.inner} ${s.journalRow}`}>
        <div className={s.journalVisual}>
          <div className={s.cover}><img src={journal?.images?.[1] || journal?.images?.[0] || '/img/cozy/journalCover.webp'} alt={journal?.name || 'The Anxiety Management Journal'} loading="lazy" /></div>
          <div className={s.spread}><img src={journal?.images?.[2] || '/img/cozy/journalSpread.webp'} alt="A page from inside the journal" loading="lazy" /></div>
          <div className={s.seal}><small>90 DAYS</small><b>{journal ? rupees(journal.price) : '₹2,500'}</b></div>
        </div>
        <div className={s.journalText}>
          <Head eyebrow={journal?.name || 'The Anxiety Management Journal'} title="Turning panic into pages, " it="one day at a time." sub={journal?.description || 'A 90 day guided journal written to be a companion for the days you do not know where to begin.'} />
          <div className={s.chapters}>
            {[['01', 'Month 1', 'Mindfulness Techniques', 'var(--sage)'], ['02', 'Month 2', 'Deepening Connection to the Present Moment', 'var(--apricot)'], ['03', 'Month 3', 'Finding Peace Through Acceptance and Surrender', 'var(--rose)']].map(([n, m, t, c]) => <div key={n} style={{ background: c }}><b>{n}</b><p><small>{m.toUpperCase()}</small><span>{t}</span></p></div>)}
          </div>
          <p className={s.spec}>{journal?.details || 'A5 · 189 pages · Hardbound · 175 GSM paper · Arrives in the Paniquill gift box'}</p>
          <div className={s.buy}><Link href="/shop/journal" className="btn btn-primary">Add to bag<Icon name="arrow" /></Link><Link href="/free-tools/sample-pages" className="btn btn-secondary">Peek inside</Link></div>
        </div>
      </div></section>

      <div className={s.marquee} aria-hidden="true"><div>{[0, 1].map((k) => <span key={k}>your mind · your calm · your pace · your pages · turning panic into pages · your mind · your calm · your pace · your pages · turning panic into pages ·</span>)}</div></div>

      <section className={`${s.pad} ${s.therapy}`}><div className={s.inner}>
        <div className={s.headRow}>
          <Head eyebrow="Therapy" title="Find the " it="help" after=" you need today." sub="Certified therapists who specialise in anxiety, stress and emotional resilience, by video." />
          <div className={s.facts}>{[['shield', 'Certified professionals'], ['users', 'Video sessions'], ['clock', 'First 15 min free']].map(([k, t]) => <span key={t}><Icon name={k} />{t}</span>)}</div>
        </div>
        <TherapyTabs />
        <div className={s.meterBand}>
          <span className={s.gauge}><Icon name="gauge" /></span>
          <div className={s.meterText}><b>Not sure where to start? Take the Anxiety Meter.</b><span>Seven private questions, a gentle summary of how you are doing, and tips you can use today. Only you see your results.</span></div>
          <Link href="/free-tools/anxiety-meter" className="btn btn-primary">Test my anxiety level<Icon name="arrow" /></Link>
          <img src="/img/cozy/illoPlantNavy.png" alt="" className={s.plant} />
        </div>
      </div></section>

      <section className={`${s.pad} ${s.hub} ${s.onDark}`}><div className={s.inner}>
        <div className={s.headRow}>
          <Head eyebrow="Journal Hub · 7 days free" title="Gentle tools crafted for your " it="calm journey" after="." sub="Everything you write stays private. Try every tool free for 7 days." />
          <Link href="/signup" className="btn btn-dark">Start my free trial<Icon name="arrow" /></Link>
        </div>
        <div className={s.bento}>
          <div className={`${s.tile} ${s.moodTile}`}>
            <div>
              <p className="eyebrow">Track</p><h3>Mood Mirror</h3>
              <p>Tap how you feel each day and watch your week take shape, privately.</p>
              <div className={s.chips}>{[['Calm', 'var(--sage)'], ['Anxious', 'var(--rose)'], ['Hopeful', 'var(--apricot)'], ['Tired', 'var(--clay)']].map(([m, c]) => <span key={m}><i style={{ background: c }} />{m}</span>)}</div>
              <span className={s.grow} />
              <Link href="/free-tools/mood-mirror" className={s.tileLink}>Check in today<Icon name="arrow" /></Link>
            </div>
            <div className={s.weekBox} aria-label="A sample week of moods">
              <small>THIS WEEK</small>
              <div className={s.bars}>{BARS.map(([d, h, c], i) => <span key={i}><i style={{ height: h, background: c }} />{d}</span>)}</div>
            </div>
          </div>
          <div className={`${s.tile} ${s.meterTile}`}>
            <p className="eyebrow">Check in</p><h3>Anxiety Meter</h3>
            <p>Seven private questions, a gentle summary.</p>
            <span className={s.grow} />
            <div className={s.dial} aria-hidden="true">
              <img src="/img/cozy/dial.svg" alt="" style={{ position: 'absolute', left: 20, top: 10, width: 260, height: 140 }} />
              <img src="/img/cozy/needle.svg" alt="" style={{ position: 'absolute', left: 50, top: 40, width: 200, height: 200, transform: 'rotate(-62deg)' }} />
              <b>Low</b>
            </div>
            <Link href="/free-tools/anxiety-meter" className={s.tileLink}>Take the test<Icon name="arrow" /></Link>
          </div>
        </div>
        <div className={`${s.bento} ${s.row2}`}>
          <div className={s.tile}>
            <div className={s.soon}><p className="eyebrow">Talk</p><em>Coming soon</em></div>
            <h3>Journaling Companion</h3>
            <span className={s.grow} />
            <div className={s.chat}><p>Hi, I am here to listen. How are you feeling today?</p><p className={s.me}>A bit overwhelmed with work.</p><p>That sounds heavy. Shall we take one slow breath together?</p></div>
          </div>
          <div className={s.tile}>
            <p className="eyebrow">Write</p><h3>Reflection Prompts</h3>
            <span className={s.grow} />
            <div className={s.promptCard}><q>What would you tell a friend who felt this way?</q><span><Icon name="clock" />5:00 soft timer</span></div>
            <Link href="/free-tools/reflection-prompts" className={s.tileLink}>Start writing<Icon name="arrow" /></Link>
          </div>
          <div className={s.tile}>
            <p className="eyebrow">Peek</p><h3>Sample Journal Pages</h3>
            <div className={s.spreadPhoto}><img src="/img/cozy/journalSpread.webp" alt="Sample journal spread" loading="lazy" /></div>
            <Link href="/free-tools/sample-pages" className={s.tileLink}>Peek inside<Icon name="arrow" /></Link>
          </div>
        </div>
        <div className={s.match}>
          <div>
            <p className="eyebrow">Therapy Matchmaker</p>
            <b>Answer a few gentle questions. Meet the therapist who truly understands.</b>
            <div className={s.steps}><span>Share</span><Icon name="arrow" /><span>Match</span><Icon name="arrow" /><span>Meet free for 15 min</span></div>
          </div>
          <Link href="/therapy/match" className="btn btn-primary">Find my match<Icon name="arrow" /></Link>
          <img src="/img/cozy/illoPlantClay.png" alt="" className={s.plantBig} />
        </div>
      </div></section>

      <section className={`${s.pad} ${s.shop}`}><div className={s.inner}>
        <div className={s.headRow}>
          <Head eyebrow="Shop" title="Tools that help you " it="heal." sub="Mindful journals and thoughtful gifts, delivered free across India." />
          <Link href="/shop" className={s.arrowLink}>Visit the shop<Icon name="arrow" /></Link>
        </div>
        <div className={s.products}>
          {shopItems.map((p) => (
            <Link key={p.slug} href={`/shop/${p.slug}`} className={s.product}>
              <div className={s.productImg}><Image src={p.images[0]} alt={p.name} fill sizes="(max-width: 640px) 100vw, 50vw" /><em>{p.slug === 'journal' ? '90 day journal' : 'Gift'}</em></div>
              <div className={s.productRow}><b>{p.name}</b><b>{rupees(p.price)}</b></div>
              <p>{p.slug === 'journal' ? 'Turning panic into pages. A 90 day guided journal.' : 'A pocket sized bundle of love, for someone special or for yourself.'}</p>
            </Link>
          ))}
        </div>
        <div className={s.perks}>{[['truck', 'Free shipping across India'], ['heart', 'Gift it with a personal note'], ['lock', 'Secure online payment']].map(([k, t]) => <span key={t}><Icon name={k} />{t}</span>)}</div>
      </div></section>

      <section className={`${s.pad} ${s.stories}`}><div className={s.inner}>
        <Head eyebrow="Stories" title="Stories from our " it="calm seekers." />
        <Stories />
      </div></section>

      <section className={`${s.pad} ${s.author}`}><div className={`${s.inner} ${s.authorRow}`}>
        <div className={s.authorPhoto}><Image src="/img/author.webp" alt="Tejaswini Akula, author of Paniquill" fill sizes="(max-width: 1024px) 100vw, 440px" /></div>
        <div className={s.authorText}>
          <img src="/img/cozy/illoQuillBook.png" alt="" />
          <p className="eyebrow">A note from the author</p>
          <blockquote>“I wrote Paniquill to be a companion for anyone who does not know where to start, a place to turn panic into writing, one page at a time.”</blockquote>
          <div className={s.sign}><b>Tejaswini Akula</b><span>Author, Paniquill</span></div>
          <Link href="/about" className="btn btn-secondary">More about Paniquill</Link>
        </div>
      </div></section>

      <section className={`${s.pad} ${s.blog}`}><div className={s.inner}>
        <div className={s.headRow}>
          <Head eyebrow="From the blog" title="Read, reflect, " it="breathe." />
          <Link href="/blog" className={s.arrowLink}>All articles<Icon name="arrow" /></Link>
        </div>
        <div className={s.posts}>
          {posts.slice(0, 3).map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className={s.post}>
              <div className={s.postImg}><Image src={p.cover || '/img/chaiNote.webp'} alt="" fill sizes="(max-width: 640px) 100vw, 33vw" /></div>
              <span className={s.cat}>{p.category}</span>
              <h3>{p.title}</h3>
              <span>{p.minutes || 6} min read <Icon name="arrow" /></span>
            </Link>
          ))}
        </div>
      </div></section>

      <section className={`${s.pad} ${s.privacy}`}><div className={`${s.inner} ${s.privacyRow}`}>
        <div><p className="eyebrow" style={{ color: 'var(--apricot)' }}>Privacy</p><h2>Your inner world <em>stays yours.</em></h2></div>
        <div className={s.promises}>
          {[['lock', 'Only you can read your entries.', 'Journal entries, moods and check ins are private to your account.'], ['shield', 'Our team never sees them.', 'Admins see counts and plan status only, never what you write.'], ['sparkle', 'You control your memory.', 'View or delete what the Companion remembers at any time.'], ['clock', 'Sessions are not recorded.', 'No session notes or conversations are stored on the site.']].map(([k, t, d]) => <div key={t}><i><Icon name={k} /></i><b>{t}</b><span>{d}</span></div>)}
        </div>
      </div></section>

      <section className={`${s.pad} ${s.faq}`}><div className={`${s.inner} ${s.faqRow}`}>
        <div><p className="eyebrow">FAQ</p><h2>Questions, answered <em>gently.</em></h2><p>Cannot find what you are looking for? <Link href="/contact" className="link" style={{ display: 'inline' }}>Write to us</Link> any time.</p></div>
        <FaqAccordion items={FAQ} defaultOpen={0} variant="home" />
      </div></section>

      <section className={`${s.pad} ${s.contact}`} id="contact"><div className={`${s.inner} ${s.contactRow}`}>
        <div className={s.contactInfo}>
          <p className="eyebrow">Contact</p>
          <h2>Get in touch <em>with us.</em></h2>
          <p className="body-l soft">Questions about an order, therapy or working together? Write to us and we will get back to you soon.</p>
          <div className={s.desk}><img src="/img/cozy/deskPhoto.webp" alt="An open journal and a cup of chai on a desk" loading="lazy" /></div>
          <div className={s.ways}>
            <a href={`mailto:${cfg.site_email}`}><i><Icon name="mail" /></i>{cfg.site_email}</a>
            {cfg.site_phone ? (
              <a href={`tel:${cfg.site_phone.replace(/[^+\d]/g, '')}`}><i><Icon name="phone" /></i>{cfg.site_phone} · {cfg.support_hours}</a>
            ) : (
              <span><i><Icon name="phone" /></i>{cfg.support_hours}</span>
            )}
            <a href="https://instagram.com/paniquill" target="_blank" rel="noreferrer"><i><Icon name="insta" /></i>@paniquill</a>
          </div>
        </div>
        <ContactForm />
      </div></section>
    </>
  );
}
