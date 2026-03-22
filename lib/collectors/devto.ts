import { RawArticle } from './types'

export async function fetchDevTo(keywords: string[]): Promise<RawArticle[]> {
  const results: RawArticle[] = []

  for (const keyword of keywords) {
    try {
      const url = `https://dev.to/api/articles?tag=${encodeURIComponent(keyword.toLowerCase())}&per_page=10&top=1`
      const res = await fetch(url, {
        headers: { 'User-Agent': 'DailyBriefAI/1.0' },
      })
      if (!res.ok) continue
      const data = await res.json()

      for (const article of data ?? []) {
        if (!article.url || !article.title) continue
        results.push({
          source: 'DevTo',
          url: article.url,
          title: article.title,
          upvotes: article.positive_reactions_count ?? 0,
        })
      }
    } catch {
      // skip
    }
  }

  return dedup(results)
}

function dedup(articles: RawArticle[]): RawArticle[] {
  const seen = new Set<string>()
  return articles.filter((a) => {
    if (seen.has(a.url)) return false
    seen.add(a.url)
    return true
  })
}
