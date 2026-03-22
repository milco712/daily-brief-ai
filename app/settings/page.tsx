'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'

const ALL_SOURCES = [
  { id: 'HackerNews', label: 'Hacker News' },
  { id: 'Reddit', label: 'Reddit' },
  { id: 'DevTo', label: 'Dev.to' },
  { id: 'GitHubTrending', label: 'GitHub Trending' },
]

function SettingsForm() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const emailParam = searchParams.get('email') ?? ''

  const [email, setEmail] = useState(emailParam)
  const [keywords, setKeywords] = useState<string[]>([])
  const [keywordInput, setKeywordInput] = useState('')
  const [activeSources, setActiveSources] = useState<string[]>(ALL_SOURCES.map((s) => s.id))
  const [newsletterTime, setNewsletterTime] = useState('08:00:00')
  const [isActive, setIsActive] = useState(true)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!emailParam) return
    loadSettings(emailParam)
  }, [emailParam])

  async function loadSettings(e: string) {
    setFetching(true)
    try {
      const res = await fetch(`/api/subscribe?email=${encodeURIComponent(e)}`)
      const data = await res.json()
      if (data.exists) {
        setKeywords(data.keywords)
        setNewsletterTime(data.newsletter_time)
        setIsActive(data.is_active)
        const activeSrc = data.sources.filter((s: { is_active: boolean }) => s.is_active).map((s: { source_name: string }) => s.source_name)
        setActiveSources(activeSrc)
      }
    } finally {
      setFetching(false)
    }
  }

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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!email) return setError('이메일을 입력해주세요.')

    setLoading(true)
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, keywords, newsletter_time: newsletterTime, sources: activeSources }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  async function toggleActive() {
    const next = !isActive
    setIsActive(next)
    await fetch('/api/unsubscribe', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, is_active: next }),
    })
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 py-12 px-4">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <Link href="/" className="text-sm text-indigo-500 hover:underline">← 홈으로</Link>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">구독 설정</h1>
          </div>
          {/* 발송 실행/멈춤 토글 */}
          <button
            type="button"
            onClick={toggleActive}
            className={`flex items-center gap-2 text-sm rounded-full px-4 py-2 border transition font-medium ${
              isActive
                ? 'bg-green-50 border-green-300 text-green-700'
                : 'bg-gray-100 border-gray-200 text-gray-500'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
            {isActive ? '발송 중' : '발송 멈춤'}
          </button>
        </div>

        {fetching ? (
          <div className="text-center text-gray-400 py-20">설정 불러오는 중...</div>
        ) : (
          <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-lg p-8 space-y-6">
            {/* 이메일 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  router.replace(`/settings?email=${encodeURIComponent(e.target.value)}`)
                }}
                onBlur={() => email && loadSettings(email)}
                placeholder="your@email.com"
                className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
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
                  placeholder="키워드 입력 후 Enter"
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
            {saved && <p className="text-green-600 text-sm">저장됐습니다.</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-500 text-white rounded-xl py-3 text-sm font-semibold hover:bg-indigo-600 transition disabled:opacity-50"
            >
              {loading ? '저장 중...' : '설정 저장'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-gray-400">불러오는 중...</div>}>
      <SettingsForm />
    </Suspense>
  )
}
