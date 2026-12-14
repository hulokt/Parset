/**
 * Question preview search — official catalog is local; user questions use Supabase RPC.
 */
import { supabase } from './supabaseClient'
import {
  clearSearchPreviewCache,
  getSearchPreviewCached,
  putSearchPreviewCached,
} from './questionDataCache'
import { searchCatalogPreviews } from './localCatalog'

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

function mapLocalPreviewToRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    origin: 'catalog',
    section: r.section as string | undefined,
    domain: r.domain as string | undefined,
    questionType: r.questionType as string | undefined,
    difficulty: r.difficulty as string | undefined,
    hidden: false,
    questionBankItemId: (r.questionBankItemId ?? null) as string | null,
    isBluebook: Boolean(r.isBluebook),
    previewText: String(r.previewText ?? ''),
    isPreviewOnly: true as const,
  }
}

function filterParam(v: string | undefined | null): string | null {
  if (v == null) return null
  const t = String(v).trim()
  if (!t || t === 'All') return null
  return t
}

async function searchUserPreviewsViaRpc(args: RpcSearchArgs): Promise<Record<string, unknown>[]> {
  const search = (args.search || '').trim()
  const { data, error } = await supabase.rpc('search_question_previews', {
    p_search: search || null,
    p_source_filter: 'user',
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
  return (data || []).map((r: Record<string, unknown>) => mapRpcRowToPreview(r))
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

  const sourceFilter = rpcSourceFilterFromBankUi(args.sourceUi)
  let rows: Record<string, unknown>[] = []

  // Catalog previews are local; user/wrong-log rows still go through Supabase RPC.
  if (sourceFilter === 'catalog') {
    rows = searchCatalogPreviews(search, {
      section: args.section,
      domain: args.domain,
      questionType: args.questionType,
      difficulty: args.difficulty,
      limit: args.limit ?? 500,
      offset: args.offset ?? 0,
    }).map((r) => mapLocalPreviewToRow(r as Record<string, unknown>))
  } else if (sourceFilter === 'user') {
    rows = await searchUserPreviewsViaRpc(args)
  } else {
    const [localRows, userRows] = await Promise.all([
      Promise.resolve(
        searchCatalogPreviews(search, {
          section: args.section,
          domain: args.domain,
          questionType: args.questionType,
          difficulty: args.difficulty,
          limit: args.limit ?? 500,
          offset: args.offset ?? 0,
        }).map((r) => mapLocalPreviewToRow(r as Record<string, unknown>)),
      ),
      searchUserPreviewsViaRpc(args),
    ])
    rows = [...localRows, ...userRows]
  }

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
