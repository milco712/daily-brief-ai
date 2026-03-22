import { RawArticle } from './types'

const TECH_SUBREDDITS = ['programming', 'technology', 'MachineLearning', 'artificial', 'webdev', 'coding']

export async function fetchReddit(keywords: string[]): Promise<RawArticle[]> {
  const results: RawArticle[] = []

  for (const keyword of keywords) {
    try {
      const subreddit = TECH_SUBREDDITS.join('+')
      const url = `https://www.reddit.com/r/${subreddit}/search.json?q=${encodeURIComponent(keyword)}&sort=top&t=day&limit=10&restrict_sr=true`
      const res = await fetch(url, {
        headers: { 'User-Agent': 'DailyBriefAI/1.0' },
      })
      if (!res.ok) continue
      const data = await res.json()

      for (const post of data?.data?.children ?? []) {
        const p = post.data
        if (!p?.url || !p?.title || p.is_self) continue
        results.push({
          source: 'Reddit',
          url: p.url,
          title: p.title,
          upvotes: p.ups ?? 0,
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
