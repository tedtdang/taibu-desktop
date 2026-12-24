import { Compass, Download, FileDown, Settings, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BaziBoard } from "./components/BaziBoard";
import { ChatPanel, cleanAiMarkdown } from "./components/ChatPanel";
import { ProfileModal } from "./components/ProfileModal";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar } from "./components/Sidebar";
import { ZiweiBoard } from "./components/ZiweiBoard";
import { calculateBazi } from "./engine/bazi";
import { buildChartFacts } from "./engine/chartFacts";
import { buildChartContext } from "./engine/contextBuilder";
import { buildPalaceAnalysisPrompt } from "./engine/palacePrompt";
import { stripFactIds } from "./engine/displayText";
import { resolvePromptTargetYear } from "./engine/targetYearResolver";
import { CLASSIC_KNOWLEDGE_PROMPT } from "./engine/knowledgeBase";
import { calculateZiwei } from "./engine/ziwei";
import {
  DEFAULT_SETTINGS,
  isTauri,
  loadChatHistory,
  loadDynamicKnowledge,
  loadProfiles,
  loadSettings,
  saveChatHistory,
  saveProfiles,
  saveSettings,
} from "./lib/tauriApi";
import { BUILD_INFO, formatPrintFooter } from "./lib/buildInfo";
import { checkForDesktopUpdate, RELEASES_LATEST_URL } from "./lib/updateCheck";
import type { AppSettings, ChatMessage, Profile } from "./types/chart";

const SAMPLE_PROFILE: Profile = {
  id: "sample-1",
  name: "Hồ sơ mẫu (1995)",
  birth: {
    year: 1995,
    month: 8,
    day: 15,
    hour: 10,
    minute: 30,
    gender: "male",
    isLunar: false,
    isLeapMonth: false,
  },
  createdAt: "2026-11-26T00:00:00Z",
};

