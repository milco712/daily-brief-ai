'use client'

import { useState } from 'react'
import Link from 'next/link'

const ALL_SOURCES = [
  { id: 'HackerNews', label: 'Hacker News' },
  { id: 'Reddit', label: 'Reddit' },
  { id: 'DevTo', label: 'Dev.to' },
  { id: 'GitHubTrending', label: 'GitHub Trending' },
]

export default function Home() {
  const [email, setEmail] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [keywords, setKeywords] = useState<string[]>([])
  const [activeSources, setActiveSources] = useState<string[]>(ALL_SOURCES.map((s) => s.id))
  const [newsletterTime, setNewsletterTime] = useState('08:00:00')
  const [loading, setLoading] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ title: string; url: string; source: string; summary_ko: string | null }[]>([])

  function addKeyword() {
    const trimmed = keywordInput.trim()
    if (!trimmed || keywords.includes(trimmed) || keywords.length >= 10) return
    setKeywords([...keywords, trimmed])
    setKeywordInput('')
  }

  function removeKeyword(k: string) {
    setKeywords(keywords.filter((kw) => kw !== k))
  }

  function toggleSource(id: string) {
    setActiveSources((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!email) return setError('이메일을 입력해주세요.')
    if (keywords.length === 0) return setError('키워드를 1개 이상 추가해주세요.')

    setLoading(true)
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, keywords, newsletter_time: newsletterTime, sources: activeSources }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  async function handlePreview() {
    if (keywords.length === 0) return setError('키워드를 1개 이상 추가해주세요.')
    setError('')
    setPreviewLoading(true)
    setPreview([])
    try {
      const res = await fetch('/api/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords, sources: activeSources }),
      })
      const data = await res.json()
      setPreview(data.articles ?? [])
    } catch {
      setError('미리보기 불러오기에 실패했습니다.')
    } finally {
      setPreviewLoading(false)
    }
  }

  if (done) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-lg p-10 max-w-md w-full text-center">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">구독 완료!</h2>
          <p className="text-gray-500 mb-6">
            <strong>{email}</strong>으로 매일{' '}
            <strong>{newsletterTime.slice(0, 5)}</strong>에 브리핑이 발송됩니다.
          </p>
          <Link href={`/settings?email=${encodeURIComponent(email)}`} className="text-indigo-600 underline text-sm">
            설정 변경하기
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 py-12 px-4">
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-3">Daily Brief AI</h1>
          <p className="text-gray-500 text-lg">글로벌 IT 소식을 매일 아침 한국어로 받아보세요.</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-lg p-8 space-y-6">
          {/* 이메일 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <p className="text-xs text-gray-400 mt-1">
              이미 구독 중이라면{' '}
              <Link href={`/settings?email=${encodeURIComponent(email)}`} className="text-indigo-500 underline">
                설정 변경
              </Link>
            </p>
          </div>

          {/* 키워드 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              관심 키워드 <span className="text-gray-400 font-normal">({keywords.length}/10)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                placeholder="예: LLM, Next.js, Rust"
                className="flex-1 border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <button
                type="button"
                onClick={addKeyword}
                className="bg-indigo-100 text-indigo-600 rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-indigo-200 transition"
              >
                추가
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {keywords.map((k) => (
                <span key={k} className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-sm rounded-full px-3 py-1">
                  {k}
                  <button type="button" onClick={() => removeKeyword(k)} className="text-indigo-400 hover:text-indigo-600">×</button>
                </span>
              ))}
            </div>
          </div>

          {/* 소스 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">정보 소스</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_SOURCES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSource(s.id)}
                  className={`text-sm rounded-lg px-3 py-2 border transition ${
                    activeSources.includes(s.id)
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-medium'
                      : 'bg-white border-gray-200 text-gray-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* 발송 시간 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">발송 시간</label>
            <input
              type="time"
              value={newsletterTime.slice(0, 5)}
              onChange={(e) => setNewsletterTime(e.target.value + ':00')}
              className="border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handlePreview}
              disabled={previewLoading}
              className="flex-1 border border-indigo-300 text-indigo-600 rounded-xl py-3 text-sm font-medium hover:bg-indigo-50 transition disabled:opacity-50"
            >
              {previewLoading ? '불러오는 중...' : '미리보기'}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-indigo-500 text-white rounded-xl py-3 text-sm font-semibold hover:bg-indigo-600 transition disabled:opacity-50"
            >
              {loading ? '처리 중...' : '구독 시작'}
            </button>
          </div>
        </form>

        {/* 미리보기 결과 */}
        {preview.length > 0 && (
          <div className="mt-6 space-y-4">
            <h3 className="font-semibold text-gray-700">미리보기 결과</h3>
            {preview.map((a, i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm p-4">
                <div className="text-xs text-indigo-500 font-semibold mb-1">{a.source}</div>
                <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gray-800 hover:underline">
                  {a.title}
                </a>
                {a.summary_ko && <p className="text-sm text-gray-500 mt-1">{a.summary_ko}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
