import { apiClient } from './client';

export interface SpecificCategoryItem {
  specificCategoryId?: number;
  name: string;
}

export interface CategoryItem {
  categoryId: number;
  categoryName: string;
  parentCategoryId: number | null;
  productCount: number;
  totalProductCount: number;
  specificCategories: SpecificCategoryItem[];
}

export interface CategoryPayload {
  categoryName: string;
  parentCategoryId?: number | null;
  specificCategories?: SpecificCategoryItem[];
}

const CATEGORIES_ENDPOINT = '/categories';

export const categoryApi = {
  getAll: () => apiClient.get<CategoryItem[]>(CATEGORIES_ENDPOINT),

  create: (payload: CategoryPayload) =>
    apiClient.post<CategoryItem>(CATEGORIES_ENDPOINT, payload),

  update: (categoryId: number, payload: CategoryPayload) =>
    apiClient.put<CategoryItem>(`${CATEGORIES_ENDPOINT}/${categoryId}`, payload),

  remove: (categoryId: number, reassignToCategoryId?: number | null) => {
    const query =
      reassignToCategoryId != null
        ? `?reassignToCategoryId=${reassignToCategoryId}`
        : '';
    return apiClient.delete<void>(
      `${CATEGORIES_ENDPOINT}/${categoryId}${query}`
    );
  },
};
