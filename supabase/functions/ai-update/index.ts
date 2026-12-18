// Supabase Edge Function (Deno): turns the teacher's plain-English note into proposed ledger changes.
//
//   POST /functions/v1/ai-update   { "note": "Aria and Theo came yesterday. Daniel paid $50." }
//   → { summary, questions, actions: [{ action, description }], skipped }
//
// It saves nothing. The app shows the proposal and the teacher approves it; the browser then
// writes the changes with the teacher's own session, under the same database rules as any edit.
//
// Secrets (Supabase dashboard → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY  required
//   ANTHROPIC_MODEL    optional, default claude-sonnet-5-5
//   STUDIO_TIMEZONE    optional, default America/Los_Angeles (what "today" and "yesterday" mean)

import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { checkProposal, PROPOSAL_TOOL, proposalPrompt, type ProposalContext } from '../_shared/proposal.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function todayIn(tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return json({ error: 'The AI key is not set up yet. Add ANTHROPIC_API_KEY in the function secrets.' }, 500);

  let note = '';
  try { note = String((await req.json()).note ?? '').trim().slice(0, 2000); } catch { /* handled below */ }
  if (!note) return json({ error: 'Write what you would like to change.' }, 400);

  // Act as the caller: the database's own rules decide what this request can read.
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: role } = await db.rpc('my_role');
  if (role !== 'teacher') return json({ error: 'Only the teacher can make changes.' }, 403);

  const tz = Deno.env.get('STUDIO_TIMEZONE') ?? 'America/Los_Angeles';
  const today = todayIn(tz);
  const since = new Date(Date.parse(today) - 150 * 864e5).toISOString().slice(0, 10);

  const [settings, slots, students, attendance, payments, families, links] = await Promise.all([
    db.from('settings').select('price_per_class').single(),
    db.from('class_slots').select('id, weekday, start_time'),
    db.from('students').select('id, name, active, price_per_class, slot_id'),
    db.from('attendance').select('student_id, class_date, status').gte('class_date', since),
    db.from('payments').select('student_id, paid_on, amount').gte('paid_on', since),
    db.from('families').select('id, name'),
    db.from('family_students').select('family_id, student_id'),
  ]);
  const failed = [settings, slots, students, attendance, payments, families, links].find((r) => r.error);
  if (failed) return json({ error: 'Could not read your records. Try again.' }, 500);

  const studioPrice = Number(settings.data!.price_per_class);
  const ctx: ProposalContext = {
    today,
    studioPrice,
    students: students.data!.map((s) => ({ id: s.id, name: s.name, active: s.active, pricePerClass: s.price_per_class == null ? null : Number(s.price_per_class) })),
    attendance: attendance.data!.map((a) => ({ studentId: a.student_id, date: a.class_date, status: a.status })),
    payments: payments.data!.map((p) => ({ studentId: p.student_id, paidOn: p.paid_on, amount: Number(p.amount) })),
  };

  // What Claude sees: the children, their classes, their families, and recent history. No emails.
  const slotById = new Map(slots.data!.map((s) => [s.id, s]));
  const records = {
    today, todayWeekday: DAYS[new Date(today + 'T12:00:00Z').getUTCDay()], studioPricePerClass: studioPrice,
    students: students.data!.map((s) => {
      const slot = s.slot_id ? slotById.get(s.slot_id) : null;
      return {
        id: s.id, name: s.name, enrolled: s.active, pricePerClass: s.price_per_class == null ? studioPrice : Number(s.price_per_class),
        class: slot ? `${DAYS[slot.weekday]} ${String(slot.start_time).slice(0, 5)}` : null,
        recentClasses: ctx.attendance.filter((a) => a.studentId === s.id).map((a) => `${a.date}${a.status === 'trial' ? ' (trial)' : ''}`).sort().slice(-10),
        recentPayments: ctx.payments.filter((p) => p.studentId === s.id && p.paidOn).map((p) => `${p.paidOn} $${p.amount}`).sort().slice(-6),
      };
    }),
    families: families.data!.map((f) => ({ parent: f.name, childIds: links.data!.filter((l) => l.family_id === f.id).map((l) => l.student_id) })),
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5',
      max_tokens: 2000,
      tools: [PROPOSAL_TOOL],
      tool_choice: { type: 'tool', name: PROPOSAL_TOOL.name },   // always answer through the tool, never free text
      messages: [{ role: 'user', content: proposalPrompt(note, records) }],
    }),
  });
  if (res.status === 429) return json({ error: 'Too many requests just now. Wait a minute and try again.' }, 429);
  if (!res.ok) return json({ error: 'Claude could not be reached. Try again, or enter the change by hand.' }, 502);

  const body = await res.json();
  const call = (body.content ?? []).find((c: { type: string }) => c.type === 'tool_use');
  return json(checkProposal(call?.input, ctx));
});
