import { GoogleGenerativeAI } from '@google/generative-ai'

function getModel() {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
  return genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' })
}

// 지수 백오프 재시도
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let delay = 1000
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn()
    } catch (err: unknown) {
      const isRateLimit =
        err instanceof Error && (err.message.includes('429') || err.message.includes('quota'))
      if (!isRateLimit || i === maxRetries - 1) throw err
      await new Promise((r) => setTimeout(r, delay))
      delay *= 2
    }
  }
  throw new Error('Max retries exceeded')
}

export async function summarizeArticle(title: string): Promise<string | null> {
  try {
    const prompt = `다음 영문 기사 제목을 한국어로 2줄 이내로 설명해줘.
제목에서 직접 알 수 있는 내용만 써. 추측하거나 없는 내용을 지어내지 마.
기술 용어(LLM, RAG, GPU 등)는 영문 그대로 유지해.
설명문만 출력하고 다른 말은 하지 마.

제목: ${title}`

    const result = await withRetry(() => getModel().generateContent(prompt))
    return result.response.text().trim()
  } catch {
    return null
  }
}

export interface TrendKeyword {
  keyword: string
  reason: string
}

export async function extractTrendKeywords(articleTitles: string[]): Promise<TrendKeyword[]> {
  if (articleTitles.length === 0) return []

  try {
    const prompt = `Role: IT 트렌드 분석가
Input: 오늘 수집된 아티클 제목 목록:
${articleTitles.slice(0, 100).map((t, i) => `${i + 1}. ${t}`).join('\n')}

Task:
  1. 가장 많이 언급된 기술/주제 키워드 5개를 추출하라.
  2. 각 키워드에 한 줄 설명을 추가하라.
  3. 키워드는 영문 원문으로 출력하라.
  4. JSON 배열만 출력하라. 다른 설명 없이.

Output format: [{"keyword": "...", "reason": "..."}]`

    const result = await withRetry(() => getModel().generateContent(prompt))
    const text = result.response.text().trim()
    // JSON 파싱
    const jsonMatch = text.match(/\[[\s\S]*\]/)
    if (!jsonMatch) return []
    return JSON.parse(jsonMatch[0]) as TrendKeyword[]
  } catch {
    return []
  }
}
