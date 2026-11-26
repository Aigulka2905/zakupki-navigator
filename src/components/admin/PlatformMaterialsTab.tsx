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
import { usePlatformMaterials, useMaterialPlatforms, useAssignMaterialPlatform, useUploadMaterial, useMaterialAction, materialKinds, materialError, type PlatformMaterial } from '@/hooks/usePlatformMaterials';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm';
export function PlatformMaterialsTab() {
  const { data: platforms = [], isPending: platformsPending, error: platformsError } = useMaterialPlatforms();
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const activePlatform = selectedPlatform || platforms[0]?.code || '';
  const currentPlatform = platforms.find((p) => p.code === activePlatform);
  const { data: rows = [], isPending: rowsPending, error, refetch } = usePlatformMaterials(activePlatform);
  const isPending = platformsPending || (!!activePlatform && rowsPending);
  const assign = useAssignMaterialPlatform();
  const [moving, setMoving] = useState<PlatformMaterial | null>(null);
  const [moveTarget, setMoveTarget] = useState('');
  const platformName = (code: string) => platforms.find((p) => p.code === code)?.name || code;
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
    body.set('platform', revisionOf?.platform || activePlatform);
    if (revisionOf) body.set('seriesId', revisionOf.seriesId);
    upload.mutate(body, { onSuccess: () => { setFormOpen(false); toast.success('Файл загружен. После обработки проверьте текст и включите материал.'); }, onError: (e) => toast.error(materialError(e)) });
  };
  return <div className="space-y-4">
    <Card><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-5 w-5 text-primary" />Материалы площадки</CardTitle><p className="mt-2 max-w-3xl text-sm text-muted-foreground">Регламенты, инструкции и ответы поддержки для чата. Загрузите файл, проверьте распознанный текст и включите его в ответы ИИ. ИИ определяет площадку по входу пользователя и выбирает материалы для его роли. У каждой подключённой площадки свой перечень.</p></div><Button disabled={!currentPlatform?.configured} onClick={() => newUpload()} className="gap-2"><Plus className="h-4 w-4" />Загрузить материал</Button></div></CardHeader></Card>
    <div className="rounded-lg border bg-card p-4"><Label htmlFor="materials-platform-filter">Материалы подключённой площадки</Label><select id="materials-platform-filter" className={`${selectClass} mt-2 max-w-xl`} value={activePlatform} onChange={(e) => { setSelectedPlatform(e.target.value); setReviewed(new Set()); }} disabled={platformsPending}><option value="" disabled>Выберите площадку</option>{platforms.map((p) => <option key={p.code} value={p.code}>{p.name} · {p.code} ({p.materialsCount})</option>)}</select>{currentPlatform?.baseUrl && <p className="mt-2 break-all text-xs text-muted-foreground">{currentPlatform.baseUrl} · {currentPlatform.enabled ? 'Вход включён' : 'Вход выключен; материалы можно подготовить'}</p>}{currentPlatform && !currentPlatform.configured && <p role="alert" className="mt-2 text-sm text-amber-700 dark:text-amber-300">Для этого кода нет подключения. Материалы сохранены, но ИИ их не использует. Перенесите нужные серии на подключённую площадку.</p>}{!platformsPending && !platforms.length && <p className="mt-2 text-sm text-muted-foreground">Сначала добавьте площадку в разделе «Вход с площадок».</p>}{platformsError && <p role="alert" className="mt-2 text-sm text-destructive">Не удалось загрузить список площадок.</p>}</div>
    {isPending && <p className="text-sm">Загружаем материалы…</p>}
    {error && <div role="alert" className="rounded-lg border p-4 text-sm">Не удалось загрузить материалы. <Button size="sm" variant="outline" onClick={() => refetch()}>Повторить</Button></div>}
    {rows.some((m) => m.publicationState === 'archived') && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={showArchive} onChange={(e) => setShowArchive(e.target.checked)} />Показать архив ({rows.filter((m) => m.publicationState === 'archived').length})</label>}
    {!isPending && !error && !rows.length && <Card><CardContent className="py-12 text-center"><FileUp className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Пока нет материалов</p><p className="mt-1 text-sm text-muted-foreground">Начните с действующего регламента площадки.</p></CardContent></Card>}
    {visibleRows.map((m) => <Card key={m.id}><CardContent className="space-y-3 p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-medium">{m.title}</h3><p className="mt-1 text-xs text-muted-foreground">{platformName(m.platform)} · {materialKinds[m.kind]} · Редакция {m.revision} · {m.audience === 'customer' ? 'Для заказчика' : m.audience === 'participant' ? 'Для участника' : 'Для всех ролей'}</p></div><div className="flex flex-wrap gap-2"><Badge variant={m.publicationState === 'published' ? 'default' : 'secondary'}>{m.publicationState === 'published' ? 'Используется в ответах' : m.publicationState === 'archived' ? 'Архив' : 'Черновик'}</Badge><Badge variant="outline">{m.processingStatus === 'ready' ? 'Текст готов' : m.processingStatus === 'failed' ? 'Ошибка обработки' : 'Обрабатывается'}</Badge></div></div>
      <p className="break-words text-xs text-muted-foreground">{m.fileName} · {(m.fileSize / 1024).toFixed(0)} КБ{m.processingStatus === 'ready' ? ` · ${m.pagesCount ? `${m.pagesCount} стр.` : "без пагинации"} · ${m._count.chunks} фрагментов` : ''}</p>
      {m.error && <p role="alert" className="text-sm text-destructive">{m.error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={m.processingStatus !== 'ready'} onClick={() => setPreview(m)}>Просмотреть текст</Button>
        {m.publicationState === 'draft' && m.processingStatus === 'ready' && <Button size="sm" disabled={!currentPlatform?.configured || !reviewed.has(m.id) || action.isPending} title={!reviewed.has(m.id) ? 'Сначала просмотрите и проверьте текст' : undefined} onClick={() => run(m.id, 'publish')}>Включить в ответы ИИ</Button>}
        {m.publicationState === 'published' && <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => run(m.id, 'archive')}>В архив</Button>}
        {m.processingStatus !== 'processing' && currentPlatform?.configured && <Button size="sm" variant="ghost" onClick={() => newUpload(m)}>Загрузить новую редакцию</Button>}
        <Button size="sm" variant="ghost" onClick={() => { setMoving(m); setMoveTarget(''); }}>Перенести на другую площадку</Button>
        {m.processingStatus === 'failed' && m.publicationState === 'draft' && <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => run(m.id, 'retry')}><RotateCcw className="mr-2 h-3 w-3" />Повторить обработку</Button>}
      </div>
      {m.publicationState === 'draft' && m.processingStatus === 'ready' && !reviewed.has(m.id) && <p className="text-xs text-muted-foreground">Чтобы включить материал, откройте текст и подтвердите проверку. При публикации новой редакции предыдущая перейдёт в архив.</p>}
    </CardContent></Card>)}
    <Dialog open={!!moving} onOpenChange={(v) => { if (!v && !assign.isPending) setMoving(null); }}><DialogContent><DialogHeader><DialogTitle>Перенести материал</DialogTitle><DialogDescription>Серия «{moving?.title}» сейчас относится к площадке «{moving ? platformName(moving.platform) : ''}». Все её редакции, включая архив, будут перенесены вместе. Ссылки на источники сохранятся; материал перестанет использоваться на прежней площадке.</DialogDescription></DialogHeader><Label htmlFor="material-move-target">Куда перенести</Label><select id="material-move-target" className={selectClass} value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)}><option value="">Выберите площадку</option>{platforms.filter((p) => p.configured && p.code !== moving?.platform).map((p) => <option key={p.code} value={p.code}>{p.name} · {p.code} · {p.baseUrl}</option>)}</select><Button disabled={!moving || !moveTarget || assign.isPending} onClick={() => moving && assign.mutate({id: moving.id, platform: moveTarget}, {onSuccess: () => { setSelectedPlatform(moveTarget); setMoving(null); setReviewed(new Set()); toast.success('Все редакции перенесены'); }, onError: (e) => toast.error(materialError(e))})}>Перенести все редакции</Button></DialogContent></Dialog>
    <Dialog open={formOpen} onOpenChange={(v) => { if (!upload.isPending) setFormOpen(v); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{revisionOf ? 'Новая редакция материала' : 'Загрузить материал площадки'}</DialogTitle><DialogDescription>Укажите сведения о документе и приложите файл для обработки.</DialogDescription></DialogHeader>
      <form key={revisionOf?.id || 'new'} onSubmit={submit} className="space-y-4">
        <div><Label htmlFor="material-title">Название</Label><Input id="material-title" name="title" defaultValue={revisionOf?.title} placeholder="Регламент ЭТП «Торги РФ»" required minLength={3} maxLength={250} /></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><div><Label htmlFor="material-kind">Тип материала</Label><select id="material-kind" name="kind" className={selectClass} defaultValue={revisionOf?.kind || 'regulation'}>{Object.entries(materialKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div><div><Label htmlFor="material-platform">Площадка</Label><Input id="material-platform" value={platformName(revisionOf?.platform || activePlatform)} readOnly /></div></div>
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
