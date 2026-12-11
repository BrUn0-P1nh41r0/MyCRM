import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { runEnter } from "@/lib/automations-run";
import { STAGES, WON_STAGES, stageAfterQuote, type Stage } from "@/lib/pipeline";

// Single place that changes a deal's stage, so closed_at and lost_reason stay consistent.
export async function applyStage(supabase: SupabaseClient, id: string, stage: Stage, reason: string | null) {
  if (!STAGES.includes(stage)) return { error: "invalid" as const };
  if (stage === "lost" && !reason?.trim()) return { error: "lostReasonRequired" as const };
  const { data: cur } = await supabase.from("deals").select("stage,closed_at").eq("id", id).single();
  // Won date survives won -> in production -> delivered, so reports can date a win; anything else stamps or clears it.
  const wasWon = !!cur && WON_STAGES.includes(cur.stage as Stage);
  const closed_at = stage === "lost" ? new Date().toISOString() : WON_STAGES.includes(stage) ? (wasWon && cur.closed_at) || new Date().toISOString() : null;
  const { error } = await supabase.from("deals").update({ stage, lost_reason: stage === "lost" ? reason!.trim() : null, closed_at }).eq("id", id);
  if (error) return { error: "invalid" as const };
  if (cur?.stage !== stage) await runEnter(supabase, id).catch(() => {});
  revalidatePath("/pipeline");
  revalidatePath(`/deals/${id}`);
  return {};
}

// A quote changed status: move its deal along (sent -> Proposal sent, accepted -> Won, rejected -> Lost, back to draft -> Negotiation).
// shortcut: the lost reason is fixed Portuguese text; make it follow the user's language if reports ever show it to others.
export async function dealFollowsQuote(supabase: SupabaseClient, quoteId: string, status: string) {
  const { data: q } = await supabase.from("quotes").select("deal_id,deals(stage)").eq("id", quoteId).single();
  const stage = (q?.deals as unknown as { stage: Stage } | null)?.stage;
  const next = q?.deal_id && stage ? stageAfterQuote(status, stage) : null;
  if (next) await applyStage(supabase, q!.deal_id, next, next === "lost" ? "Orçamento rejeitado" : null);
}
