import { RawArticle } from './types'

export async function fetchGitHubTrending(keywords: string[]): Promise<RawArticle[]> {
  const results: RawArticle[] = []

  for (const keyword of keywords) {
    try {
      // GitHub Search API로 최근 스타 많은 저장소 검색
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(keyword)}+created:>${getYesterday()}&sort=stars&order=desc&per_page=5`
      const headers: Record<string, string> = { 'User-Agent': 'DailyBriefAI/1.0' }
      if (process.env.GITHUB_TOKEN) {
        headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`
      }

      const res = await fetch(url, { headers })
      if (!res.ok) {
        // fallback: ossinsight.io
        await fallbackOssInsight(keyword, results)
        continue
      }
      const data = await res.json()

      for (const repo of data?.items ?? []) {
        results.push({
          source: 'GitHubTrending',
          url: repo.html_url,
          title: `[${repo.full_name}] ${repo.description ?? ''}`.trim(),
          upvotes: repo.stargazers_count ?? 0,
        })
      }
    } catch {
      // skip
    }
  }

  return dedup(results)
}

async function fallbackOssInsight(keyword: string, results: RawArticle[]) {
  try {
    const url = `https://api.ossinsight.io/v1/repos/trending?period=past_24_hours&language=&keyword=${encodeURIComponent(keyword)}&limit=5`
    const res = await fetch(url, { headers: { 'User-Agent': 'DailyBriefAI/1.0' } })
    if (!res.ok) return
    const data = await res.json()
    for (const repo of data?.data ?? []) {
      results.push({
        source: 'GitHubTrending',
        url: `https://github.com/${repo.repo_name}`,
        title: repo.repo_name,
        upvotes: repo.stars ?? 0,
      })
    }
  } catch {
    // skip
  }
}

function getYesterday(): string {
  const d = new Date(Date.now() - 86400000)
  return d.toISOString().split('T')[0]
}

function dedup(articles: RawArticle[]): RawArticle[] {
  const seen = new Set<string>()
  return articles.filter((a) => {
    if (seen.has(a.url)) return false
    seen.add(a.url)
    return true
  })
}
