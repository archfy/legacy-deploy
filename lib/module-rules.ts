export type EditableContentType = 'course' | 'masterclass'
export type EditableCategory = 'mentoria' | 'masterclass' | 'free_class'
export type EditableMinPlan = 'free' | 'tracao' | 'club'

type ModuleWriteInput = {
  contentType?: string | null
  category?: string | null
  minPlan?: string | null
}

export function normalizeModuleWriteInput(input: ModuleWriteInput) {
  const requestedContentType: EditableContentType =
    input.contentType === 'masterclass' ? 'masterclass' : 'course'

  const requestedCategory: EditableCategory =
    input.category === 'masterclass' || input.category === 'free_class'
      ? input.category
      : 'mentoria'

  if (requestedContentType === 'masterclass' || requestedCategory === 'masterclass') {
    return {
      contentType: 'masterclass' as const,
      category: 'masterclass' as const,
      minPlan: 'free' as const,
    }
  }

  if (requestedCategory === 'free_class') {
    return {
      contentType: 'course' as const,
      category: 'free_class' as const,
      minPlan: 'free' as const,
    }
  }

  const minPlan: EditableMinPlan =
    input.minPlan === 'tracao' || input.minPlan === 'club' ? input.minPlan : 'free'

  return {
    contentType: 'course' as const,
    category: 'mentoria' as const,
    minPlan,
  }
}

export function getAllowedCategories(contentType: EditableContentType): EditableCategory[] {
  if (contentType === 'masterclass') {
    return ['masterclass']
  }

  return ['mentoria', 'free_class']
}

export function isMinPlanSelectable(
  contentType: EditableContentType,
  category: EditableCategory,
) {
  return contentType === 'course' && category !== 'free_class'
}
