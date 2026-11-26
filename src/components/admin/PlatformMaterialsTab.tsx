import { useState } from 'react';
import { BookOpen, FileUp, Loader2, Plus, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { PlatformMaterialView } from '@/components/PlatformMaterialView';
import { usePlatformMaterials, useUploadMaterial, useMaterialAction, materialKinds, materialPlatforms, materialError, type PlatformMaterial } from '@/hooks/usePlatformMaterials';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm';
export function PlatformMaterialsTab() {
  const { data: rows = [], isPending, error, refetch } = usePlatformMaterials();
  const upload = useUploadMaterial();
  const action = useMaterialAction();
  const [formOpen, setFormOpen] = useState(false);
  const [revisionOf, setRevisionOf] = useState<PlatformMaterial | null>(null);
  const [preview, setPreview] = useState<PlatformMaterial | null>(null);
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [showArchive, setShowArchive] = useState(false);
  const visibleRows = rows.filter((m) => showArchive || m.publicationState !== 'archived');
  const newUpload = (row: PlatformMaterial | null = null) => { setRevisionOf(row); setFormOpen(true); };
  const run = (id: string, operation: 'publish' | 'archive' | 'retry') => action.mutate({ id, action: operation }, { onSuccess: () => toast.success(operation === 'publish' ? 'Материал включён в ответы ИИ' : operation === 'archive' ? 'Материал перенесён в архив' : 'Обработка запущена'), onError: (e) => toast.error(materialError(e)) });
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    if (revisionOf) body.set('seriesId', revisionOf.seriesId);
    upload.mutate(body, { onSuccess: () => { setFormOpen(false); toast.success('Файл загружен. После обработки проверьте текст и включите материал.'); }, onError: (e) => toast.error(materialError(e)) });
  };
  return <div className="space-y-4">
    <Card><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-5 w-5 text-primary" />Материалы площадки</CardTitle><p className="mt-2 max-w-3xl text-sm text-muted-foreground">Регламенты, инструкции и ответы поддержки для чата. Загрузите файл, проверьте распознанный текст и включите его в ответы ИИ. ИИ использует материалы для вопросов о выбранной площадке.</p></div><Button onClick={() => newUpload()} className="gap-2"><Plus className="h-4 w-4" />Загрузить материал</Button></div></CardHeader></Card>
    {isPending && <p className="text-sm">Загружаем материалы…</p>}
    {error && <div role="alert" className="rounded-lg border p-4 text-sm">Не удалось загрузить материалы. <Button size="sm" variant="outline" onClick={() => refetch()}>Повторить</Button></div>}
    {rows.some((m) => m.publicationState === 'archived') && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={showArchive} onChange={(e) => setShowArchive(e.target.checked)} />Показать архив ({rows.filter((m) => m.publicationState === 'archived').length})</label>}
    {!isPending && !error && !rows.length && <Card><CardContent className="py-12 text-center"><FileUp className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Пока нет материалов</p><p className="mt-1 text-sm text-muted-foreground">Начните с действующего регламента площадки.</p></CardContent></Card>}
    {visibleRows.map((m) => <Card key={m.id}><CardContent className="space-y-3 p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-medium">{m.title}</h3><p className="mt-1 text-xs text-muted-foreground">{materialPlatforms[m.platform]} · {materialKinds[m.kind]} · Редакция {m.revision} · {m.audience === 'customer' ? 'Для заказчика' : m.audience === 'participant' ? 'Для участника' : 'Для всех ролей'}</p></div><div className="flex flex-wrap gap-2"><Badge variant={m.publicationState === 'published' ? 'default' : 'secondary'}>{m.publicationState === 'published' ? 'Используется в ответах' : m.publicationState === 'archived' ? 'Архив' : 'Черновик'}</Badge><Badge variant="outline">{m.processingStatus === 'ready' ? 'Текст готов' : m.processingStatus === 'failed' ? 'Ошибка обработки' : 'Обрабатывается'}</Badge></div></div>
      <p className="break-words text-xs text-muted-foreground">{m.fileName} · {(m.fileSize / 1024).toFixed(0)} КБ{m.processingStatus === 'ready' ? ` · ${m.pagesCount ? `${m.pagesCount} стр.` : "без пагинации"} · ${m._count.chunks} фрагментов` : ''}</p>
      {m.error && <p role="alert" className="text-sm text-destructive">{m.error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={m.processingStatus !== 'ready'} onClick={() => setPreview(m)}>Просмотреть текст</Button>
        {m.publicationState === 'draft' && m.processingStatus === 'ready' && <Button size="sm" disabled={!reviewed.has(m.id) || action.isPending} title={!reviewed.has(m.id) ? 'Сначала просмотрите и проверьте текст' : undefined} onClick={() => run(m.id, 'publish')}>Включить в ответы ИИ</Button>}
        {m.publicationState === 'published' && <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => run(m.id, 'archive')}>В архив</Button>}
        {m.processingStatus !== 'processing' && <Button size="sm" variant="ghost" onClick={() => newUpload(m)}>Загрузить новую редакцию</Button>}
        {m.processingStatus === 'failed' && m.publicationState === 'draft' && <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => run(m.id, 'retry')}><RotateCcw className="mr-2 h-3 w-3" />Повторить обработку</Button>}
      </div>
      {m.publicationState === 'draft' && m.processingStatus === 'ready' && !reviewed.has(m.id) && <p className="text-xs text-muted-foreground">Чтобы включить материал, откройте текст и подтвердите проверку. При публикации новой редакции предыдущая перейдёт в архив.</p>}
    </CardContent></Card>)}
    <Dialog open={formOpen} onOpenChange={(v) => { if (!upload.isPending) setFormOpen(v); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{revisionOf ? 'Новая редакция материала' : 'Загрузить материал площадки'}</DialogTitle><DialogDescription>Укажите сведения о документе и приложите файл для обработки.</DialogDescription></DialogHeader>
      <form key={revisionOf?.id || 'new'} onSubmit={submit} className="space-y-4">
        <div><Label htmlFor="material-title">Название</Label><Input id="material-title" name="title" defaultValue={revisionOf?.title} placeholder="Регламент ЭТП «Торги РФ»" required minLength={3} maxLength={250} /></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><div><Label htmlFor="material-kind">Тип материала</Label><select id="material-kind" name="kind" className={selectClass} defaultValue={revisionOf?.kind || 'regulation'}>{Object.entries(materialKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div><div><Label htmlFor="material-platform">Площадка</Label><select id="material-platform" name="platform" className={selectClass} defaultValue={revisionOf?.platform || 'rftorgi'}>{Object.entries(materialPlatforms).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div>
        <div><Label htmlFor="material-audience">Для кого</Label><select id="material-audience" name="audience" className={selectClass} defaultValue={revisionOf?.audience || 'all'}><option value="all">Все роли</option><option value="customer">Заказчик</option><option value="participant">Участник</option></select></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><div><Label htmlFor="material-revision">Редакция</Label><Input id="material-revision" name="revision" placeholder="Например, от 06.11.2026" required maxLength={100} /></div><div><Label htmlFor="material-date">Действует с (если указано)</Label><Input id="material-date" name="effectiveDate" type="date" /></div></div>
        <div><Label htmlFor="material-source">Ссылка на официальный источник (необязательно)</Label><Input id="material-source" name="sourceUrl" type="url" placeholder="https://rftorgi.ru/…" defaultValue={revisionOf?.sourceUrl || ''} /></div>
        <div><Label htmlFor="material-file">Файл материала</Label><Input id="material-file" name="file" type="file" accept=".pdf,.doc,.docx,.rtf,.txt" required /><p className="mt-1 text-xs text-muted-foreground">PDF с текстом, DOC/DOCX, RTF или TXT. Только материалы оператора для общей справки.</p></div>
        <p className="text-xs text-muted-foreground">Файл сначала станет черновиком. Новая редакция начнёт использоваться после вашей проверки и включения.</p>
        <Button type="submit" className="w-full gap-2" disabled={upload.isPending}>{upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}{upload.isPending ? 'Загружаем…' : 'Загрузить и обработать'}</Button>
      </form>
    </DialogContent></Dialog>
    <Dialog open={!!preview} onOpenChange={(v) => { if (!v) setPreview(null); }}><DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>Проверка распознанного текста</DialogTitle><DialogDescription>Проверьте содержание и сведения о редакции перед включением материала в ответы.</DialogDescription></DialogHeader>{preview && <PlatformMaterialView key={preview.id} id={preview.id} />}{preview?.publicationState === 'draft' && <Button onClick={() => { setReviewed((old) => new Set([...old, preview.id])); setPreview(null); }}>Текст проверен</Button>}</DialogContent></Dialog>
  </div>;
}
