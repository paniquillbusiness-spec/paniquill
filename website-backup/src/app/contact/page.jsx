'use client';
import { useState } from 'react';
import Link from 'next/link';

const CONTACT_FAQS = [
  {
    q: 'How does the 7-day free trial work?',
    a: 'Every new Paniquill account gets 7 full days of complimentary access to Journal Hub, including daily prompts, Mood Mirror, and guided reflections—no payment required upfront.',
  },
  {
    q: 'Can I cancel my plan?',
    a: 'Yes, you can pause or cancel your Journal Hub subscription anytime from your Account Plan page with zero cancellation fees.',
  },
  {
    q: 'Is the companion a therapist?',
    a: 'No. Our AI reflection tools support everyday mindfulness and journaling, while our licensed clinical therapists are available for 1-on-1 online therapy sessions.',
  },
  {
    q: 'Is my journal private?',
    a: 'Completely. Your journal entries and mood check-ins are private to your account and never shared with third parties.',
  },
  {
    q: 'How long does delivery take?',
    a: 'Orders across India are typically dispatched within 1–2 business days and delivered in 3–5 business days.',
  },
  {
    q: 'What is your return policy?',
    a: 'If your journal or Care in a Box arrives damaged or defective, write to us within 7 days of delivery for a free replacement or full refund.',
  },
];

const SUPPORT_CARDS = [
  {
    id: 'email',
    title: 'Email Us',
    description: 'General questions, feedback, or anything on your mind',
    icon: '/images/contact/icon-email.png',
    iconAlt: 'Email Us icon',
    iconSize: 'w-[54px] h-[54px]',
    color: '#F9D7CA',
    href: 'mailto:support@paniquill.com?subject=General%20Enquiry',
    cta: 'Open Email App',
    type: 'mailto',
  },
  {
    id: 'therapy',
    title: 'Therapy Support',
    description: 'Questions about therapy, sessions, or anything related to mental health.',
    icon: '/images/contact/icon-therapy.png',
    iconAlt: 'Therapy Support icon',
    iconSize: 'w-[56px] h-[56px]',
    color: '#D6D2B0',
    href: 'mailto:therapist@paniquill.com?subject=Therapy%20Support%20Enquiry',
    cta: 'Email Therapy Team',
    type: 'mailto',
  },
  {
    id: 'orders',
    title: 'Order & Product Support',
    description: 'Track orders, request a return, or raise a support ticket directly.',
    icon: '/images/contact/icon-order.png',
    iconAlt: 'Order & Product Support icon',
    iconSize: 'w-[62px] h-[62px]',
    color: '#F4D09E',
    href: '#order-support',
    cta: 'Get Order Help',
    type: 'action',
  },
  {
    id: 'collaborations',
    title: 'Collaborations',
    description: 'Therapists, creators, corporate wellness, or brand partnerships.',
    icon: '/images/contact/icon-collab.png',
    iconAlt: 'Collaborations icon',
    iconSize: 'w-[64px] h-[64px]',
    color: '#E6CFD8',
    href: '#collaborate',
    cta: 'Apply to Collaborate',
    type: 'action',
  },
];

const COLLAB_TYPES = [
  'Licensed Therapist',
  'Content / Wellness Creator',
  'Corporate Wellness Partner',
  'Brand / Gifting',
  'Research / Institution',
  'Other',
];

const INITIAL_COLLAB = {
  fullName: '',
  email: '',
  phone: '',
  city: '',
  portfolioUrl: '',
  collabType: 'Licensed Therapist',
  organization: '',
  designation: '',
  yearsExperience: '',
  expertise: '',
  proposal: '',
  expectedTimeline: 'Within 1 month',
  attachmentUrl: '',
  website: '', // honeypot
};

function ArrowIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#1f2a44"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </svg>
  );
}

