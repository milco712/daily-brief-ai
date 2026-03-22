import { fetchHackerNews } from './hackernews'
import { fetchReddit } from './reddit'
import { fetchDevTo } from './devto'
import { fetchGitHubTrending } from './github-trending'
import type { RawArticle } from './types'

export type SourceName = 'HackerNews' | 'Reddit' | 'DevTo' | 'GitHubTrending'

const COLLECTORS: Record<SourceName, (keywords: string[]) => Promise<RawArticle[]>> = {
  HackerNews: fetchHackerNews,
  Reddit: fetchReddit,
  DevTo: fetchDevTo,
  GitHubTrending: fetchGitHubTrending,
}

export async function collectArticles(
  keywords: string[],
  activeSources: SourceName[]
): Promise<RawArticle[]> {
  const fetches = activeSources.map((source) => COLLECTORS[source](keywords))
  const results = await Promise.allSettled(fetches)

  const articles: RawArticle[] = []
  for (const result of results) {
    if (result.status === 'fulfilled') {
      articles.push(...result.value)
    }
  }

  // upvotes 내림차순 정렬
  return articles.sort((a, b) => b.upvotes - a.upvotes)
}

export type { RawArticle }
