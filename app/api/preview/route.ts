import { NextRequest, NextResponse } from 'next/server'
import { collectArticles, SourceName } from '@/lib/collectors'
import { summarizeArticle } from '@/lib/gemini'

export async function POST(req: NextRequest) {
  const { keywords = [], sources = ['HackerNews', 'DevTo'] } = await req.json()

  if (!keywords.length) {
    return NextResponse.json({ error: '키워드를 1개 이상 입력해주세요.' }, { status: 400 })
  }

  const rawArticles = await collectArticles(keywords, sources as SourceName[])

  // 키워드가 제목에 포함된 아티클 우선 정렬
  const sorted = [...rawArticles].sort((a, b) => {
    const aMatch = keywords.some((k: string) => a.title.toLowerCase().includes(k.toLowerCase()))
    const bMatch = keywords.some((k: string) => b.title.toLowerCase().includes(k.toLowerCase()))
    if (aMatch && !bMatch) return -1
    if (!aMatch && bMatch) return 1
    return b.upvotes - a.upvotes
  })

  const candidates = sorted.slice(0, 10)
  const articles = []

  for (const a of candidates) {
    if (articles.length >= 5) break
    const summary_ko = await summarizeArticle(a.title)
    if (!summary_ko) continue
    articles.push({ title: a.title, url: a.url, source: a.source, summary_ko })
  }

  return NextResponse.json({ articles })
}
