import { describe, it, expect, vi, afterEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { AxiosError } from "axios";
import { MemoryRouter, Link } from "react-router-dom";

vi.mock("@/components/AppLayout", () => ({ AppLayout: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
const get = vi.fn();
vi.mock("@/lib/api-client", () => ({ default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), delete: vi.fn() } }));

// Хук подменяется только в тесте запуска; в остальных работает настоящий.
let hookOverride: unknown = null;
vi.mock("@/hooks/usePackageUpload", async () => {
  const actual = await vi.importActual<typeof import("@/hooks/usePackageUpload")>("@/hooks/usePackageUpload");
  return { ...actual, usePackageUpload: (...a: Parameters<typeof actual.usePackageUpload>) => (hookOverride ?? actual.usePackageUpload(...a)) as ReturnType<typeof actual.usePackageUpload> };
});

import DocReviewPage from "./DocReviewPage";

afterEach(() => { vi.useRealTimers(); get.mockReset(); hookOverride = null; });

describe("DocReviewPage", () => {
  it("посторонний файл исключён; нет зелёного результата и отметки о проверке по законам", async () => {
    get.mockResolvedValueOnce({ data: { id: "unrelated", status: "completed", analysisResult: {
      reviewStatus: "not_applicable", overallRisk: "не определён", summary: "Загружен посторонний документ.", mode: "223", risks: [], policy: null,
      files: [{ name: "Дневник.txt", kind: "text", checked: "excluded", chars: 1000, note: "Посторонний документ." }],
    } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=unrelated"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText("исключён")).toBeInTheDocument();
    expect(screen.getAllByText("Загружен посторонний документ.").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Явных рисков не выявлено/)).not.toBeInTheDocument();
    expect(screen.queryByText(/· проверено по:/)).not.toBeInTheDocument();
  });

  it("непроверенные пункты Положения видны отдельно от подтверждённых противоречий", async () => {
    get.mockResolvedValueOnce({ data: { id: "partial", status: "completed", analysisResult: {
      reviewStatus: "partial", overallRisk: "не определён", summary: "Проверка выполнена не полностью.", risks: [],
      policy: { fileName: "Положение.txt", rules: 2, checks: [
        { id: "P1", clause: "2.2", rule: "Допустимый способ", quote: "Выше порога — аукцион.", status: "no_contradiction", reason: "Выбран аукцион." },
        { id: "P2", clause: "4.2", rule: "Сложное условие", quote: "Полный текст условия.", status: "needs_review", reason: "Нужна ручная сверка." },
      ] },
    } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=partial"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText(/Сверка с Положением: правил 2, требуют ручной проверки 1/)).toBeInTheDocument();
    expect(screen.getByText(/ручная сверка — Нужна ручная сверка/)).toBeInTheDocument();
    expect(screen.queryByText(/Явных рисков не выявлено/)).not.toBeInTheDocument();
  });
  it("незавершённая проверка из «Истории»: прогресс, затем результат с файлами", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    get
      .mockResolvedValueOnce({ data: { id: "a1", status: "processing", progress: { stage: "ai", current: 3, total: 12, label: "Анализ ИИ: готово 3 из 12 частей" } } })
      .mockResolvedValueOnce({ data: { id: "a1", status: "completed", analysisResult: {
        overallRisk: "средний", summary: "Итог", mode: "44",
        risks: [{ title: "Марки без эквивалента", severity: "средний", place: "Frontbase", why: "w", fix: "f", file: "АР3.pdf" }],
        files: [{ name: "АР3.pdf", kind: "drawing", chars: 100, checked: "brand-scan", note: "чертёж — найдены марки" }],
      } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=a1"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText("Анализ ИИ: готово 3 из 12 частей")).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(await screen.findByText(/Что проверено: файлов 1/)).toBeInTheDocument();
    expect(screen.getByText("Марки без эквивалента")).toBeInTheDocument();
    expect(screen.getAllByText("АР3.pdf").length).toBeGreaterThanOrEqual(2); // бейдж риска + строка отчёта
    expect(get).toHaveBeenCalledWith("/analysis/a1");
  });

  it("неуспешная проверка — понятное сообщение", async () => {
    get.mockResolvedValueOnce({ data: { id: "a2", status: "failed", analysisResult: { error: "Не удалось извлечь текст ни из одного файла" } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=a2"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText(/Не удалось извлечь текст ни из одного файла/)).toBeInTheDocument();
  });

  it("неподтверждённые цитаты не показываются как отсутствие рисков", async () => {
    get.mockResolvedValueOnce({ data: { id: "uncertain", status: "completed", analysisResult: {
      overallRisk: "не определён", summary: "Требуется ручная проверка.", risks: [],
      coverage: { notes: ["Не проверены выводы по 1 замечаниям ИИ: цитаты не найдены в исходном фрагменте."] },
    } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=uncertain"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText(/Общий риск: не определён/)).toBeInTheDocument();
    expect(screen.getByText(/Не удалось подтвердить замечания/)).toBeInTheDocument();
    expect(screen.queryByText(/Явных рисков не выявлено/)).not.toBeInTheDocument();
  });

  it("ошибка start(): текст виден, остаёмся на шаге загрузки, reset не вызван", async () => {
    const msg = "Не удалось убрать из пакета удалённые файлы — повторите запуск.";
    const reset = vi.fn();
    hookOverride = {
      items: [{ key: "f1", file: new File(["x"], "ТЗ.pdf"), role: "doc", status: "done", progress: 100, fileId: "x", retryable: true }],
      add: vi.fn(), remove: vi.fn(), retry: vi.fn(), removeParticipant: vi.fn(),
      start: vi.fn().mockRejectedValue(new Error(msg)), reset, ready: true, busy: false,
    };
    render(<MemoryRouter initialEntries={["/doc-review"]}><DocReviewPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Проверить документацию/ }));
    expect(await screen.findByText(msg)).toBeInTheDocument();
    expect(screen.getByText("ТЗ.pdf")).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalledWith(expect.stringContaining("/analysis"));
  });

  it("временный сбой опроса при processing не останавливает опрос", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    get
      .mockResolvedValueOnce({ data: { id: "a3", status: "processing", progress: { stage: "ai", current: 1, total: 4, label: "Идёт анализ" } } })
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce({ data: { id: "a3", status: "completed", analysisResult: { overallRisk: "низкий", summary: "Готово", risks: [] } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=a3"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText("Идёт анализ")).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(3000); });
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(await screen.findByText(/Общий риск: низкий/)).toBeInTheDocument();
    expect(screen.queryByText("Не удалось загрузить проверку")).not.toBeInTheDocument();
  });

  it("смена ?id= снимает прежнюю ошибку загрузки", async () => {
    get
      .mockRejectedValueOnce(new Error("404"))
      .mockResolvedValueOnce({ data: { id: "b", status: "processing", progress: { stage: "ai", current: 1, total: 2, label: "Вторая проверка" } } });
    render(
      <MemoryRouter initialEntries={["/doc-review?id=a"]}>
        <Link to="/doc-review?id=b">к другой</Link>
        <DocReviewPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Не удалось загрузить проверку")).toBeInTheDocument();
    fireEvent.click(screen.getByText("к другой"));
    expect(await screen.findByText("Вторая проверка")).toBeInTheDocument();
    expect(screen.queryByText("Не удалось загрузить проверку")).not.toBeInTheDocument();
  });

  it("сетевой сбой start(): русский текст вместо «Network Error»", async () => {
    hookOverride = {
      items: [{ key: "f1", file: new File(["x"], "ТЗ.pdf"), role: "doc", status: "done", progress: 100, fileId: "x", retryable: true }],
      add: vi.fn(), remove: vi.fn(), retry: vi.fn(), removeParticipant: vi.fn(),
      start: vi.fn().mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK")), reset: vi.fn(), ready: true, busy: false,
    };
    render(<MemoryRouter initialEntries={["/doc-review"]}><DocReviewPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Проверить документацию/ }));
    expect(await screen.findByText(/Нет связи с сервером/)).toBeInTheDocument();
    expect(screen.queryByText("Network Error")).not.toBeInTheDocument();
  });

  // Сверка с Положением о закупке (223-ФЗ): противоречие показывается с пунктом Положения и
  // цитатой; до запуска видно, с каким Положением пойдёт сверка (или что его нет).
  it("находка по Положению — пункт и цитата Положения, в шапке — с каким Положением сверено", async () => {
    get.mockResolvedValueOnce({ data: { id: "p1", status: "completed", analysisResult: {
      overallRisk: "высокий", summary: "Итог", mode: "223",
      policy: { fileName: "Положение_МУП.pdf", rules: 12, updatedAt: "2026-10-26T09:00:00.000Z" },
      risks: [{ title: "Обеспечение заявки больше предела Положения", severity: "высокий", topic: "положение", policyRule: "P3",
        place: "Обеспечение заявки — 5 %", why: "w", fix: "f",
        citations: [{ kind: "policy", law: "Положение о закупке", article: "п. 8.1", title: "Положение_МУП.pdf", quote: "Размер обеспечения заявки не может превышать двух процентов" }] }],
    } } });
    render(<MemoryRouter initialEntries={["/doc-review?id=p1"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText("Положение о закупке п. 8.1")).toBeInTheDocument();
    expect(screen.getByText(/«Размер обеспечения заявки не может превышать двух процентов»/)).toBeInTheDocument();
    expect(screen.getByText(/сверка по правилам Положения «Положение_МУП\.pdf»/)).toBeInTheDocument();
  });

  it("до запуска: Положение разобрано — с ним пойдёт сверка; не загружено — ссылка на профиль", async () => {
    get.mockImplementation(async (url: string) => (url === "/organization/procurement-policy"
      ? { data: { policy: { id: "pol", fileName: "Положение_МУП.pdf", status: "ready", error: null, rules: [{ id: "P1" }, { id: "P2" }], coverage: null, updatedAt: "2026-10-26T09:00:00.000Z" } } }
      : { data: null }));
    const { unmount } = render(<MemoryRouter initialEntries={["/doc-review"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByText(/будет сверена с Положением о закупке «Положение_МУП\.pdf»/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /По 44-ФЗ/ }));
    expect(screen.queryByText(/будет сверена с Положением/)).not.toBeInTheDocument();
    unmount();

    get.mockImplementation(async () => ({ data: { policy: null } }));
    render(<MemoryRouter initialEntries={["/doc-review"]}><DocReviewPage /></MemoryRouter>);
    expect(await screen.findByRole("link", { name: /Профиле организации/ })).toHaveAttribute("href", "/organization");
  });
});