export default function App() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ziwei" | "bazi">("ziwei");
  const [targetYear, setTargetYear] = useState<number>(new Date().getFullYear());
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  useEffect(() => {
    void (async () => {
      const [loadedProfiles, loadedSettings] = await Promise.all([
        loadProfiles(),
        loadSettings(),
      ]);
      if (loadedProfiles.length === 0) {
        setProfiles([SAMPLE_PROFILE]);
        setSelectedId(SAMPLE_PROFILE.id);
        await saveProfiles([SAMPLE_PROFILE]);
      } else {
        setProfiles(loadedProfiles);
        setSelectedId(loadedProfiles[0].id);
      }
      setSettings(loadedSettings);
    })();
  }, []);

  const [dynamicKnowledge, setDynamicKnowledge] = useState("");
  const [printedAt, setPrintedAt] = useState(() => new Date());
  const [availableUpdate, setAvailableUpdate] = useState<string | null>(null);

  useEffect(() => {
    void loadDynamicKnowledge().then(setDynamicKnowledge);
    if (isTauri()) {
      void checkForDesktopUpdate(BUILD_INFO.app).then(setAvailableUpdate);
    }
    const onBeforePrint = () => flushSync(() => setPrintedAt(new Date()));
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (
        (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
        !target.disabled &&
        document.activeElement !== target
      ) {
        requestAnimationFrame(() => target.focus());
      }
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);

  const printFooter = useMemo(
    () =>
      formatPrintFooter(
        BUILD_INFO,
        { builtin: CLASSIC_KNOWLEDGE_PROMPT, dynamic: dynamicKnowledge, custom: settings.customKnowledge },
        printedAt
      ),
    [dynamicKnowledge, settings.customKnowledge, printedAt]
  );

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === selectedId) ?? null,
    [profiles, selectedId]
  );

  useEffect(() => {
    if (!activeProfile) {
      setChatMessages([]);
      return;
    }
    void loadChatHistory(activeProfile.id).then(setChatMessages);
  }, [activeProfile?.id]);

  const baziResult = useMemo(() => {
    if (!activeProfile) return { chart: null, error: null as string | null };
    try {
      return { chart: calculateBazi(activeProfile.birth, targetYear), error: null as string | null };
    } catch (err) {
      return {
        chart: null,
        error: err instanceof Error ? err.message : "Không thể lập lá số Bát Tự.",
      };
    }
  }, [activeProfile, targetYear]);

  const ziweiResult = useMemo(() => {
    if (!activeProfile) return { chart: null, error: null as string | null };
    try {
      return {
        chart: calculateZiwei(activeProfile.birth, targetYear),
        error: null as string | null,
      };
    } catch (err) {
      return {
        chart: null,
        error: err instanceof Error ? err.message : "Không thể lập lá số Tử Vi.",
      };
    }
  }, [activeProfile, targetYear]);

  const baziChart = baziResult.chart;
  const ziweiChart = ziweiResult.chart;
  const chartError = baziResult.error || ziweiResult.error;

  const chartContext = useMemo(() => {
    if (!activeProfile || !baziChart || !ziweiChart) return "";
    return buildChartContext(activeProfile, baziChart, ziweiChart);
  }, [activeProfile, baziChart, ziweiChart]);

  const buildPalacePrompt = useMemo(() => {
    if (!baziChart || !ziweiChart) return undefined;
    const facts = buildChartFacts(baziChart, ziweiChart);
    return (palaceName: string) => buildPalaceAnalysisPrompt(ziweiChart, facts, palaceName);
  }, [baziChart, ziweiChart]);

  const resolveChartForPrompt = (prompt: string) => {
    if (!activeProfile) {
      return { chartContext, baziChart, ziweiChart };
    }
    const nextYear = resolvePromptTargetYear(prompt);
    if (nextYear === undefined || nextYear === targetYear) {
      return { chartContext, baziChart, ziweiChart };
    }
    try {
      const nextBazi = calculateBazi(activeProfile.birth, nextYear);
      const nextZiwei = calculateZiwei(activeProfile.birth, nextYear);
      const nextContext = buildChartContext(activeProfile, nextBazi, nextZiwei);
      setTargetYear(nextYear);
      return { chartContext: nextContext, baziChart: nextBazi, ziweiChart: nextZiwei };
    } catch {
      return { chartContext, baziChart, ziweiChart };
    }
  };

  const handleSaveProfile = async (profile: Profile) => {
    const exists = profiles.some((p) => p.id === profile.id);
    const next = exists
      ? profiles.map((p) => (p.id === profile.id ? profile : p))
      : [profile, ...profiles];
    setProfiles(next);
    setSelectedId(profile.id);
    setShowProfileModal(false);
    setEditingProfile(null);
    await saveProfiles(next);
  };

  const handleDeleteProfile = async (id: string) => {
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? null);
    }
    await saveProfiles(next);
  };

  const handleMessagesChange = (next: ChatMessage[], persist = true) => {
    setChatMessages(next);
    if (persist && activeProfile) {
      void saveChatHistory(activeProfile.id, next);
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    setShowSettingsModal(false);
    await saveSettings(next);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-stone-100 text-stone-900 print:h-auto print:w-full print:overflow-visible print:bg-white">
      <Sidebar
        profiles={profiles}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onNew={() => {
          setEditingProfile(null);
          setShowProfileModal(true);
        }}
        onEdit={(p) => {
          setEditingProfile(p);
          setShowProfileModal(true);
        }}
        onDelete={(id) => void handleDeleteProfile(id)}
        onReorder={(next) => {
          setProfiles(next);
          void saveProfiles(next);
        }}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden print:overflow-visible">
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-800 text-amber-300">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-stone-900">
                Thái Bốc: Tử Vi & Bát Tự
              </h1>
              <p className="text-[11px] text-stone-500">
                {activeProfile
                  ? `${activeProfile.name} · ${activeProfile.birth.gender === "male" ? "Nam" : "Nữ"}`
                  : "Chọn hoặc tạo hồ sơ để xem lá số"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("ziwei")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "ziwei"
                    ? "bg-white text-emerald-800 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Tử Vi Đẩu Số
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("bazi")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "bazi"
                    ? "bg-white text-emerald-800 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Bát Tự (Tứ Trụ)
              </button>
            </div>

            {activeProfile && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                title="Xuất lá số ra PDF"
              >
                <FileDown className="h-3.5 w-3.5" />
                Xuất PDF
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <Settings className="h-3.5 w-3.5" />
              Cài đặt AI
            </button>
          </div>
        </header>

        {availableUpdate && (
          <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-5 py-2 text-xs text-emerald-900 print:hidden">
            <span>
              Đã có phiên bản mới <strong>v{availableUpdate}</strong> (đang dùng v
              {BUILD_INFO.app}).
            </span>
            <div className="flex items-center gap-2">
              <a
                href={RELEASES_LATEST_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-800"
              >
                <Download className="h-3 w-3" />
                Tải bản mới
              </a>
              <button
                type="button"
                onClick={() => setAvailableUpdate(null)}
                aria-label="Đóng thông báo cập nhật"
                className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 print:overflow-visible print:p-0">
          {activeProfile && (
            <div className="mb-3 hidden items-center justify-between border-b border-stone-300 pb-2 print:flex">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  {activeTab === "ziwei" ? "Lá Số Tử Vi Đẩu Số" : "Lá Số Bát Tự (Tứ Trụ)"} — {activeProfile.name}
                </h2>
                <p className="text-xs text-stone-600">
                  {activeProfile.birth.gender === "male" ? "Nam" : "Nữ"} ·{" "}
                  {activeProfile.birth.day}/{activeProfile.birth.month}/{activeProfile.birth.year}{" "}
                  {String(activeProfile.birth.hour).padStart(2, "0")}:
                  {String(activeProfile.birth.minute).padStart(2, "0")}{" "}
                  {activeProfile.birth.isLunar ? "(Âm lịch)" : "(Dương lịch)"}
                  {activeProfile.gmt ? ` · ${activeProfile.gmt}` : ""}
                  {activeProfile.note ? ` · ${activeProfile.note}` : ""}
                </p>
              </div>
              <span className="text-xs text-stone-400">Thái Bốc</span>
            </div>
          )}
          {!activeProfile ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-stone-500">
              <Compass className="mb-2 h-8 w-8 text-emerald-700" />
              <p className="text-sm font-medium">
                Chưa có hồ sơ lá số được chọn
              </p>
              <button
                onClick={() => setShowProfileModal(true)}
                className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Tạo hồ sơ mới
              </button>
            </div>
          ) : chartError || !ziweiChart || !baziChart ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-rose-700">
              <p className="max-w-md text-sm font-medium">
                {chartError ?? "Không thể lập lá số từ ngày giờ đã nhập."}
              </p>
              <button
                onClick={() => {
                  setEditingProfile(activeProfile);
                  setShowProfileModal(true);
                }}
                className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Sửa hồ sơ
              </button>
            </div>
          ) : activeTab === "ziwei" ? (
            <ZiweiBoard
              chart={ziweiChart}
              targetYear={targetYear}
              onTargetYearChange={setTargetYear}
            />
          ) : (
            <BaziBoard chart={baziChart} />
          )}

          {activeProfile && chatMessages.length > 0 && (
            <section className="mt-6 hidden border-t border-stone-300 pt-4 print:block">
              <h3 className="mb-3 text-sm font-bold text-stone-900">
                Phần Luận Giải AI: {activeProfile.name}
              </h3>
              <div className="space-y-3">
                {chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg border p-3 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "border-emerald-200 bg-emerald-50/50 font-semibold text-emerald-950"
                        : "border-stone-200 bg-white text-stone-800"
                    }`}
                  >
                    <div className="mb-1 text-[11px] font-semibold text-stone-500">
                      {m.role === "user" ? "Câu hỏi" : "Luận giải AI"}
                    </div>
                    {m.role === "user" ? (
                      <div>{m.content}</div>
                    ) : (
                      <div className="prose prose-xs max-w-none prose-headings:text-stone-900 prose-strong:text-stone-900">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {stripFactIds(cleanAiMarkdown(m.content))}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeProfile && (
            <footer className="mt-6 hidden break-inside-avoid border-t border-stone-300 pt-2 text-[9px] leading-snug text-stone-500 print:block">
              {printFooter}
            </footer>
          )}
        </div>
      </main>

      {activeProfile && (
        <ChatPanel
          profileName={activeProfile.name}
          chartContext={chartContext}
          dynamicKnowledge={dynamicKnowledge}
          baziChart={baziChart}
          ziweiChart={ziweiChart}
          settings={settings}
          messages={chatMessages}
          onMessagesChange={handleMessagesChange}
          onOpenSettings={() => setShowSettingsModal(true)}
          buildPalacePrompt={buildPalacePrompt}
          resolveChartForPrompt={resolveChartForPrompt}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          initial={editingProfile}
          onClose={() => {
            setShowProfileModal(false);
            setEditingProfile(null);
          }}
          onSave={(p) => void handleSaveProfile(p)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          settings={settings}
          profiles={profiles}
          onImportProfiles={(next) => {
            setProfiles(next);
            void saveProfiles(next);
          }}
          onClose={() => setShowSettingsModal(false)}
          onSave={(s) => void handleSaveSettings(s)}
        />
      )}
    </div>
  );
}
