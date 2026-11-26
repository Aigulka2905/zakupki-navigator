import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { useCurrentUser } from '@/hooks/useCurrentUser';

export interface PlatformMaterial {
  id: string; seriesId: string; title: string;
  kind: 'regulation' | 'instruction' | 'faq';
  platform: string; audience: string; revision: string; effectiveDate?: string;
  sourceUrl?: string; fileName: string; fileSize: number;
  processingStatus: 'processing' | 'ready' | 'failed';
  publicationState: 'draft' | 'published' | 'archived';
  error?: string; pagesCount: number; charsCount: number; createdAt: string;
  _count: { chunks: number };
}
export interface MaterialDetails extends PlatformMaterial {
  offset: number;
  matchedChunks: number;
  chunks: { id: string; ord: number; page?: number; section: string; text: string }[];
}

export interface MaterialPlatform { code: string; name: string; baseUrl: string | null; enabled: boolean; configured: boolean; materialsCount: number }
export interface EntryPlatformContext { status: 'identified' | 'unknown' | 'ambiguous' | 'unavailable'; platform: { code: string; name: string; baseUrl: string } | null; audience: 'all' | 'customer' | 'participant' }
export function useEntryPlatform() {
  const {data: user} = useCurrentUser();
  return useQuery({ queryKey: ['entry-platform', user?.id], enabled: !!user?.id, queryFn: async () => (await apiClient.get<EntryPlatformContext>('/assistant/platform-context')).data });
}
export function useMaterialPlatforms() {
  return useQuery({ queryKey: ['platform-material-platforms'], queryFn: async () => (await apiClient.get<MaterialPlatform[]>('/admin/platform-materials/platforms')).data });
}
export function useAssignMaterialPlatform() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async ({id, platform}: {id: string; platform: string}) => apiClient.post(`/admin/platform-materials/${id}/assign-platform`, {platform}),
    onSuccess: () => { qc.invalidateQueries({queryKey:['platform-materials']}); qc.invalidateQueries({queryKey:['platform-material-platforms']}); qc.invalidateQueries({queryKey:['platform-material']}); } });
}
export function usePlatformMaterials(platform?: string) {
  return useQuery({ queryKey: ['platform-materials', platform], enabled: !!platform, queryFn: async () => (await apiClient.get<PlatformMaterial[]>('/admin/platform-materials', {params:{platform}})).data,
    refetchInterval: (q) => q.state.data?.some((m) => m.processingStatus === 'processing') ? 2500 : false });
}
export function useMaterialDetails(id: string | null, offset = 0, chunk?: string, q = '') {
  return useQuery({ queryKey: ['platform-material', id, offset, chunk, q], enabled: !!id,
    queryFn: async () => (await apiClient.get<MaterialDetails>(`/platform-materials/${id}`, { params: { offset, limit: 20, ...(chunk ? { chunk } : {}), ...(q ? { q } : {}) } })).data,
    refetchInterval: (q) => q.state.data?.processingStatus === 'processing' ? 2500 : false });
}
export function useUploadMaterial() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (body: FormData) => (await apiClient.post<PlatformMaterial>('/admin/platform-materials', body, { headers: { 'Content-Type': 'multipart/form-data' } })).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['platform-materials'] }); qc.invalidateQueries({queryKey:['platform-material-platforms']}); } });
}
export function useMaterialAction() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async ({ id, action }: { id: string; action: 'publish' | 'archive' | 'retry' }) => apiClient.post(`/admin/platform-materials/${id}/${action}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['platform-materials'] }); qc.invalidateQueries({ queryKey: ['platform-material'] }); } });
}
export async function downloadMaterial(id: string, fileName: string) {
  const { data } = await apiClient.get(`/platform-materials/${id}/file`, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const materialKinds = { regulation: 'Регламент ЭТП', instruction: 'Инструкция', faq: 'Ответы поддержки' };
export const materialError = (error: unknown) => (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Не удалось выполнить действие. Повторите позже.';
