import { AlertTriangle, ChevronDown, ChevronUp, MessageSquareText, Send, Square, Trash2, AlertCircle, Settings, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { evaluateAiOutput } from "../engine/aiOutputEval";
import { buildChartFacts } from "../engine/chartFacts";
import { selectDisplayFindings } from "../engine/evalDisplay";
import { PALACE_NAMES, palaceDisplayPrompt } from "../engine/palacePrompt";
import { buildSystemPrompt } from "../engine/promptBuilder";
import { stripFactIds } from "../engine/displayText";
import {
  formatSelectedRules,
  selectRules,
  type KnowledgeBundle,
} from "../engine/ruleMatcher";
import { lintAiOutput } from "../engine/outputLinter";
import { isBuiltInProxy, streamAiChat } from "../lib/tauriApi";
import { formatModelName } from "../lib/modelNames";
import { trimChatHistory } from "../engine/chatBudget";
import { createStreamWatchdog } from "../engine/streamWatchdog";
import type { AppSettings, BaziChart, ChatMessage, ZiweiChart } from "../types/chart";

interface ChatPanelProps {
  profileName: string;
  chartContext: string;
  dynamicKnowledge: string;
  baziChart?: BaziChart | null;
  ziweiChart?: ZiweiChart | null;
  settings: AppSettings;
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[], persist?: boolean) => void;
  onOpenSettings: () => void;
  buildPalacePrompt?: (palaceName: string) => string;
  resolveChartForPrompt?: (prompt: string) => {
    chartContext: string;
    baziChart: BaziChart | null;
    ziweiChart: ZiweiChart | null;
  };
}

const QUICK_PROMPTS = [
  "Tổng quan mệnh cục & tính cách",
  "Sự nghiệp & Tài lộc",
  "Tình duyên & Gia đạo",
  "Vận hạn năm nay",
  "Đối chiếu Bát Tự & Tử Vi",
];

export function cleanAiMarkdown(text: string): string {
  return lintAiOutput(text).cleanText;
}

interface QueuedQuestion {
  id: string;
  text: string;
  apiText?: string;
}

