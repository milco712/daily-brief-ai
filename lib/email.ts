import { Resend } from 'resend'

function getResend() {
  return new Resend(process.env.RESEND_API_KEY!)
}

export interface ArticleSummary {
  title: string
  url: string
  source: string
  summary_ko: string | null
}

export interface NewsletterPayload {
  to: string
  keywords: string[]
  articles: ArticleSummary[]
  settingsUrl: string
  unsubscribeUrl: string
}

export async function sendNewsletter(payload: NewsletterPayload) {
  const { to, keywords, articles, settingsUrl, unsubscribeUrl } = payload
  const html = buildHtml({ keywords, articles, settingsUrl, unsubscribeUrl })

  return getResend().emails.send({
    from: process.env.EMAIL_FROM ?? 'Daily Brief AI <brief@yourdomain.com>',
    to,
    subject: `Daily Brief AI - ${new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })} 오늘의 IT 브리핑`,
    html,
  })
}

export async function sendEmptyNewsletter(to: string, settingsUrl: string, unsubscribeUrl: string) {
  return getResend().emails.send({
    from: process.env.EMAIL_FROM ?? 'Daily Brief AI <brief@yourdomain.com>',
    to,
    subject: `Daily Brief AI - 오늘은 관련 소식이 없습니다`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
        <h2 style="color:#1a1a1a;">Daily Brief AI</h2>
        <p style="color:#555;">오늘은 설정된 키워드와 관련된 새 소식이 없습니다.</p>
        <p style="color:#555;">키워드를 변경하거나 소스를 추가하면 더 많은 소식을 받을 수 있습니다.</p>
        <p><a href="${settingsUrl}" style="color:#6366f1;">구독 설정 변경하기</a></p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
        <p style="font-size:12px;color:#999;">
          <a href="${unsubscribeUrl}" style="color:#999;">수신 거부</a>
        </p>
      </div>`,
  })
}

function buildHtml({
  keywords,
  articles,
  settingsUrl,
  unsubscribeUrl,
}: Omit<NewsletterPayload, 'to'>) {
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

  const articlesHtml = articles
    .map(
      (a) => `
    <div style="border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin-bottom:16px;">
      <div style="font-size:11px;color:#6366f1;font-weight:600;margin-bottom:4px;">${a.source}</div>
      <a href="${a.url}" style="font-size:16px;font-weight:600;color:#1a1a1a;text-decoration:none;">${a.title}</a>
      ${a.summary_ko ? `<p style="font-size:14px;color:#555;margin:8px 0 0;">${a.summary_ko}</p>` : ''}
      <a href="${a.url}" style="font-size:13px;color:#6366f1;margin-top:8px;display:inline-block;">원문 읽기 →</a>
    </div>`
    )
    .join('')

  return `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="background:#f9fafb;padding:24px 0;">
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">

    <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:32px 24px;">
      <h1 style="color:#fff;margin:0;font-size:24px;">Daily Brief AI</h1>
      <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px;">${today} · 오늘의 IT 브리핑</p>
    </div>

    <div style="padding:24px;">
      <div style="margin-bottom:20px;">
        <span style="font-size:12px;color:#6b7280;">추적 중인 키워드: </span>
        ${keywords.map((k) => `<span style="display:inline-block;background:#f3f4f6;border-radius:4px;padding:2px 8px;font-size:12px;margin:2px;">${k}</span>`).join('')}
      </div>

      ${articlesHtml}
    </div>

    <div style="border-top:1px solid #f3f4f6;padding:16px 24px;background:#f9fafb;">
      <p style="font-size:13px;color:#6b7280;margin:0;">
        <a href="${settingsUrl}" style="color:#6366f1;text-decoration:none;">설정 변경</a>
        &nbsp;·&nbsp;
        <a href="${unsubscribeUrl}" style="color:#9ca3af;text-decoration:none;">수신 거부</a>
      </p>
    </div>

  </div>
</body>
</html>`
}
