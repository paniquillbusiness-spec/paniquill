import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MailMessage { to: string; subject: string; html: string; text?: string }

/**
 * The only place that sends email. Today it speaks to Brevo (BREVO_API_KEY); to switch provider, change this file only.
 * With no key set (local development), emails are printed to the API log instead of being sent.
 */
@Injectable()
export class MailService {
  private readonly log = new Logger('Mail');
  constructor(private readonly config: ConfigService) {}

  async send(msg: MailMessage): Promise<boolean> {
    const key = this.config.get<string>('BREVO_API_KEY');
    const fromEmail = this.config.get<string>('MAIL_FROM_EMAIL');
    const fromName = this.config.get<string>('MAIL_FROM_NAME') ?? 'Paniquill';
    if (!key || !fromEmail) {
      this.log.warn(`(email not sent: BREVO_API_KEY / MAIL_FROM_EMAIL not set) To: ${msg.to} | ${msg.subject}\n${msg.text ?? msg.html.replace(/<[^>]+>/g, ' ')}`);
      return false;
    }
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { email: fromEmail, name: fromName }, to: [{ email: msg.to }], subject: msg.subject, htmlContent: msg.html, textContent: msg.text }),
      });
      if (!res.ok) { this.log.error(`Brevo responded ${res.status}`); return false; }
      return true;
    } catch (e) {
      this.log.error(`Email failed: ${(e as Error).message}`);
      return false;
    }
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
