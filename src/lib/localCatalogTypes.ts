/** Shared types for the local SAT catalog (generated + runtime). */

export type CatalogPreviewRow = {
  id: string
  origin: 'catalog'
  section?: string
  domain?: string
  questionType?: string
  difficulty?: string
  questionBankItemId?: string | null
  isBluebook?: boolean
  previewText?: string
  isPreviewOnly?: true
  explanationVideoUrl?: string | null
}

export type LocalCatalogQuestion = {
  id: string
  origin: 'catalog'
  section: string
  domain: string
  questionType: string
  difficulty: string
  passageText?: string
  questionText: string
  answerChoices?: Record<string, string>
  answerChoiceIds?: Record<string, string>
  correctOptionId?: string
  correctAnswer: string
  explanation: string
  questionBankItemId?: string | null
  explanationVideoUrl?: string | null
  isBluebook?: boolean
  hidden?: boolean
  itemType?: string
  previewText?: string
  isPreviewOnly?: false
  passageImage?: string | null
  passageImagePath?: string | null
  explanationImage?: string | null
  explanationImagePath?: string | null
}

export type CatalogSearchFilters = {
  section?: string
  domain?: string
  questionType?: string
  difficulty?: string
  limit?: number
  offset?: number
}
