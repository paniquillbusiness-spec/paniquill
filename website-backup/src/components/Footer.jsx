'use client';

import { useState } from 'react';
import Link from 'next/link';
import TurnstileWidget from './TurnstileWidget';

const SITE = {
  apiBase: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api',
  phone: '+91 xxxxxxxxxx',
  phoneRaw: '+919999999999',
  email: 'paniquill76@gmail.com',
};

export default function Footer() {
  const [nlEmail, setNlEmail] = useState('');
  const [nlBusy, setNlBusy] = useState(false);
  const [nlMsg, setNlMsg] = useState({ text: '', err: false });

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    enquiry: '',
    hp_field: '',
  });
  const [captchaToken, setCaptchaToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ text: '', err: false });

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!nlEmail) return;
    setNlBusy(true);
    setNlMsg({ text: '', err: false });
    try {
      const res = await fetch(`${SITE.apiBase}/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: nlEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message?.toString() || 'Something went wrong.');
      setNlEmail('');
      setNlMsg({ text: 'Thank you! Please check your inbox.', err: false });
    } catch (err) {
      setNlMsg({ text: err.message || 'Something went wrong.', err: true });
    } finally {
      setNlBusy(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ text: '', err: false });
    const name = `${formData.firstName} ${formData.lastName}`.trim();
    try {
      const res = await fetch(`${SITE.apiBase}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: 'general',
          name,
          email: formData.email,
          phone: formData.phone || undefined,
          message: formData.enquiry,
          hp_field: formData.hp_field || undefined,
          captchaToken: captchaToken || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = Array.isArray(data.message)
          ? data.message[0]
          : data.message || 'Could not send. Please try again.';
        throw new Error(errMsg);
      }
      setFormData({ firstName: '', lastName: '', email: '', phone: '', enquiry: '', hp_field: '' });
      setMsg({ text: 'Thank you! We have received your enquiry.', err: false });
    } catch (err) {
      setMsg({ text: err.message || 'Could not send. Please try again.', err: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="w-full overflow-hidden bg-[#F2E9E2] text-[#003366] [font-family:'Poppins',sans-serif]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 lg:pl-10 lg:pr-[45px] pt-10 md:pt-12 pb-0">

        {/* Top 2-Column Section */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-16 items-start">

          {/* Left Column: Get In Touch */}
          <div className="flex flex-col items-start max-w-[460px]">
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#003366] leading-tight m-0 [font-family:'Playfair_Display',serif]">
              Get In Touch With Us
            </h2>

            {/* Newsletter Subscription */}
            <form onSubmit={handleSubscribe} className="w-full mt-7 flex flex-col items-start" aria-label="Newsletter signup">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Enter Email Address"
                required
                value={nlEmail}
                onChange={(e) => setNlEmail(e.target.value)}
                className="!w-full !max-w-[420px] !bg-transparent !border-0 !border-b !border-[#003366] !rounded-none !px-0 !pb-2.5 !text-lg !text-[#003366] placeholder:!text-[#003366] focus:!outline-none focus:!ring-0 focus:!border-b-2 transition-colors"
              />
              <button
                type="submit"
                disabled={nlBusy}
                className="mt-5 inline-flex min-h-[46px] items-center justify-center rounded-full !bg-[#003366] px-7 text-[15px] font-base text-white transition-opacity hover:opacity-90 active:scale-95 disabled:opacity-50"
              >
                {nlBusy ? 'Subscribing…' : 'Subscribe Now'}
              </button>
              {nlMsg.text && (
                <p className={`mt-2 text-sm ${nlMsg.err ? 'text-red-600' : 'text-green-700'}`}>
                  {nlMsg.text}
                </p>
              )}
            </form>

            {/* Social Icons (Instagram, YouTube, Facebook) */}
            <div className="flex items-center gap-5 mt-7 text-[#003366]">
              {/* Instagram */}
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="hover:opacity-75 transition-opacity"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>

              {/* YouTube */}
              <a
                href="https://www.youtube.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="hover:opacity-75 transition-opacity"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="4" />
                  <path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none" />
                </svg>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="hover:opacity-75 transition-opacity"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.9 3.77-3.9 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" />
                </svg>
              </a>
            </div>

            {/* Phone */}
            <div className="flex items-center gap-3 mt-7 text-[16px] text-black">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0 text-black"
              >
                <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
                <path d="M15 2a9 9 0 0 1 7 7M15 6a5 5 0 0 1 3 3" />
              </svg>
              <a href={`tel:${SITE.phoneRaw}`} className="hover:underline text-black">
                {SITE.phone}
              </a>
            </div>

            {/* Email */}
            <div className="flex items-center gap-3 mt-3.5 text-[16px] text-black">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0 text-black"
              >
                <rect x="3" y="5" width="18" height="14" rx="1" />
                <path d="m3 6 9 7 9-7" />
              </svg>
              <a href={`mailto:${SITE.email}`} className="hover:underline text-black">
                {SITE.email}
              </a>
            </div>
          </div>

          {/* Right Column: White Enquiry Form Card */}
          <form
            onSubmit={handleSend}
            aria-label="Contact enquiry"
            className="rounded-[22px] bg-white p-4 sm:p-9 shadow-sm w-full"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 sm:gap-y-5">
              <div>
                <label htmlFor="first-name" className="mb-2 block text-[15px] font-medium text-[#003366]">
                  Full Name
                </label>
                <input
                  id="first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  required
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  className="!h-[44px] !w-full !rounded-[12px] !border-0 !border-none !bg-[#D9D9D9] !px-3.5 !text-[15px] !text-[#003366] focus:!outline-none focus:!ring-2 focus:!ring-[#003366] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="last-name" className="mb-2 block text-[15px] font-medium text-[#003366]">
                  Last Name
                </label>
                <input
                  id="last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  required
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  className="!h-[44px] !w-full !rounded-[12px] !border-0 !border-none !bg-[#D9D9D9] !px-3.5 !text-[15px] !text-[#003366] focus:!outline-none focus:!ring-2 focus:!ring-[#003366] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="mb-2 block text-[15px] font-medium text-[#003366]">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="!h-[44px] !w-full !rounded-[12px] !border-0 !border-none !bg-[#D9D9D9] !px-3.5 !text-[15px] !text-[#003366] focus:!outline-none focus:!ring-2 focus:!ring-[#003366] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="contact-phone" className="mb-2 block text-[15px] font-medium text-[#003366]">
                  Contact Number
                </label>
                <input
                  id="contact-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="!h-[44px] !w-full !rounded-[12px] !border-0 !border-none !bg-[#D9D9D9] !px-3.5 !text-[15px] !text-[#003366] focus:!outline-none focus:!ring-2 focus:!ring-[#003366] transition-colors"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="enquiry" className="mb-2 block text-[15px] font-medium text-[#003366]">
                  Your Enquiry
                </label>
                <textarea
                  id="enquiry"
                  name="enquiry"
                  required
                  value={formData.enquiry}
                  onChange={(e) => setFormData({ ...formData, enquiry: e.target.value })}
                  className="!block !h-[145px] !w-full !resize-none !rounded-[14px] !border-0 !border-none !bg-[#D9D9D9] !p-3.5 !text-[15px] !text-[#003366] focus:!outline-none focus:!ring-2 focus:!ring-[#003366] transition-colors"
                />
              </div>
            </div>

            <input
              type="text"
              name="hp_field"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={formData.hp_field}
              onChange={(e) => setFormData({ ...formData, hp_field: e.target.value })}
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
            />
            <TurnstileWidget onToken={setCaptchaToken} />

            {msg.text && (
              <p className={`mt-3 text-sm ${msg.err ? 'text-red-600' : 'text-green-700'}`}>
                {msg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-6 inline-flex h-[46px] min-w-[125px] items-center justify-center rounded-full !bg-[#D5D8DC] px-7 text-[15px] font-semibold text-[#1f2937] hover:!bg-[#c8ccd1] transition-colors disabled:opacity-50"
            >
              {busy ? 'Submitting…' : 'Submit'}
            </button>
          </form>
        </div>

        {/* Legal Row */}
        <div className="mt-10 sm:mt-16 md:mt-20 flex flex-col gap-2.5 sm:gap-4 sm:flex-row sm:items-center sm:justify-between text-[#003366] [font-family:'Poppins',sans-serif] font-normal text-[12px] sm:text-[18px] leading-[1.25] tracking-normal capitalize">
          <p className="m-0">© 2025 Paniquill. All Rights Reserved.</p>
          <nav aria-label="Legal" className="flex items-center gap-5 sm:gap-8 md:gap-11">
            <Link href="/privacy" className="hover:underline text-[#003366]">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline text-[#003366]">
              Term Of Services
            </Link>
          </nav>
        </div>
      </div>

      {/* Giant PANIQUILL Wordmark with clipped bottom */}
      <div
        className=" text-center select-none pointer-events-none overflow-hidden h-[0.80em] flex items-start justify-center text-[min(19.5vw,270px)] font-serif font-bold text-[#003366] leading-[0.85] tracking-[-0.03em] [font-family:'Playfair_Display',serif] drop-shadow-[0_4px_4px_rgba(0,0,0,0.25)]"
        aria-hidden="true"
      >
        PANIQUILL
      </div>
    </footer>
  );
}
