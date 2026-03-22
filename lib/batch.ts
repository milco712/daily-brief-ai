import { supabase } from './supabase'
import { collectArticles, SourceName } from './collectors'
import { summarizeArticle, extractTrendKeywords } from './gemini'
import { sendNewsletter, sendEmptyNewsletter, ArticleSummary } from './email'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'
const MAX_ARTICLES = 5 // 이메일에 포함할 최대 아티클 수

// 제목에 키워드가 포함된 아티클을 상위로 정렬
function sortByRelevance(articles: import('./collectors').RawArticle[], keywords: string[]) {
  return [...articles].sort((a, b) => {
    const aMatch = keywords.some((k) => a.title.toLowerCase().includes(k.toLowerCase()))
    const bMatch = keywords.some((k) => b.title.toLowerCase().includes(k.toLowerCase()))
    if (aMatch && !bMatch) return -1
    if (!aMatch && bMatch) return 1
    return b.upvotes - a.upvotes
  })
}

function getKSTTime(): string {
  // KST = UTC+9
  const now = new Date()
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return `${String(kst.getUTCHours()).padStart(2, '0')}:${String(kst.getUTCMinutes()).padStart(2, '0')}:00`
}

export async function runBatch() {
  const currentTime = getKSTTime()

  // 발송 시간이 된 활성 구독자 조회 (±5분 허용)
  const { data: subscribers, error } = await supabase
    .from('subscribers')
    .select('id, email, newsletter_time')
    .eq('is_active', true)

  if (error || !subscribers?.length) return { sent: 0, skipped: 0 }

  const targets = subscribers.filter((s) => isTimeMatch(s.newsletter_time, currentTime))
  let sent = 0
  let skipped = 0

  for (const subscriber of targets) {
    try {
      const result = await processSubscriber(subscriber.id, subscriber.email)
      if (result) sent++
      else skipped++
    } catch {
      skipped++
    }
    // rate limit 방지: 구독자 간 1초 대기
    await new Promise((r) => setTimeout(r, 1000))
  }

  return { sent, skipped }
}

async function processSubscriber(subscriberId: string, email: string): Promise<boolean> {
  // 오늘 이미 발송했는지 확인
  const today = new Date().toISOString().split('T')[0]
  const { data: existing } = await supabase
    .from('sent_logs')
    .select('id')
    .eq('subscriber_id', subscriberId)
    .gte('sent_at', `${today}T00:00:00Z`)
    .limit(1)
    .single()

  if (existing) return false // 중복 발송 skip

  // 키워드 및 활성 소스 조회
  const [{ data: keywords }, { data: sources }] = await Promise.all([
    supabase.from('keywords').select('keyword_text').eq('subscriber_id', subscriberId),
    supabase.from('sources').select('source_name').eq('subscriber_id', subscriberId).eq('is_active', true),
  ])

  const keywordList = keywords?.map((k) => k.keyword_text) ?? []
  const sourceList = (sources?.map((s) => s.source_name) ?? ['HackerNews', 'DevTo']) as SourceName[]

  if (keywordList.length === 0) return false

  // 아티클 수집 + 키워드 관련성 순으로 정렬
  const rawArticles = await collectArticles(keywordList, sourceList)
  const sorted = sortByRelevance(rawArticles, keywordList)

  if (sorted.length === 0) {
    await sendEmptyNewsletter(
      email,
      `${BASE_URL}/settings?email=${encodeURIComponent(email)}`,
      `${BASE_URL}/api/unsubscribe?email=${encodeURIComponent(email)}`
    )
    await logSent(subscriberId, 'empty', [])
    return true
  }

  // 요약 생성 (최대 MAX_ARTICLES * 2개 시도 → 요약 성공한 것만 최종 포함)
  const candidates = sorted.slice(0, MAX_ARTICLES * 2)
  const summaries: ArticleSummary[] = []
  const articleIds: string[] = []

  for (const raw of candidates) {
    if (summaries.length >= MAX_ARTICLES) break

    const { data: saved } = await supabase
      .from('articles')
      .upsert({ source: raw.source, url: raw.url, title: raw.title, upvotes: raw.upvotes }, { onConflict: 'url' })
      .select('id, summary_ko')
      .single()

    let summaryKo = saved?.summary_ko ?? null

    if (!summaryKo) {
      summaryKo = await summarizeArticle(raw.title)
      if (summaryKo && saved?.id) {
        await supabase.from('articles').update({ summary_ko: summaryKo }).eq('id', saved.id)
      }
    }

    // 요약이 없는 아티클은 발송에서 제외
    if (!summaryKo) continue

    if (saved?.id) articleIds.push(saved.id)
    summaries.push({ title: raw.title, url: raw.url, source: raw.source, summary_ko: summaryKo })

    await new Promise((r) => setTimeout(r, 1000))
  }

  if (summaries.length === 0) {
    await sendEmptyNewsletter(
      email,
      `${BASE_URL}/settings?email=${encodeURIComponent(email)}`,
      `${BASE_URL}/api/unsubscribe?email=${encodeURIComponent(email)}`
    )
    await logSent(subscriberId, 'empty', [])
    return true
  }

  // 이메일 발송
  await sendNewsletter({
    to: email,
    keywords: keywordList,
    articles: summaries,
    settingsUrl: `${BASE_URL}/settings?email=${encodeURIComponent(email)}`,
    unsubscribeUrl: `${BASE_URL}/api/unsubscribe?email=${encodeURIComponent(email)}`,
  })

  await logSent(subscriberId, 'success', articleIds)
  return true
}

async function logSent(subscriberId: string, status: string, articleIds: string[]) {
  await supabase.from('sent_logs').insert({
    subscriber_id: subscriberId,
    status,
    article_ids: articleIds,
  })
}

// 현재 시각이 발송 시각과 ±5분 이내인지 확인
function isTimeMatch(newsletterTime: string, currentTime: string): boolean {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }
  const diff = Math.abs(toMinutes(newsletterTime) - toMinutes(currentTime))
  return diff <= 5
}

// 트렌드 키워드 캐시 갱신 (하루 1회)
export async function refreshTrendCache() {
  const { data: articles } = await supabase
    .from('articles')
    .select('title')
    .gte('collected_at', new Date(Date.now() - 86400000).toISOString())
    .limit(100)

  const titles = articles?.map((a) => a.title) ?? []
  const keywords = await extractTrendKeywords(titles)
  if (keywords.length === 0) return

  await supabase.from('trend_cache').insert({ keywords })
}
