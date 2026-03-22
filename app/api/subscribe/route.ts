import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

const ALL_SOURCES = ['HackerNews', 'Reddit', 'DevTo', 'GitHubTrending']

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { email, keywords = [], newsletter_time = '08:00:00', sources } = body

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: '유효한 이메일을 입력해주세요.' }, { status: 400 })
  }
  if (keywords.length > 10) {
    return NextResponse.json({ error: '키워드는 최대 10개까지 등록 가능합니다.' }, { status: 400 })
  }

  // 구독자 upsert
  const { data: subscriber, error } = await supabase
    .from('subscribers')
    .upsert({ email, newsletter_time, is_active: true }, { onConflict: 'email' })
    .select('id')
    .single()

  if (error || !subscriber) {
    return NextResponse.json({ error: '구독 처리 중 오류가 발생했습니다.' }, { status: 500 })
  }

  const subscriberId = subscriber.id

  // 키워드 교체 (기존 삭제 후 재등록)
  await supabase.from('keywords').delete().eq('subscriber_id', subscriberId)
  if (keywords.length > 0) {
    await supabase.from('keywords').insert(
      keywords.map((k: string) => ({ subscriber_id: subscriberId, keyword_text: k.trim() }))
    )
  }

  // 소스 교체
  await supabase.from('sources').delete().eq('subscriber_id', subscriberId)
  const activeSources: string[] = sources ?? ALL_SOURCES
  await supabase.from('sources').insert(
    ALL_SOURCES.map((s) => ({
      subscriber_id: subscriberId,
      source_name: s,
      is_active: activeSources.includes(s),
    }))
  )

  return NextResponse.json({ success: true })
}

// 이메일로 기존 설정 불러오기
export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get('email')
  if (!email) return NextResponse.json({ error: 'email 파라미터가 필요합니다.' }, { status: 400 })

  const { data: subscriber } = await supabase
    .from('subscribers')
    .select('id, newsletter_time, is_active')
    .eq('email', email)
    .single()

  if (!subscriber) return NextResponse.json({ exists: false })

  const [{ data: keywords }, { data: sources }] = await Promise.all([
    supabase.from('keywords').select('keyword_text').eq('subscriber_id', subscriber.id),
    supabase.from('sources').select('source_name, is_active').eq('subscriber_id', subscriber.id),
  ])

  return NextResponse.json({
    exists: true,
    newsletter_time: subscriber.newsletter_time,
    is_active: subscriber.is_active,
    keywords: keywords?.map((k) => k.keyword_text) ?? [],
    sources: sources ?? [],
  })
}
