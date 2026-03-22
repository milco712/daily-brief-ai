import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

// GET: 이메일 링크 클릭 시 (브라우저에서 직접 접근)
export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get('email')
  if (!email) {
    return new NextResponse('이메일 파라미터가 없습니다.', { status: 400 })
  }

  await supabase.from('subscribers').update({ is_active: false }).eq('email', email)

  return new NextResponse(
    `<!DOCTYPE html>
    <html><head><meta charset="UTF-8"><title>수신 거부 완료</title></head>
    <body style="font-family:sans-serif;text-align:center;padding:60px 20px;">
      <h2>수신 거부가 완료됐습니다.</h2>
      <p style="color:#555;">${email} 주소로 더 이상 뉴스레터가 발송되지 않습니다.</p>
      <p><a href="/" style="color:#6366f1;">다시 구독하기</a></p>
    </body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html' } }
  )
}

// PATCH: 대시보드에서 발송 상태 토글
export async function PATCH(req: NextRequest) {
  const { email, is_active } = await req.json()
  if (!email) return NextResponse.json({ error: 'email이 필요합니다.' }, { status: 400 })

  const { error } = await supabase
    .from('subscribers')
    .update({ is_active })
    .eq('email', email)

  if (error) return NextResponse.json({ error: '업데이트 실패' }, { status: 500 })
  return NextResponse.json({ success: true })
}
