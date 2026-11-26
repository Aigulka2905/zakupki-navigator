import { useParams, useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { PlatformMaterialView } from '@/components/PlatformMaterialView';
export default function PlatformMaterialPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  return <AppLayout title="Материал площадки" subtitle="Первоисточник ответа ассистента"><div className="mx-auto max-w-4xl p-4 md:p-6">{id && <PlatformMaterialView key={id} id={id} focusChunk={params.get('chunk') || undefined} />}</div></AppLayout>;
}