export default function ContactPage() {
  const [openFaq, setOpenFaq] = useState(0);
  const [activePanel, setActivePanel] = useState('collaborations'); // 'collaborations' | 'orders'

  // 4-step Collaboration Wizard state
  const [collabStep, setCollabStep] = useState(1);
  const [collabForm, setCollabForm] = useState(INITIAL_COLLAB);
  const [collabBusy, setCollabBusy] = useState(false);
  const [collabError, setCollabError] = useState('');
  const [collabSuccess, setCollabSuccess] = useState(null);

  // Order Support Ticket state
  const [ticketForm, setTicketForm] = useState({ name: '', email: '', orderId: '', topic: 'orders', message: '', website: '' });
  const [ticketBusy, setTicketBusy] = useState(false);
  const [ticketError, setTicketError] = useState('');
  const [ticketSuccess, setTicketSuccess] = useState('');

  function openSection(id) {
    setActivePanel(id === 'orders' ? 'orders' : 'collaborations');
    const target = document.getElementById(id === 'orders' ? 'order-support' : 'collaborate');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function nextCollabStep() {
    setCollabError('');
    if (collabStep === 1) {
      if (collabForm.fullName.trim().length < 2) return setCollabError('Please enter your full name.');
      if (!collabForm.email.includes('@')) return setCollabError('Please enter a valid email address.');
      if (collabForm.phone.trim().length < 7) return setCollabError('Please enter a valid contact phone number.');
    }
    if (collabStep === 3) {
      if (collabForm.proposal.trim().length < 10) return setCollabError('Please describe your collaboration proposal (at least 10 characters).');
    }
    setCollabStep((s) => Math.min(4, s + 1));
  }

  async function submitCollab(e) {
    e.preventDefault();
    setCollabBusy(true);
    setCollabError('');
    try {
      const res = await fetch('/api/collaborations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collabForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not submit collaboration proposal.');
      setCollabSuccess(data);
      setCollabForm(INITIAL_COLLAB);
      setCollabStep(1);
    } catch (err) {
      setCollabError(err.message || 'Submission failed.');
    } finally {
      setCollabBusy(false);
    }
  }

  async function submitOrderTicket(e) {
    e.preventDefault();
    setTicketBusy(true);
    setTicketError('');
    setTicketSuccess('');
    try {
      const msg = ticketForm.orderId.trim()
        ? `[Order #${ticketForm.orderId.trim()}] ${ticketForm.message.trim()}`
        : ticketForm.message.trim();
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: ticketForm.name.trim(),
          email: ticketForm.email.trim(),
          topic: ticketForm.topic,
          message: msg,
          website: ticketForm.website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not submit support ticket.');
      setTicketSuccess(data.ticketNumber ? `Ticket ${data.ticketNumber} created! Our team will reply to your email shortly.` : 'Support ticket received! We will reply to your email shortly.');
      setTicketForm({ name: '', email: '', orderId: '', topic: 'orders', message: '', website: '' });
    } catch (err) {
      setTicketError(err.message || 'Could not submit ticket.');
    } finally {
      setTicketBusy(false);
    }
  }

  const inputClass =
    'w-full rounded-xl border border-[#EBE0D6] bg-white px-4 py-2.5 text-[14px] text-[#003366] placeholder:text-[#8A94A6] focus:outline-none focus:border-[#003366] transition';

  return (
    <div className="w-full bg-white text-[#003366] font-body antialiased selection:bg-[#f8ede4] selection:text-[#003366]">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden">
        <section className="relative w-full min-h-[390px] flex flex-col justify-end overflow-hidden bg-[#003366] px-5 pt-[132px] pb-8">
          <div
            className="absolute inset-0 bg-cover bg-[62%_18%] pointer-events-none"
            style={{ backgroundImage: "url('/images/contact/hero-contact.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-black/15 pointer-events-none" />
          <div className="relative z-10">
            <h1
              className="font-head font-bold !text-white text-white text-[30px] leading-[1.18] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              How would you like to connect?
            </h1>
            <p className="mt-3 text-white/90 text-[13px] leading-[1.55] max-w-[310px] m-0">
              Every message matters. Choose the option that best fits your question or concern.
            </p>
          </div>
        </section>

        <section className="bg-[#F8EDE4] px-5 py-7 flex flex-col gap-4">
          {SUPPORT_CARDS.map((card) => (
            <div key={card.title} className="rounded-[20px] bg-white p-5 flex flex-col items-start">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: card.color }}
              >
                <img src={card.icon} alt={card.iconAlt} className="w-7 h-7 object-contain" />
              </div>
              <h2
                className="mt-3.5 font-head font-bold text-[#003366] text-[20px] leading-[1.2] m-0"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                {card.title}
              </h2>
              <p className="mt-2 text-[13px] leading-[1.55] text-[#5B6472] m-0">{card.description}</p>
              {card.type === 'mailto' ? (
                <a
                  href={card.href}
                  className="mt-4 w-full h-[44px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center no-underline"
                >
                  {card.cta}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => openSection(card.id)}
                  className="mt-4 w-full h-[44px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center cursor-pointer"
                >
                  {card.cta}
                </button>
              )}
            </div>
          ))}
        </section>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block">
        <section className="relative w-full h-[580px] sm:h-[640px] lg:h-[695px] overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-[center_22%]"
            style={{ backgroundImage: "url('/images/contact/hero-contact.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/20 to-black/10 pointer-events-none" />

          <div className="relative z-10 max-w-[1320px] w-full mx-auto px-6 sm:px-10 md:px-14 lg:px-16 pt-[175px] sm:pt-[205px] lg:pt-[235px]">
            <h1
              className="font-head font-bold !text-white text-white text-[clamp(32px,3.6vw,50px)] leading-[1.18] mb-5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.28)]"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              How Would You Like To Connect?
            </h1>

            <p className="font-body text-white/95 text-[15px] sm:text-[16px] leading-[1.6] max-w-[540px] mb-7 drop-shadow-[0_1px_6px_rgba(0,0,0,0.25)]">
              Every message matters.
              <br />
              Choose the option that best fits your question or concern.
            </p>

            <Link
              href="/therapy"
              className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-8 py-3 text-[14px] font-medium hover:bg-[#002244] hover:shadow-[0_6px_18px_rgba(0,51,102,0.3)] transition-all no-underline"
            >
              Explore Therapy
            </Link>
          </div>
        </section>

        <section className="relative z-20 -mt-[90px] sm:-mt-[105px] lg:-mt-[112px] max-w-[1320px] mx-auto px-6 sm:px-10 md:px-14 lg:px-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {SUPPORT_CARDS.map((card) => {
              const cardBody = (
                <>
                  <div
                    className="w-[126px] h-[126px] sm:w-[136px] sm:h-[136px] rounded-full flex items-center justify-center mb-7 shrink-0"
                    style={{ backgroundColor: card.color }}
                  >
                    <img src={card.icon} alt={card.iconAlt} className={`${card.iconSize} object-contain`} />
                  </div>
                  <h2
                    className="font-head font-bold text-[#003366] text-[22px] sm:text-[23px] leading-[1.28] mb-3.5"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {card.title}
                  </h2>
                  <p className="font-body text-[#1f2a44] text-[14.5px] leading-[1.6] max-w-[235px] mb-0">
                    {card.description}
                  </p>
                  <div className="mt-auto pt-8">
                    <span
                      className="w-[46px] h-[46px] rounded-full inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5"
                      style={{ backgroundColor: card.color }}
                    >
                      <ArrowIcon />
                    </span>
                  </div>
                </>
              );

              const cardClass =
                'group bg-[#FAF1EA] rounded-[14px] shadow-[0_10px_28px_rgba(0,0,0,0.08)] hover:shadow-[0_14px_32px_rgba(0,0,0,0.12)] hover:-translate-y-1 transition-all duration-200 flex flex-col items-center text-center px-6 pt-9 pb-8 min-h-[390px] sm:min-h-[420px] lg:min-h-[445px] no-underline border-0 cursor-pointer';

              if (card.type === 'mailto') {
                return (
                  <a key={card.title} href={card.href} className={cardClass}>
                    {cardBody}
                  </a>
                );
              }
              return (
                <button key={card.title} type="button" onClick={() => openSection(card.id)} className={cardClass}>
                  {cardBody}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* ── INTERACTIVE ORDER SUPPORT & 4-STEP COLLABORATION HUB (ALL BREAKPOINTS) ── */}
      <section
        id={activePanel === 'orders' ? 'order-support' : 'collaborate'}
        className="max-w-[1100px] mx-auto px-5 sm:px-8 md:px-12 mt-12 md:mt-20"
      >
        <div id="order-support" />
        <div id="collaborate" />

        {/* Toggle Pills */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
          <button
            type="button"
            onClick={() => setActivePanel('collaborations')}
            className={`rounded-full px-6 py-2.5 text-[14px] font-semibold transition cursor-pointer border ${
              activePanel === 'collaborations'
                ? 'bg-[#003366] text-white border-[#003366]'
                : 'bg-[#FDF8F4] text-[#003366] border-[#EBE0D6] hover:bg-[#F5ECE5]'
            }`}
          >
            Collaborate With Paniquill
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('orders')}
            className={`rounded-full px-6 py-2.5 text-[14px] font-semibold transition cursor-pointer border ${
              activePanel === 'orders'
                ? 'bg-[#003366] text-white border-[#003366]'
                : 'bg-[#FDF8F4] text-[#003366] border-[#EBE0D6] hover:bg-[#F5ECE5]'
            }`}
          >
            Order & Product Support Desk
          </button>
        </div>

        {/* PANEL A: 4-STEP COLLABORATION APPLICATION */}
        {activePanel === 'collaborations' && (
          <div className="rounded-[20px] bg-[#FDF8F4] border border-[#EBE0D6] p-6 sm:p-10 shadow-[0_8px_28px_rgba(0,51,102,0.05)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
              <div>
                <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#D96236] mb-1">
                  Partnerships & Professionals
                </span>
                <h2
                  className="font-head font-bold text-[#003366] text-[24px] sm:text-[28px] m-0"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Collaboration Application
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-2 rounded-full transition-all ${
                      step === collabStep
                        ? 'w-8 bg-[#003366]'
                        : step < collabStep
                        ? 'w-5 bg-[#D96236]'
                        : 'w-5 bg-[#EBE0D6]'
                    }`}
                  />
                ))}
                <span className="ml-2 text-[12px] font-semibold text-[#5B6472]">Step {collabStep} of 4</span>
              </div>
            </div>

            {collabSuccess && (
              <div className="mb-6 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 text-[#065F46]">
                <p className="font-semibold text-[15px] m-0">Proposal Received — Thank You!</p>
                <p className="text-[13.5px] mt-1 mb-0">
                  {collabSuccess.message} (Reference: <code className="font-mono">{collabSuccess.id?.slice(0, 8)}</code>)
                </p>
              </div>
            )}

            {collabError && (
              <div className="mb-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-[13.5px] text-[#991B1B]">
                {collabError}
              </div>
            )}

            <form onSubmit={submitCollab}>
              {/* Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={collabForm.website}
                onChange={(e) => setCollabForm({ ...collabForm, website: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />

              {collabStep === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Full Name *</span>
                    <input
                      type="text"
                      required
                      className={inputClass}
                      placeholder="Dr. Ananya Rao"
                      value={collabForm.fullName}
                      onChange={(e) => setCollabForm({ ...collabForm, fullName: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Email Address *</span>
                    <input
                      type="email"
                      required
                      className={inputClass}
                      placeholder="you@domain.com"
                      value={collabForm.email}
                      onChange={(e) => setCollabForm({ ...collabForm, email: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Phone / WhatsApp *</span>
                    <input
                      type="tel"
                      required
                      className={inputClass}
                      placeholder="+91 98765 43210"
                      value={collabForm.phone}
                      onChange={(e) => setCollabForm({ ...collabForm, phone: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">City</span>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="Bengaluru / Mumbai / Remote"
                      value={collabForm.city}
                      onChange={(e) => setCollabForm({ ...collabForm, city: e.target.value })}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                      LinkedIn / Website / Portfolio URL
                    </span>
                    <input
                      type="url"
                      className={inputClass}
                      placeholder="https://..."
                      value={collabForm.portfolioUrl}
                      onChange={(e) => setCollabForm({ ...collabForm, portfolioUrl: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {collabStep === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Collaboration Type *</span>
                    <select
                      className={inputClass}
                      value={collabForm.collabType}
                      onChange={(e) => setCollabForm({ ...collabForm, collabType: e.target.value })}
                    >
                      {COLLAB_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                      Organization / Practice
                    </span>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="Independent Practice / Company Name"
                      value={collabForm.organization}
                      onChange={(e) => setCollabForm({ ...collabForm, organization: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                      Designation / Credentials
                    </span>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="Clinical Psychologist, HR Lead, Creator..."
                      value={collabForm.designation}
                      onChange={(e) => setCollabForm({ ...collabForm, designation: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Years of Experience</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      className={inputClass}
                      placeholder="e.g. 5"
                      value={collabForm.yearsExperience}
                      onChange={(e) => setCollabForm({ ...collabForm, yearsExperience: e.target.value })}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                      Areas of Expertise (comma-separated)
                    </span>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="CBT, Anxiety Care, Workplace Burnout, Editorial Writing"
                      value={collabForm.expertise}
                      onChange={(e) => setCollabForm({ ...collabForm, expertise: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {collabStep === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block sm:col-span-2">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                      How would you like to collaborate? *
                    </span>
                    <textarea
                      rows={5}
                      required
                      className={inputClass}
                      placeholder="Share your idea, audience/team size, or how we can work together..."
                      value={collabForm.proposal}
                      onChange={(e) => setCollabForm({ ...collabForm, proposal: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Expected Timeline</span>
                    <select
                      className={inputClass}
                      value={collabForm.expectedTimeline}
                      onChange={(e) => setCollabForm({ ...collabForm, expectedTimeline: e.target.value })}
                    >
                      <option value="Immediately">Immediately</option>
                      <option value="Within 1 month">Within 1 month</option>
                      <option value="1–3 months">1–3 months</option>
                      <option value="Flexible / Exploring">Flexible / Exploring</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                      Deck / Resume Link (optional)
                    </span>
                    <input
                      type="url"
                      className={inputClass}
                      placeholder="https://drive.google.com/..."
                      value={collabForm.attachmentUrl}
                      onChange={(e) => setCollabForm({ ...collabForm, attachmentUrl: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {collabStep === 4 && (
                <div className="rounded-xl bg-white border border-[#EBE0D6] p-5 space-y-2.5 text-[14px]">
                  <p className="text-[12px] font-bold uppercase tracking-wider text-[#D96236] m-0">
                    Review Your Application
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[#1f2a44]">
                    <div><strong>Name:</strong> {collabForm.fullName}</div>
                    <div><strong>Email:</strong> {collabForm.email}</div>
                    <div><strong>Phone:</strong> {collabForm.phone}</div>
                    <div><strong>Type:</strong> {collabForm.collabType}</div>
                    {collabForm.organization && <div><strong>Organization:</strong> {collabForm.organization}</div>}
                    {collabForm.designation && <div><strong>Designation:</strong> {collabForm.designation}</div>}
                    <div><strong>Timeline:</strong> {collabForm.expectedTimeline}</div>
                  </div>
                  <div className="pt-2 border-t border-[#F5ECE5]">
                    <strong>Proposal:</strong>
                    <p className="mt-1 mb-0 text-[#4B5563] whitespace-pre-wrap">{collabForm.proposal}</p>
                  </div>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between gap-3">
                {collabStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => setCollabStep((s) => s - 1)}
                    className="rounded-full border border-[#003366] bg-white px-6 py-2.5 text-[14px] font-semibold text-[#003366] cursor-pointer hover:bg-[#F5ECE5] transition"
                  >
                    Back
                  </button>
                ) : (
                  <span />
                )}

                {collabStep < 4 ? (
                  <button
                    type="button"
                    onClick={nextCollabStep}
                    className="rounded-full bg-[#003366] px-7 py-2.5 text-[14px] font-semibold text-white border-0 cursor-pointer hover:bg-[#002244] transition"
                  >
                    Continue →
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={collabBusy}
                    className="rounded-full bg-[#D96236] px-8 py-2.5 text-[14px] font-semibold text-white border-0 cursor-pointer hover:bg-[#c05128] disabled:opacity-60 transition"
                  >
                    {collabBusy ? 'Submitting…' : 'Submit Proposal'}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* PANEL B: ORDER & PRODUCT SUPPORT DESK */}
        {activePanel === 'orders' && (
          <div className="rounded-[20px] bg-[#FDF8F4] border border-[#EBE0D6] p-6 sm:p-10 shadow-[0_8px_28px_rgba(0,51,102,0.05)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#D96236] mb-1">
                  Fast Resolution
                </span>
                <h2
                  className="font-head font-bold text-[#003366] text-[24px] sm:text-[28px] m-0"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Order & Product Support
                </h2>
              </div>
              <Link
                href="/account/orders"
                className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white px-5 py-2.5 text-[13.5px] font-semibold no-underline hover:bg-[#002244] transition"
              >
                Track My Orders & Returns →
              </Link>
            </div>

            {ticketSuccess && (
              <div className="mb-5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3.5 text-[14px] text-[#065F46]">
                {ticketSuccess}
              </div>
            )}
            {ticketError && (
              <div className="mb-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-[13.5px] text-[#991B1B]">
                {ticketError}
              </div>
            )}

            <form onSubmit={submitOrderTicket} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={ticketForm.website}
                onChange={(e) => setTicketForm({ ...ticketForm, website: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />
              <label className="block">
                <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Your Name *</span>
                <input
                  type="text"
                  required
                  className={inputClass}
                  placeholder="Full name"
                  value={ticketForm.name}
                  onChange={(e) => setTicketForm({ ...ticketForm, name: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Email Address *</span>
                <input
                  type="email"
                  required
                  className={inputClass}
                  placeholder="you@example.com"
                  value={ticketForm.email}
                  onChange={(e) => setTicketForm({ ...ticketForm, email: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">
                  Order ID (optional)
                </span>
                <input
                  type="text"
                  className={inputClass}
                  placeholder="e.g. PQ-1042"
                  value={ticketForm.orderId}
                  onChange={(e) => setTicketForm({ ...ticketForm, orderId: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Issue Category</span>
                <select
                  className={inputClass}
                  value={ticketForm.topic}
                  onChange={(e) => setTicketForm({ ...ticketForm, topic: e.target.value })}
                >
                  <option value="orders">Order Status / Delivery</option>
                  <option value="returns">Damaged Item / Return / Refund</option>
                  <option value="billing">Payment / Billing</option>
                  <option value="general">Product Question</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">How can we help? *</span>
                <textarea
                  rows={4}
                  required
                  className={inputClass}
                  placeholder="Share details so our support team can resolve this quickly..."
                  value={ticketForm.message}
                  onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                />
              </label>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={ticketBusy}
                  className="rounded-full bg-[#003366] px-8 py-2.5 text-[14px] font-semibold text-white border-0 cursor-pointer hover:bg-[#002244] disabled:opacity-60 transition"
                >
                  {ticketBusy ? 'Raising Ticket…' : 'Raise Support Ticket'}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* ── MOBILE FAQ + DIRECT EMAIL ───────────────────────────────────────── */}
      <section className="md:hidden bg-white px-5 py-9">
        <h2
          className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          Not sure where to start?
        </h2>
        <p className="mt-2 text-[13.5px] text-[#5B6472] m-0">You can always write to us at</p>
        <a
          href="mailto:support@paniquill.com"
          className="mt-2 inline-block text-[16px] font-semibold text-[#D96B43] no-underline hover:underline"
        >
          support@paniquill.com
        </a>

        <h2
          className="mt-10 font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0 mb-4"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          Frequently asked
          <br />
          questions
        </h2>
        <div className="flex flex-col gap-3">
          {CONTACT_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className={`rounded-[16px] transition-colors ${isOpen ? 'bg-[#F0CCA0]' : 'bg-[#F8EDE4]'}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-4 flex items-center justify-between gap-3 text-left bg-transparent border-0 cursor-pointer"
                >
                  <span className="text-[13.5px] font-semibold text-[#003366] leading-[1.35]">{item.q}</span>
                  <span className="text-[18px] font-semibold text-[#D96B43] leading-none shrink-0" aria-hidden="true">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-[12.5px] leading-[1.58] text-[#374151]">{item.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── DESKTOP "NOT SURE WHERE TO START?" BANNER ──────────────────────── */}
      <section className="hidden md:block max-w-[1320px] mx-auto px-6 sm:px-10 md:px-14 lg:px-16 mt-[72px] mb-[96px]">
        <div className="w-full rounded-[16px] bg-[#FAF1EA] px-6 py-11 sm:py-14 text-center">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] leading-[1.25] mb-2.5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Not sure where to start?
          </h2>
          <p className="font-body text-[#1f2a44] text-[15px] sm:text-[16px] leading-[1.6] mb-6">
            You can always write to us at
          </p>
          <a
            href="mailto:support@paniquill.com"
            className="inline-flex items-center justify-center gap-3 bg-white rounded-[10px] px-8 sm:px-10 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] hover:shadow-[0_6px_18px_rgba(0,51,102,0.1)] text-[#003366] font-body font-medium text-[15.5px] transition-all no-underline"
          >
            <img
              src="/images/contact/mail.svg"
              alt=""
              width="20"
              height="20"
              className="w-[20px] h-[20px] object-contain shrink-0"
            />
            <span>support@paniquill.com</span>
          </a>
        </div>
      </section>
    </div>
  );
}
