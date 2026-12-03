import { Send, Sparkles, Trash2, AlertCircle, Settings } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CLASSIC_KNOWLEDGE_PROMPT } from "../engine/knowledgeBase";
import { isBuiltInProxy, loadDynamicKnowledge, streamAiChat } from "../lib/tauriApi";
import type { AppSettings, ChatMessage } from "../types/chart";

interface ChatPanelProps {
  profileName: string;
  chartContext: string;
  settings: AppSettings;
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  "Tổng quan mệnh cục & tính cách",
  "Sự nghiệp & Tài lộc",
  "Tình duyên & Gia đạo",
  "Vận hạn năm nay",
  "Đối chiếu Bát Tự & Tử Vi",
];

export function cleanAiMarkdown(text: string): string {
  return text
    .replace(/\$\s*\\rightarrow\s*\$/g, "→")
    .replace(/\$\s*\\to\s*\$/g, "→")
    .replace(/\$\s*\\Rightarrow\s*\$/g, "⇒")
    .replace(/\$\s*\\leftrightarrow\s*\$/g, "↔")
    .replace(/\\rightarrow/g, "→")
    .replace(/\\Rightarrow/g, "⇒")
    .replace(/\\leftrightarrow/g, "↔")
    .replace(/\\textbf\{([^}]*)\}/g, "**$1**")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/<br\s*\/?>/gi, "\n");
}

export function ChatPanel({
  profileName,
  chartContext,
  settings,
  messages,
  onMessagesChange,
  onOpenSettings,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dynamicKnowledge, setDynamicKnowledge] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadDynamicKnowledge().then(setDynamicKnowledge);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    if (!settings.apiKey.trim() && !isBuiltInProxy(settings)) {
      setError("Chưa nhập API Key. Vui lòng mở Cài đặt để nhập API Key.");
      return;
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };

    const historyWithUser = [...messages, userMsg];
    let currentMessages = [...historyWithUser, assistantMsg];
    onMessagesChange(currentMessages);
    setInput("");
    setIsStreaming(true);

    const extraKnowledge = [dynamicKnowledge, settings.customKnowledge]
      .filter((s) => s && s.trim().length > 0)
      .join("\n\n");
    const fullSystemPrompt = [
      settings.systemPrompt,
      CLASSIC_KNOWLEDGE_PROMPT,
      extraKnowledge ? `KIẾN THỨC CẬP NHẬT BỔ SUNG:\n${extraKnowledge}` : "",
      `DỮ LIỆU LÁ SỐ ĐÃ TÍNH SẴN (KHÔNG TỰ TÍNH LẠI):\n${chartContext}`,
    ]
      .filter(Boolean)
      .join("\n\n---\n");

    let acc = "";
    await streamAiChat({
      settings,
      systemPrompt: fullSystemPrompt,
      messages: historyWithUser.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      onChunk: (chunk) => {
        acc += chunk;
        currentMessages = [
          ...historyWithUser,
          { ...assistantMsg, content: acc },
        ];
        onMessagesChange(currentMessages);
      },
      onDone: () => {
        setIsStreaming(false);
      },
      onError: (errMsg) => {
        setError(errMsg);
        setIsStreaming(false);
        if (!acc) {
          onMessagesChange(historyWithUser);
        }
      },
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-stone-200 bg-white print:hidden">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-700" />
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
              onClick={() => onMessagesChange([])}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              title="Xóa lịch sử chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={onOpenSettings}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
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
            disabled={isStreaming}
            onClick={() => void sendPrompt(q)}
            className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 transition"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="mx-3 mt-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="py-12 text-center text-xs text-stone-400 space-y-1">
            <p>Chọn một gợi ý nhanh ở trên hoặc đặt câu hỏi bất kỳ về lá số.</p>
            <p>Dữ liệu Tử Vi & Bát Tự đã được đính kèm tự động.</p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${
                m.role === "user"
                  ? "ml-6 bg-emerald-700 text-white"
                  : "mr-2 border border-stone-200 bg-stone-50 text-stone-800"
              }`}
            >
              {m.role === "user" ? (
                <div>{m.content}</div>
              ) : (
                <div className="prose prose-xs max-w-none prose-headings:text-stone-900 prose-strong:text-stone-900">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {cleanAiMarkdown(m.content) || (isStreaming ? "Đang luận giải..." : "")}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-stone-200 p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isStreaming}
          placeholder="Hỏi về sự nghiệp, tình duyên, vận hạn..."
          className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none disabled:bg-stone-50"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition"
          title="Gửi"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
