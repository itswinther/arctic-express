// Transactional email through Resend (resend.com, POST /emails). Used for sign-in links only. With no RESEND_API_KEY the
// message is not sent: the caller logs the link instead (local development and the offline demo). Never logs the key.
import { envOptional } from '../env.ts'

export const emailConfigured = (): boolean => !!envOptional('RESEND_API_KEY')

export async function sendEmail(m: { to: string; subject: string; text: string; html: string }): Promise<void> {
  const key = envOptional('RESEND_API_KEY')
  if (!key) throw new Error('RESEND_API_KEY is not set')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'user-agent': 'tervas/0.1' },
    body: JSON.stringify({ from: envOptional('AUTH_FROM') ?? 'Tervas <sign-in@tervas.app>', to: [m.to], subject: m.subject, text: m.text, html: m.html }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`)
}
