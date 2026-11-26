import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PlatformMaterialsTab } from './PlatformMaterialsTab';
import type { PlatformMaterial } from '@/hooks/usePlatformMaterials';
const mocks = vi.hoisted(() => ({ rows: [] as PlatformMaterial[], upload: vi.fn(), action: vi.fn(), assign: vi.fn() }));
vi.mock('@/hooks/usePlatformMaterials', async (actual) => ({ ...(await actual<typeof import('@/hooks/usePlatformMaterials')>()),
  useMaterialPlatforms: () => ({data:[{code:'rftorgi',name:'Дев',configured:true,enabled:true,baseUrl:'https://dev.rftorgi.ru',materialsCount:1},{code:'nsp',name:'NSP',configured:true,enabled:true,baseUrl:'https://lk.nsptorgi.ru',materialsCount:1}],isPending:false}),
  useAssignMaterialPlatform: () => ({mutate:mocks.assign,isPending:false}),
  usePlatformMaterials: (platform: string) => ({ data: mocks.rows.filter((m) => m.platform===platform), isPending: false, refetch: vi.fn() }),
  useUploadMaterial: () => ({ mutate: mocks.upload, isPending: false }),
  useMaterialAction: () => ({ mutate: mocks.action, isPending: false }),
}));
vi.mock('@/components/PlatformMaterialView', () => ({ PlatformMaterialView: () => <p>Распознанный текст регламента</p> }));
const material = { id: 'd1', seriesId: 's1', title: 'Регламент Торги РФ', kind: 'regulation', platform: 'rftorgi', audience: 'all', revision: '2026', fileName: 'Регламент.pdf', fileSize: 1000, processingStatus: 'ready', publicationState: 'draft', pagesCount: 65, charsCount: 200000, _count: { chunks: 500 } } as PlatformMaterial;
beforeEach(() => { mocks.rows = [{ ...material }]; mocks.upload.mockClear(); mocks.action.mockClear(); });
const mount = () => render(<MemoryRouter><PlatformMaterialsTab /></MemoryRouter>);
it('черновик включается только после просмотра и проверки текста', () => {
  mount(); expect(screen.getByRole('button', { name: 'Включить в ответы ИИ' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Просмотреть текст' }));
  expect(screen.getByText('Распознанный текст регламента')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Текст проверен' }));
  fireEvent.click(screen.getByRole('button', { name: 'Включить в ответы ИИ' }));
  expect(mocks.action).toHaveBeenCalledWith({ id: 'd1', action: 'publish' }, expect.any(Object));
});
it('обработка не завершена — просмотр и публикация недоступны', () => {
  mocks.rows = [{ ...material, processingStatus: 'processing' }]; mount();
  expect(screen.getByText('Обрабатывается')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Просмотреть текст' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Включить в ответы ИИ' })).not.toBeInTheDocument();
});
it('новая редакция отправляет файл и серию, а не перезаписывает действующую', () => {
  mocks.rows = [{ ...material, publicationState: 'published' }]; mount();
  fireEvent.click(screen.getByRole('button', { name: 'Загрузить новую редакцию' }));
  fireEvent.change(screen.getByLabelText('Редакция'), { target: { value: '2027' } });
  const form = screen.getByRole('button', { name: 'Загрузить и обработать' }).closest('form')!;
  fireEvent.submit(form);
  const body = mocks.upload.mock.calls[0][0] as FormData;
  expect(body.get('seriesId')).toBe('s1'); expect(body.get('revision')).toBe('2027'); expect(body.get('title')).toBe('Регламент Торги РФ');
});
it('ошибка обработки показана и доступен повтор', () => {
  mocks.rows = [{ ...material, processingStatus: 'failed', error: 'В файле нет текста' }]; mount();
  expect(screen.getByRole('alert')).toHaveTextContent('В файле нет текста');
  fireEvent.click(screen.getByRole('button', { name: 'Повторить обработку' }));
  expect(mocks.action).toHaveBeenCalledWith({ id: 'd1', action: 'retry' }, expect.any(Object));
});

it('выбор подключения показывает отдельный перечень', () => {
  mocks.rows=[{...material},{...material,id:'nsp-doc',seriesId:'nsp-series',platform:'nsp',title:'Регламент NSP'}];
  mount(); expect(screen.getByText('Регламент Торги РФ')).toBeInTheDocument();
  expect(screen.queryByText('Регламент NSP')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Материалы подключённой площадки'),{target:{value:'nsp'}});
  expect(screen.getByText('Регламент NSP')).toBeInTheDocument();
  expect(screen.queryByText('Регламент Торги РФ')).not.toBeInTheDocument();
});
it('новая загрузка использует выбранный точный код площадки', () => {
  mount(); fireEvent.change(screen.getByLabelText('Материалы подключённой площадки'),{target:{value:'nsp'}});
  fireEvent.click(screen.getByRole('button',{name:'Загрузить материал'}));
  fireEvent.submit(screen.getByRole('button',{name:'Загрузить и обработать'}).closest('form')!);
  expect((mocks.upload.mock.calls[0][0] as FormData).get('platform')).toBe('nsp');
});
it('перенос требует явного выбора площадки', () => {
  mount(); fireEvent.click(screen.getByRole('button',{name:'Перенести на другую площадку'}));
  expect(screen.getByRole('button',{name:'Перенести все редакции'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Куда перенести'),{target:{value:'nsp'}});
  fireEvent.click(screen.getByRole('button',{name:'Перенести все редакции'}));
  expect(mocks.assign).toHaveBeenCalledWith({id:'d1',platform:'nsp'},expect.any(Object));
});
