import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useMaterialDetails, downloadMaterial, materialKinds, materialError } from '@/hooks/usePlatformMaterials';

export function PlatformMaterialView({ id, focusChunk }: { id: string; focusChunk?: string }) {
  const [offset, setOffset] = useState(0);
  const [focus, setFocus] = useState(focusChunk);
  const [search, setSearch] = useState('');
  const [downloading, setDownloading] = useState(false);
  const { data, isPending, error } = useMaterialDetails(id, offset, focus, search);
  useEffect(() => {
    if (data && focus) document.getElementById(`chunk-${focus}`)?.scrollIntoView?.({ block: 'center' });
  }, [data, focus]);
  const page = (n: number) => { setFocus(undefined); setOffset(n); };
  if (isPending) return <p className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Загружаем материал…</p>;
  if (error || !data) return <p role="alert" className="text-sm text-destructive">Материал недоступен. Возможно, у вас нет доступа к черновику.</p>;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-semibold">{data.title}</h2><p className="text-sm text-muted-foreground">{materialKinds[data.kind]} · Редакция {data.revision}{data.effectiveDate ? ` · Действует с ${new Date(data.effectiveDate).toLocaleDateString('ru-RU')}` : ''}</p></div>
      <Button variant="outline" size="sm" disabled={downloading} onClick={async () => { setDownloading(true); try { await downloadMaterial(data.id, data.fileName); } catch (e) { toast.error(materialError(e)); } finally { setDownloading(false); } }}><Download className="mr-2 h-4 w-4" />Исходный файл</Button>
    </div>
    {data.publicationState !== 'published' && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><AlertCircle className="mr-2 inline h-4 w-4" />{data.publicationState === 'archived' ? 'Архивная редакция. Сохранена для проверки прежних ответов; в новых ответах не используется.' : 'Черновик. ИИ ещё не использует этот материал в ответах.'}</p>}
    <p className="text-xs text-muted-foreground">Страниц PDF: {data.pagesCount || "без пагинации"} · Символов: {data.charsCount.toLocaleString('ru-RU')} · Фрагментов: {data._count.chunks}</p>
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get('q') || '').trim(); setFocus(undefined); setOffset(0); setSearch(q); }}><Input name="q" aria-label="Поиск по тексту материала" placeholder="Найти слово или номер пункта" defaultValue={search} maxLength={200} /><Button type="submit" variant="outline">Найти</Button></form>
    {search && <p className="text-xs text-muted-foreground">Найдено фрагментов: {data.matchedChunks}. <button type="button" className="text-primary underline" onClick={() => { setSearch(''); setOffset(0); }}>Сбросить поиск</button></p>}
    {data.processingStatus === 'processing' && <p role="status">Файл обрабатывается. Страница обновится автоматически.</p>}
    {data.error && <p role="alert" className="text-sm text-destructive">{data.error}</p>}
    <div className="space-y-3">{data.chunks.map((c) => <article key={c.id} id={`chunk-${c.id}`} className={`scroll-mt-24 rounded-lg border p-4 ${c.id === focusChunk ? 'border-primary bg-primary/5' : ''}`}>
      <h3 className="mb-2 text-xs font-medium text-primary">{c.page ? `Страница ${c.page} · ` : ''}{c.section}</h3>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{c.text}</p>
    </article>)}</div>
    {data.matchedChunks > 20 && <div className="flex flex-wrap items-center justify-between gap-2"><Button size="sm" variant="outline" disabled={data.offset === 0} onClick={() => page(Math.max(0, data.offset - 20))}>Назад</Button><span className="text-xs text-muted-foreground">Фрагменты {data.offset + 1}–{data.offset + data.chunks.length} из {data.matchedChunks}</span><Button size="sm" variant="outline" disabled={data.offset + 20 >= data.matchedChunks} onClick={() => page(data.offset + 20)}>Далее</Button></div>}
    {data.sourceUrl && <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">Официальный источник</a>}
  </div>;
}
