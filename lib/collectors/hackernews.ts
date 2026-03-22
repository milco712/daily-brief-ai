import { RawArticle } from './types'

export async function fetchHackerNews(keywords: string[]): Promise<RawArticle[]> {
  const results: RawArticle[] = []

  for (const keyword of keywords) {
    try {
      const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(keyword)}&tags=story&hitsPerPage=10&numericFilters=created_at_i>${Math.floor((Date.now() - 86400000) / 1000)}`
      const res = await fetch(url)
      if (!res.ok) continue
      const data = await res.json()

      for (const hit of data.hits ?? []) {
        if (!hit.url || !hit.title) continue
        results.push({
          source: 'HackerNews',
          url: hit.url,
          title: hit.title,
          upvotes: hit.points ?? 0,
        })
      }
    } catch {
      // 개별 키워드 실패는 skip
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
