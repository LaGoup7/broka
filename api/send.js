import { Redis } from '@upstash/redis';
import nodemailer from 'nodemailer';

const SITE = 'https://ferme-broka.fr';
const GUIDE = '/guide-gratuit-broka.pdf';
const UNAVAILABLE = 'L’envoi par e-mail est indisponible. Vous pouvez télécharger le PDF directement.';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const input = req.body?.email;
  const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(email)) {
    return res.status(400).json({ error: 'Vérifiez votre adresse e-mail.' });
  }

  const preview = process.env.VERCEL_ENV === 'preview';
  const testEmail = process.env.BROKA_TEST_EMAIL?.trim().toLowerCase();
  if (preview && (!testEmail || email !== testEmail)) {
    return res.status(503).json({ error: UNAVAILABLE });
  }

  const { KV_REST_API_URL, KV_REST_API_TOKEN, GMAIL_USER, GMAIL_PASS } = process.env;
  if (!KV_REST_API_URL || !KV_REST_API_TOKEN || !GMAIL_USER || !GMAIL_PASS) {
    return res.status(503).json({ error: UNAVAILABLE });
  }

  try {
    const kv = new Redis({ url: KV_REST_API_URL, token: KV_REST_API_TOKEN });
    const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
    const hour = Math.floor(Date.now() / 3600000);
    const rateKey = `rl:guide:${hour}:${ip || 'unknown'}`;
    const [count] = await kv.multi().incr(rateKey).expire(rateKey, 3600).exec();
    if (count > 5) {
      return res.status(429).json({ error: 'Trop de demandes. Vous pouvez télécharger le PDF directement.' });
    }

    const base = preview ? new URL(`https://${process.env.VERCEL_URL}`).origin : SITE;
    const guideUrl = base + GUIDE;
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: GMAIL_USER, pass: GMAIL_PASS },
    });
    const sent = await transporter.sendMail({
      from: `"BroKa" <${GMAIL_USER}>`,
      to: { name: '', address: email },
      replyTo: 'contact@ferme-broka.fr',
      subject: 'Vos 7 recettes au vinaigre de cidre · BroKa',
      text: `Bonjour,\n\nVoici le guide de recettes Sagar Ozpina : ${guideUrl}\n\nPour commencer, essayez la vinaigrette du verger.\n\nMaïté et Olivier · Ferme Goyhenetxea, Garindein`,
      html: `<div lang="fr" style="max-width:560px;margin:auto;background:#faf5eb;color:#172c19;padding:28px;font-family:Georgia,serif">
        <p>Ferme Goyhenetxea · Garindein</p>
        <h1>Vos 7 recettes au vinaigre de cidre</h1>
        <p>Commencez par la vinaigrette du verger, puis essayez le Sagar Ozpina avec des légumes rôtis ou dans une marinade.</p>
        <p><a href="${guideUrl}" style="display:inline-block;background:#172c19;color:#fff;padding:12px 18px;text-decoration:none">Télécharger le guide PDF</a></p>
        <p>Bonne cuisine,<br>Maïté et Olivier</p>
      </div>`,
    });
    if (!sent.accepted?.length) throw new Error('Guide email not accepted');
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Guide email failed:', error.code ?? error.name);
    return res.status(503).json({ error: UNAVAILABLE });
  }
}
