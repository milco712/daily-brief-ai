import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

function isAuthorized(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get('secret') ?? req.headers.get('x-admin-secret')
  return secret === process.env.BATCH_SECRET
}

// 전체 구독자 목록 조회
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: subscribers, error } = await supabase
    .from('subscribers')
    .select('id, email, newsletter_time, is_active, created_at')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // 각 구독자의 키워드, 소스, 마지막 발송 일시 조회
  const enriched = await Promise.all(
    (subscribers ?? []).map(async (s) => {
      const [{ data: keywords }, { data: sources }, { data: lastLog }] = await Promise.all([
        supabase.from('keywords').select('keyword_text').eq('subscriber_id', s.id),
        supabase.from('sources').select('source_name, is_active').eq('subscriber_id', s.id),
        supabase
          .from('sent_logs')
          .select('sent_at, status')
          .eq('subscriber_id', s.id)
          .order('sent_at', { ascending: false })
          .limit(1)
          .single(),
      ])
      return {
        ...s,
        keywords: keywords?.map((k) => k.keyword_text) ?? [],
        sources: sources ?? [],
        last_sent: lastLog?.sent_at ?? null,
        last_status: lastLog?.status ?? null,
      }
    })
  )

  return NextResponse.json({ subscribers: enriched })
}

// 구독자 삭제
export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await req.json()
  if (!id) return NextResponse.json({ error: 'id가 필요합니다.' }, { status: 400 })

  const { error } = await supabase.from('subscribers').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}

// 구독자 전체 정보 수정
export async function PUT(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id, email, newsletter_time, is_active, keywords, sources } = await req.json()
  if (!id) return NextResponse.json({ error: 'id가 필요합니다.' }, { status: 400 })

  const { error: subError } = await supabase
    .from('subscribers')
    .update({ email, newsletter_time, is_active })
    .eq('id', id)
  if (subError) return NextResponse.json({ error: subError.message }, { status: 500 })

  // 키워드 교체
  await supabase.from('keywords').delete().eq('subscriber_id', id)
  if (keywords?.length > 0) {
    await supabase.from('keywords').insert(
      keywords.map((k: string) => ({ subscriber_id: id, keyword_text: k }))
    )
  }

  // 소스 교체
  await supabase.from('sources').delete().eq('subscriber_id', id)
  const ALL_SOURCES = ['HackerNews', 'Reddit', 'DevTo', 'GitHubTrending']
  await supabase.from('sources').insert(
    ALL_SOURCES.map((s) => ({
      subscriber_id: id,
      source_name: s,
      is_active: (sources as string[]).includes(s),
    }))
  )

  return NextResponse.json({ success: true })
}

// 발송 상태 토글
export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id, is_active } = await req.json()
  if (!id) return NextResponse.json({ error: 'id가 필요합니다.' }, { status: 400 })

  const { error } = await supabase.from('subscribers').update({ is_active }).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}
