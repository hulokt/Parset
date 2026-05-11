/**
 * Unified server-side preview search (RPC search_question_previews).
 */
import { supabase } from './supabaseClient'
import {
  clearSearchPreviewCache,
  getSearchPreviewCached,
  putSearchPreviewCached,
} from './questionDataCache'

export type RpcSearchArgs = {
  search: string | null | undefined
  sourceUi: string
  /** Section/domain/type/difficulty as shown in selects including 'All' */
  section: string
  domain: string
  questionType: string
  difficulty: string
  limit?: number
  offset?: number
}

export function rpcSourceFilterFromBankUi(uiSource: string): string {
  if (uiSource === 'Catalog') return 'catalog'
  if (uiSource === 'Wrong Log') return 'user'
  return 'all'
}

function mapRpcRowToPreview(r: Record<string, unknown>) {
  const origin = String(r.origin || (r.source_kind === 'catalog' ? 'catalog' : 'user'))
  const pt = (r.preview_text ?? r.previewText ?? '') as string
  return {
    id: String(r.id),
    user_id: r.user_id ? String(r.user_id) : undefined,
    origin,
    section: r.section as string | undefined,
    domain: r.domain as string | undefined,
    questionType: r.questiontype as string | undefined,
    difficulty: r.difficulty as string | undefined,
    hidden: Boolean(r.hidden),
    questionBankItemId: (r.question_bank_item_id ?? null) as string | null,
    isBluebook: Boolean(r.is_bluebook),
    createdAt: r.createdat as string | undefined,
    lastUpdated: r.lastupdated as string | undefined,
    previewText: typeof pt === 'string' ? pt : String(pt || ''),
    isPreviewOnly: true as const,
  }
}

function filterParam(v: string | undefined | null): string | null {
  if (v == null) return null
  const t = String(v).trim()
  if (!t || t === 'All') return null
  return t
}

export async function searchQuestionPreviews(args: RpcSearchArgs): Promise<Record<string, unknown>[]> {
  const search = (args.search || '').trim()
  const key = JSON.stringify({
    s: search,
    src: args.sourceUi,
    sec: args.section,
    dom: args.domain,
    qt: args.questionType,
    diff: args.difficulty,
    lim: args.limit ?? 500,
    off: args.offset ?? 0,
  })
  const cached = getSearchPreviewCached(key)
  if (cached) return cached as Record<string, unknown>[]

  const { data, error } = await supabase.rpc('search_question_previews', {
    p_search: search || null,
    p_source_filter: rpcSourceFilterFromBankUi(args.sourceUi),
    p_section: filterParam(args.section),
    p_domain: filterParam(args.domain),
    p_questiontype: filterParam(args.questionType),
    p_difficulty: filterParam(args.difficulty),
    p_limit: args.limit ?? 500,
    p_offset: args.offset ?? 0,
  })

  if (error) {
    throw new Error(error.message || 'search_question_previews failed')
  }

  const rows = (data || []).map((r: Record<string, unknown>) => mapRpcRowToPreview(r))
  putSearchPreviewCached(key, rows)
  return rows
}

/** Wrong-log page: user_questions only (still uses same RPC with source user). */
export async function searchUserQuestionPreviewsOnly(
  search: string,
  opts?: { section?: string; limit?: number; offset?: number },
): Promise<Record<string, unknown>[]> {
  return searchQuestionPreviews({
    search,
    sourceUi: 'Wrong Log',
    section: opts?.section && opts.section !== 'All Sections' ? opts.section : 'All',
    domain: 'All',
    questionType: 'All',
    difficulty: 'All',
    limit: opts?.limit ?? 500,
    offset: opts?.offset ?? 0,
  })
}

export { clearSearchPreviewCache }
