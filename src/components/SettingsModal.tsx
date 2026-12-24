import { RefreshCw, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { BUILD_INFO, formatAppLabel } from "../lib/buildInfo";
import {
  exportProfilesToJson,
  findDuplicateIndices,
  MAX_BACKUP_BYTES,
  MAX_PROFILES_PER_BACKUP,
  mergeImportedProfiles,
  parseProfileBackup,
  type DuplicateStrategy,
} from "../lib/profileBackup";
import { DEFAULT_PROXY_MODEL, DEFAULT_PROXY_URL, DEFAULT_SYSTEM_PROMPT, fetchAvailableModels } from "../lib/tauriApi";
import type { AiProvider, AppSettings, Profile } from "../types/chart";

interface SettingsModalProps {
  settings: AppSettings;
  profiles?: Profile[];
  onImportProfiles?: (next: Profile[]) => void;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

const PROVIDER_DEFAULTS: Record<
  AiProvider,
  { label: string; baseUrl: string; model: string }
> = {
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  gemini: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-3.6-flash",
  },
  anthropic: {
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-20250514",
  },
  openrouter: {
    label: "Mặc định miễn phí — Gemini, tự dự phòng (không cần key)",
    baseUrl: DEFAULT_PROXY_URL,
    model: DEFAULT_PROXY_MODEL,
  },
  a6api: {
    label: "A6API (a6api.cc)",
    baseUrl: "https://a6api.cc/v1",
    model: "gpt-4o",
  },
  custom: {
    label: "Custom (OpenAI-compatible)",
    baseUrl: "http://localhost:11434/v1",
    model: "qwen2.5:14b",
  },
};

export function SettingsModal({
  settings,
  profiles = [],
  onImportProfiles,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [provider, setProvider] = useState<AiProvider>(settings.provider);
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [systemPrompt, setSystemPrompt] = useState(
    settings.systemPrompt || DEFAULT_SYSTEM_PROMPT
  );
  const [knowledgeMode, setKnowledgeMode] = useState<"legacy" | "structured">(
    settings.knowledgeMode ?? "legacy"
  );
  const [audience, setAudience] = useState<"expert" | "layperson">(
    settings.audience ?? "expert"
  );
  const [savedKnowledge, setSavedKnowledge] = useState(
    settings.customKnowledge ?? ""
  );
  const [pendingNote, setPendingNote] = useState("");
  const [knowledgeStatus, setKnowledgeStatus] = useState<string | null>(null);
  const [knowledgeUrl, setKnowledgeUrl] = useState("");
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<Profile[] | null>(null);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportProfiles = () => {
    const json = exportProfilesToJson(profiles);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taibu-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus(`Đã xuất ${profiles.length} hồ sơ.`);
  };

  const applyImport = (imported: Profile[], strategy: DuplicateStrategy) => {
    if (!onImportProfiles) return;
    const { merged, added, updated, skipped } = mergeImportedProfiles(
      profiles,
      imported,
      strategy
    );
    if (merged.length > MAX_PROFILES_PER_BACKUP) {
      setPendingImport(null);
      setDuplicateCount(0);
      setBackupStatus(
        `Lỗi: Tổng số hồ sơ sau khi nhập (${merged.length}) vượt quá giới hạn ${MAX_PROFILES_PER_BACKUP}.`
      );
      return;
    }
    onImportProfiles(merged);
    setPendingImport(null);
    setDuplicateCount(0);
    setBackupStatus(
      `Đã nhập xong: thêm ${added}, cập nhật ${updated}, bỏ qua ${skipped}.`
    );
  };
  const [loadingKnowledgeUrl, setLoadingKnowledgeUrl] = useState(false);
  const [knowledgeUrlError, setKnowledgeUrlError] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const handleProviderChange = (nextProvider: AiProvider) => {
    setProvider(nextProvider);
    const preset = PROVIDER_DEFAULTS[nextProvider];
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setAvailableModels([]);
    setModelError(null);
  };

  const handleFetchModels = async () => {
    setModelError(null);
    setLoadingModels(true);
    try {
      const list = await fetchAvailableModels({ provider, baseUrl, apiKey });
      setAvailableModels(list);
      if (list.length > 0 && !list.includes(model)) {
        setModel(list[0]);
      }
    } catch (err) {
      setModelError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingModels(false);
    }
  };

  const appendKnowledge = (addition: string, sourceLabel: string) => {
    const clean = addition.trim();
    if (!clean) return;
    setSavedKnowledge((prev) => (prev.trim() ? `${prev.trim()}\n\n${clean}` : clean));
    setKnowledgeStatus(`Đã nạp ${sourceLabel} vào hệ thống Tử Vi & Bát Tự.`);
  };

  const handleFetchKnowledgeUrl = async () => {
    const raw = knowledgeUrl.trim();
    if (!raw) return;
    setKnowledgeUrlError(null);
    setKnowledgeStatus(null);
    setLoadingKnowledgeUrl(true);
    try {
      const normalized = raw.replace(
        /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/,
        "https://raw.githubusercontent.com/$1/$2/$3"
      );
      const resp = await fetch(normalized);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const txt = (await resp.text()).trim();
      if (!txt) {
        throw new Error("Nội dung file trống.");
      }
      appendKnowledge(txt, "từ URL");
      setKnowledgeUrl("");
    } catch (err) {
      setKnowledgeUrlError(
        `Không tải được URL (${err instanceof Error ? err.message : String(err)}). Nếu trang web chặn CORS, hãy dùng link GitHub/Raw hoặc tải file về rồi bấm Nạp file .md/.txt.`
      );
    } finally {
      setLoadingKnowledgeUrl(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const noteToAdd = pendingNote.trim();
    const combinedKnowledge = noteToAdd
      ? savedKnowledge.trim()
        ? `${savedKnowledge.trim()}\n\n${noteToAdd}`
        : noteToAdd
      : savedKnowledge.trim();
    setSavedKnowledge(combinedKnowledge);
    setPendingNote("");
    onSave({
      provider,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      apiKey: apiKey.trim(),
      systemPrompt: systemPrompt.trim() || DEFAULT_SYSTEM_PROMPT,
      customKnowledge: combinedKnowledge,
      knowledgeMode,
      audience,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900">
            Cài đặt AI Luận Giải
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Nhà cung cấp (Provider)
            </label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as AiProvider)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {(Object.keys(PROVIDER_DEFAULTS) as AiProvider[]).map((k) => (
                <option key={k} value={k}>
                  {PROVIDER_DEFAULTS[k].label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Base URL
              </label>
              <input
                type="text"
                required
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-stone-700">
                  Model
                </label>
                <button
                  type="button"
                  disabled={loadingModels}
                  onClick={() => void handleFetchModels()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingModels ? "animate-spin" : ""}`} />
                  Tải danh sách
                </button>
              </div>
              {availableModels.length > 0 ? (
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
                >
                  {availableModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
                />
              )}
            </div>
          </div>

          {modelError && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {modelError}
            </div>
          )}

          {provider === "gemini" &&
            model.trim() !== "" &&
            !model.trim().replace(/^models\//, "").startsWith("gemini-") &&
            !model.trim().replace(/^models\//, "").startsWith("gemma-") && (
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Tên model Gemini API phải là mã model (ví dụ <code>gemini-2.5-flash</code>), không phải tên hiển thị. Hãy bấm <strong>Tải danh sách</strong> để chọn đúng model từ API Key của bạn.
              </div>
            )}

          <div>
            <label htmlFor="settings-api-key" className="mb-1 block text-xs font-medium text-stone-700">
              API Key (lưu cục bộ trên máy)
            </label>
            <input
              id="settings-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-... hoặc AIza..."
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-stone-700">
                System Prompt
              </label>
              <button
                type="button"
                onClick={() => setSystemPrompt(DEFAULT_SYSTEM_PROMPT)}
                className="text-[11px] text-emerald-700 hover:underline"
              >
                Khôi phục mặc định
              </button>
            </div>
            <textarea
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Tri thức
            </label>
            <select
              value={knowledgeMode}
              onChange={(e) =>
                setKnowledgeMode(e.target.value === "structured" ? "structured" : "legacy")
              }
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="legacy">Cổ điển (mặc định)</option>
              <option value="structured">Có cấu trúc (thử nghiệm)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Đối tượng đọc
            </label>
            <select
              value={audience}
              onChange={(e) =>
                setAudience(e.target.value === "layperson" ? "layperson" : "expert")
              }
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="expert">Chuyên môn (mặc định)</option>
              <option value="layperson">Người ngoài ngành</option>
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-stone-700">
                Kho tri thức bổ sung
                {savedKnowledge.trim().length > 0 && (
                  <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Đã lưu {savedKnowledge.length.toLocaleString()} ký tự
                  </span>
                )}
              </label>
              <div className="flex items-center gap-3">
                {savedKnowledge.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedKnowledge("");
                      setKnowledgeStatus("Đã xóa kho tri thức bổ sung.");
                    }}
                    className="text-[11px] text-rose-600 hover:underline"
                  >
                    Xóa kho
                  </button>
                )}
                <label className="cursor-pointer text-[11px] font-medium text-emerald-700 hover:underline">
                  Nạp file .md/.txt
                  <input
                    type="file"
                    accept=".md,.txt"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length === 0) return;
                      void Promise.all(files.map((f) => f.text())).then((texts) => {
                        const joined = texts.map((t) => t.trim()).filter(Boolean).join("\n\n");
                        if (!joined) return;
                        appendKnowledge(joined, `${files.length} file`);
                      });
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
            <textarea
              rows={2}
              value={pendingNote}
              onChange={(e) => setPendingNote(e.target.value)}
              aria-label="Ghi chú tri thức bổ sung"
              placeholder="Dán ghi chú mới tại đây (sau khi lưu ô này sẽ trống lại như cũ)..."
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            />
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="url"
                value={knowledgeUrl}
                onChange={(e) => setKnowledgeUrl(e.target.value)}
                aria-label="Đường dẫn file tri thức .md hoặc .txt"
                placeholder="Hoặc dán link file .md/.txt trên web (vd: GitHub link)..."
                className="flex-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="button"
                disabled={loadingKnowledgeUrl || !knowledgeUrl.trim()}
                onClick={() => void handleFetchKnowledgeUrl()}
                className="rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
              >
                {loadingKnowledgeUrl ? "Đang tải..." : "Nạp từ URL"}
              </button>
            </div>
            {knowledgeStatus && (
              <div className="mt-1 rounded bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-800">
                {knowledgeStatus} Bấm <strong>Lưu cài đặt</strong> để áp dụng.
              </div>
            )}
            {knowledgeUrlError && (
              <div className="mt-1 rounded bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                {knowledgeUrlError}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-stone-700">
                Sao lưu hồ sơ ({profiles.length} hồ sơ)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleExportProfiles}
                  className="rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                >
                  Xuất hồ sơ (.json)
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="rounded border border-emerald-600 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  Nhập hồ sơ (.json)
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (file.size > MAX_BACKUP_BYTES) {
                      setPendingImport(null);
                      setBackupStatus("Lỗi: File sao lưu vượt quá giới hạn 2 MB.");
                      return;
                    }
                    const text = await file.text();
                    const res = parseProfileBackup(text);
                    if (!res.ok) {
                      setPendingImport(null);
                      setBackupStatus(`Lỗi: ${res.error}`);
                      return;
                    }
                    const dupes = findDuplicateIndices(profiles, res.data.profiles);
                    if (dupes.size > 0) {
                      setPendingImport(res.data.profiles);
                      setDuplicateCount(dupes.size);
                      setBackupStatus(null);
                    } else {
                      applyImport(res.data.profiles, "skip");
                    }
                  }}
                />
              </div>
            </div>
            {pendingImport && (
              <div className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
                <p className="mb-1.5 font-medium">
                  Phát hiện {duplicateCount} hồ sơ trùng lặp. Bạn muốn xử lý thế nào?
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyImport(pendingImport, "skip")}
                    className="rounded border border-amber-400 bg-white px-2 py-0.5 font-medium hover:bg-amber-100"
                  >
                    Bỏ qua trùng
                  </button>
                  <button
                    type="button"
                    onClick={() => applyImport(pendingImport, "overwrite")}
                    className="rounded border border-amber-400 bg-white px-2 py-0.5 font-medium hover:bg-amber-100"
                  >
                    Ghi đè
                  </button>
                  <button
                    type="button"
                    onClick={() => applyImport(pendingImport, "keep-both")}
                    className="rounded border border-amber-400 bg-white px-2 py-0.5 font-medium hover:bg-amber-100"
                  >
                    Giữ cả hai
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingImport(null);
                      setDuplicateCount(0);
                    }}
                    className="rounded px-2 py-0.5 text-stone-600 hover:bg-amber-100"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}
            {backupStatus && (
              <p className="mt-1.5 text-[11px] text-stone-600">{backupStatus}</p>
            )}
          </div>

          <div className="sticky bottom-0 -mx-6 -mb-6 flex items-center justify-between gap-2 border-t border-stone-100 bg-white px-6 py-3">
            <span className="text-[11px] text-stone-500">
              Phiên bản: {formatAppLabel(BUILD_INFO)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Lưu cài đặt
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
