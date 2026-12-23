import { ChevronDown, ChevronUp, GripVertical, Plus, Search, Trash2, User, Pencil } from "lucide-react";
import { useState } from "react";
import type { Profile } from "../types/chart";

interface SidebarProps {
  profiles: Profile[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onEdit: (profile: Profile) => void;
  onDelete: (id: string) => void;
  onReorder: (next: Profile[]) => void;
}

export function Sidebar({
  profiles,
  selectedId,
  onSelect,
  onNew,
  onEdit,
  onDelete,
  onReorder,
}: SidebarProps) {
  const [query, setQuery] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const canReorder = query.trim() === "" && profiles.length > 1;

  const moveProfile = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= profiles.length || fromIdx === toIdx) return;
    const next = [...profiles];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onReorder(next);
  };

  const filtered = profiles.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-stone-200 bg-white print:hidden">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <span className="text-sm font-semibold text-stone-800">Hồ sơ lá số</span>
        <button
          onClick={onNew}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 transition"
          title="Thêm hồ sơ mới"
        >
          <Plus className="h-3.5 w-3.5" />
          Tạo mới
        </button>
      </div>

      <div className="p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Tìm hồ sơ theo tên"
            placeholder="Tìm theo tên..."
            className="w-full rounded-lg border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-stone-400">
            Chưa có hồ sơ nào. Nhấn <strong>Tạo mới</strong> để lập lá số.
          </div>
        ) : (
          filtered.map((p, idx) => {
            const active = p.id === selectedId;
            const isDragging = draggedId === p.id;
            const isDragOver = dragOverId === p.id && draggedId !== p.id;
            return (
              <div
                key={p.id}
                draggable={canReorder}
                onDragStart={(e) => {
                  if (!canReorder) return;
                  setDraggedId(p.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", p.id);
                }}
                onDragOver={(e) => {
                  if (!canReorder || !draggedId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverId !== p.id) setDragOverId(p.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === p.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = draggedId || e.dataTransfer.getData("text/plain");
                  setDraggedId(null);
                  setDragOverId(null);
                  if (!canReorder || !sourceId || sourceId === p.id) return;
                  const fromIdx = profiles.findIndex((item) => item.id === sourceId);
                  const toIdx = profiles.findIndex((item) => item.id === p.id);
                  if (fromIdx !== -1 && toIdx !== -1) {
                    moveProfile(fromIdx, toIdx);
                  }
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`group flex items-center justify-between rounded-lg transition ${
                  active
                    ? "bg-emerald-50 text-emerald-950 ring-1 ring-emerald-200"
                    : "text-stone-700 hover:bg-stone-100"
                } ${isDragging ? "opacity-50" : ""} ${isDragOver ? "ring-2 ring-emerald-500" : ""}`}
              >
                {canReorder && (
                  <span
                    className="cursor-grab pl-1.5 text-stone-300 group-hover:text-stone-500 active:cursor-grabbing"
                    title="Kéo để sắp xếp"
                    aria-hidden="true"
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelect(p.id)}
                  aria-current={active ? "true" : undefined}
                  className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-2 text-left ${
                    canReorder ? "pl-1 pr-1" : "px-2.5"
                  }`}
                >
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                      active
                        ? "bg-emerald-700 text-white"
                        : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{p.name}</div>
                    <div className="truncate text-[11px] text-stone-500">
                      {p.birth.day}/{p.birth.month}/{p.birth.year}{" "}
                      {String(p.birth.hour).padStart(2, "0")}:
                      {String(p.birth.minute).padStart(2, "0")} ·{" "}
                      {p.birth.gender === "male" ? "Nam" : "Nữ"}
                      {p.birth.isLunar ? " (ÂL)" : ""}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-0.5 pr-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition">
                  {canReorder && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveProfile(idx, idx - 1)}
                        className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700 disabled:opacity-30"
                        aria-label={`Di chuyển ${p.name} lên`}
                        title="Di chuyển lên"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === profiles.length - 1}
                        onClick={() => moveProfile(idx, idx + 1)}
                        className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700 disabled:opacity-30"
                        aria-label={`Di chuyển ${p.name} xuống`}
                        title="Di chuyển xuống"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onEdit(p)}
                    className="rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
                    aria-label={`Sửa hồ sơ ${p.name}`}
                    title="Sửa hồ sơ"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(p.id)}
                    className="rounded p-1 text-stone-400 hover:bg-red-100 hover:text-red-600"
                    aria-label={`Xóa hồ sơ ${p.name}`}
                    title="Xóa hồ sơ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