export function ChatPanel({
  profileName,
  chartContext,
  dynamicKnowledge,
  baziChart,
  ziweiChart,
  settings,
  messages,
  onMessagesChange,
  onOpenSettings,
  buildPalacePrompt,
  resolveChartForPrompt,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stopNotice, setStopNotice] = useState<string | null>(null);
  const [expandedEvalIds, setExpandedEvalIds] = useState<Record<string, boolean>>({});
  const [queuedQuestions, setQueuedQuestions] = useState<QueuedQuestion[]>([]);
  const queuedRef = useRef<QueuedQuestion[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stopHandlerRef = useRef<(() => void) | null>(null);
  const watchdogRef = useRef<ReturnType<typeof createStreamWatchdog> | null>(null);

  const updateQueue = (next: QueuedQuestion[]) => {
    queuedRef.current = next;
    setQueuedQuestions(next);
  };

  useEffect(() => {
    return () => {
      watchdogRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const sendPrompt = async (text: string, apiText?: string, baseMessages?: ChatMessage[]) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (isStreaming && !baseMessages) {
      updateQueue([
        ...queuedRef.current,
        { id: crypto.randomUUID(), text: trimmed, ...(apiText ? { apiText } : {}) },
      ]);
      setInput("");
      return;
    }

    setError(null);
    setStopNotice(null);
    if (!settings.apiKey.trim() && !isBuiltInProxy(settings)) {
      setError("Chưa nhập API Key. Vui lòng mở Cài đặt để nhập API Key.");
      return;
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      ...(apiText ? { apiContent: apiText } : {}),
      createdAt: new Date().toISOString(),
    };

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };

    const historyWithUser = [...(baseMessages ?? messages), userMsg];
    let currentMessages = [...historyWithUser, assistantMsg];
    onMessagesChange(currentMessages);
    setInput("");
    setIsStreaming(true);

    let acc = "";
    let servedBy: string | undefined;

    const watchdog = createStreamWatchdog({
      timeoutMs: 90_000,
      onTimeout: () => {
        stopHandlerRef.current = null;
        setError("Máy chủ AI không phản hồi. Thử lại sau ít phút hoặc nhập khóa riêng trong Cài đặt.");
        setIsStreaming(false);
        onMessagesChange(acc ? currentMessages : historyWithUser, true);
      },
    });
    watchdogRef.current = watchdog;
    const myRunId = watchdog.start();

    stopHandlerRef.current = () => {
      watchdog.cancel();
      stopHandlerRef.current = null;
      setStopNotice("Đã dừng.");
      setIsStreaming(false);
      onMessagesChange(acc ? currentMessages : historyWithUser, true);
    };

    try {
      const resolved = resolveChartForPrompt
        ? resolveChartForPrompt(trimmed)
        : { chartContext, baziChart: baziChart ?? null, ziweiChart: ziweiChart ?? null };
      const effectiveContext = resolved.chartContext;
      const effectiveBazi = resolved.baziChart;
      const effectiveZiwei = resolved.ziweiChart;

      let selectedRulesText: string | undefined;
      if (settings.knowledgeMode === "structured" && effectiveBazi && effectiveZiwei) {
        try {
          const res = await fetch("./knowledge.bundle.json");
          if (res.ok) {
            const bundle = (await res.json()) as KnowledgeBundle;
            const facts = buildChartFacts(effectiveBazi, effectiveZiwei);
            const rules = selectRules(bundle, { bazi: effectiveBazi, ziwei: effectiveZiwei, facts });
            selectedRulesText = formatSelectedRules(rules);
          }
        } catch {
          // Fallback to legacy if bundle fails to load
        }
      }

      const fullSystemPrompt = buildSystemPrompt({
        systemPrompt: settings.systemPrompt,
        dynamicKnowledge,
        customKnowledge: settings.customKnowledge,
        chartContext: effectiveContext,
        knowledgeMode: settings.knowledgeMode,
        selectedRulesText,
        audience: settings.audience,
      });

      await streamAiChat({
        settings,
        systemPrompt: fullSystemPrompt,
        messages: trimChatHistory(
          historyWithUser.map((m) => ({
            role: m.role,
            content: m.apiContent ?? m.content,
          }))
        ),
        onModel: (model) => {
          if (!watchdog.isCurrent(myRunId)) return;
          servedBy = model;
        },
        onChunk: (chunk) => {
          if (!watchdog.isCurrent(myRunId)) return;
          watchdog.bump(myRunId);
          acc += chunk;
          currentMessages = [
            ...historyWithUser,
            { ...assistantMsg, content: acc },
          ];
          onMessagesChange(currentMessages, false);
        },
        onDone: () => {
          if (!watchdog.isCurrent(myRunId)) return;
          watchdog.cancel();
          stopHandlerRef.current = null;
          let evalFindings: ReturnType<typeof selectDisplayFindings> = [];
          if (effectiveBazi && effectiveZiwei && acc.trim()) {
            try {
              const clean = cleanAiMarkdown(acc);
              const facts = buildChartFacts(effectiveBazi, effectiveZiwei);
              const evalRes = evaluateAiOutput(clean, { bazi: effectiveBazi, ziwei: effectiveZiwei, facts });
              evalFindings = selectDisplayFindings(evalRes.findings);
            } catch (err) {
              console.warn("evaluateAiOutput failed", err);
            }
          }
          const completedMessages: ChatMessage[] = [
            ...historyWithUser,
            {
              ...assistantMsg,
              content: acc,
              ...(servedBy ? { servedBy } : {}),
              ...(evalFindings.length > 0 ? { evalFindings } : {}),
            },
          ];
          onMessagesChange(completedMessages, true);
          const [nextQueued, ...restQueue] = queuedRef.current;
          if (nextQueued) {
            updateQueue(restQueue);
            void sendPrompt(nextQueued.text, nextQueued.apiText, completedMessages);
          } else {
            setIsStreaming(false);
          }
        },
        onError: (errMsg) => {
          if (!watchdog.isCurrent(myRunId)) return;
          watchdog.cancel();
          stopHandlerRef.current = null;
          setError(errMsg);
          setIsStreaming(false);
          onMessagesChange(acc ? currentMessages : historyWithUser, true);
        },
      });
    } catch (err) {
      if (watchdog.isCurrent(myRunId)) {
        watchdog.cancel();
        stopHandlerRef.current = null;
        const msg = err instanceof Error ? err.message : String(err);
        setError(`Không thể gửi câu hỏi: ${msg}`);
        onMessagesChange(historyWithUser, true);
        setIsStreaming(false);
      }
    } finally {
      if (watchdog.isCurrent(myRunId)) {
        watchdog.cancel();
        stopHandlerRef.current = null;
        setIsStreaming(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-stone-200 bg-white print:hidden">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-emerald-700" />
          <div>
            <div className="text-sm font-semibold text-stone-900">
              AI Luận Giải
            </div>
            <div className="text-[11px] text-stone-500">
              Đang xem: {profileName}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              aria-label="Xóa lịch sử chat"
              title="Xóa lịch sử chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            aria-label="Cài đặt AI Luận Giải"
            title="Cài đặt API Key"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b border-stone-100 px-3 py-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendPrompt(q)}
            className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 transition"
          >
            {q}
          </button>
        ))}
        {buildPalacePrompt && (
          <select
            aria-label="Luận cung theo 4 bước"
            value=""
            onChange={(e) => {
              const name = e.target.value;
              if (name) void sendPrompt(palaceDisplayPrompt(name), buildPalacePrompt(name));
            }}
            className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 transition"
          >
            <option value="">Luận cung…</option>
            {PALACE_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="mx-3 mt-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {stopNotice && (
        <div className="mx-3 mt-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs text-stone-600">
          {stopNotice}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="py-12 text-center text-xs text-stone-500 space-y-1">
            <p>Chọn một gợi ý nhanh ở trên hoặc đặt câu hỏi bất kỳ về lá số.</p>
            <p>Dữ liệu Tử Vi & Bát Tự đã được đính kèm tự động.</p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`group relative rounded-xl px-3 py-2.5 pr-7 text-xs leading-relaxed ${
                m.role === "user"
                  ? "ml-6 bg-emerald-700 text-white"
                  : "mr-2 border border-stone-200 bg-stone-50 text-stone-800"
              }`}
            >
              {!isStreaming && (
                <button
                  type="button"
                  onClick={() =>
                    onMessagesChange(messages.filter((msg) => msg.id !== m.id))
                  }
                  aria-label="Xóa phần này"
                  title="Bỏ phần này"
                  className={`absolute right-1.5 top-1.5 rounded p-0.5 opacity-40 transition-opacity group-hover:opacity-100 print:hidden ${
                    m.role === "user"
                      ? "text-emerald-100 hover:bg-emerald-600 hover:text-white"
                      : "text-stone-400 hover:bg-stone-200 hover:text-stone-700"
                  }`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {m.role === "user" ? (
                <div>{m.content}</div>
              ) : (
                <>
                  <div className="prose prose-xs max-w-none prose-headings:text-stone-900 prose-strong:text-stone-900">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {stripFactIds(cleanAiMarkdown(m.content)) ||
                        (isStreaming ? "Đang luận giải..." : "")}
                    </ReactMarkdown>
                  </div>
                  {!isStreaming && m.servedBy && (
                    <div className="mt-1.5 text-[10px] text-stone-400 print:hidden">
                      Trả lời bởi: {formatModelName(m.servedBy)}
                    </div>
                  )}
                  {!isStreaming && m.evalFindings && m.evalFindings.length > 0 && (
                    <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 print:hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedEvalIds((prev) => ({
                            ...prev,
                            [m.id]: !prev[m.id],
                          }))
                        }
                        className="flex w-full items-center justify-between gap-1.5 text-left font-medium"
                      >
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            Có thể chưa khớp dữ liệu lá số: {m.evalFindings[0].message}
                            {m.evalFindings.length > 1
                              ? ` (+${m.evalFindings.length - 1})`
                              : ""}
                          </span>
                        </span>
                        {expandedEvalIds[m.id] ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        )}
                      </button>
                      {expandedEvalIds[m.id] && (
                        <ul className="mt-1.5 list-disc space-y-1 border-t border-amber-200/80 pl-4 pt-1.5 text-[11px] text-amber-900">
                          {m.evalFindings.map((f, idx) => (
                            <li key={idx}>{f.message}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {queuedQuestions.length > 0 && (
        <div className="border-t border-stone-200 bg-stone-50 px-3 py-2 space-y-1">
          <div className="text-[10px] font-semibold text-stone-500">
            Hàng đợi ({queuedQuestions.length}):
          </div>
          {queuedQuestions.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] text-stone-700"
            >
              <span className="truncate">{item.text}</span>
              <button
                type="button"
                onClick={() =>
                  updateQueue(queuedRef.current.filter((q) => q.id !== item.id))
                }
                aria-label={`Bỏ câu hỏi ${item.text}`}
                title="Bỏ khỏi hàng đợi"
                className="shrink-0 rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-stone-200 p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Hỏi về sự nghiệp, tình duyên, vận hạn"
          placeholder={
            isStreaming
              ? "Nhập câu hỏi tiếp theo (sẽ tự xếp hàng đợi)..."
              : "Hỏi về sự nghiệp, tình duyên, vận hạn..."
          }
          className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
        />
        {isStreaming && (
          <button
            type="button"
            onClick={() => stopHandlerRef.current?.()}
            className="flex h-8 shrink-0 items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-100 transition"
            aria-label="Dừng"
            title="Dừng"
          >
            <Square className="h-3 w-3 fill-current" />
            Dừng
          </button>
        )}
        <button
          type="submit"
          disabled={!input.trim()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition"
          aria-label={isStreaming ? "Thêm vào hàng đợi" : "Gửi câu hỏi"}
          title={isStreaming ? "Thêm vào hàng đợi" : "Gửi"}
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
