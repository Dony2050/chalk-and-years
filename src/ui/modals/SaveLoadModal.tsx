import React, { useRef, useState } from 'react';
import { X, Save, FolderOpen, Trash2, Download, Upload } from 'lucide-react';
import type { SaveSlotMeta } from '@/engine/types';
import { formatDateTime, formatMoney, MODE_LABELS } from '@/ui/shared/formatters';

interface SaveLoadModalProps {
  open: boolean;
  canSaveCurrent: boolean;
  slots: SaveSlotMeta[];
  onClose: () => void;
  onSave: (slotId: string, slotName: string) => Promise<void>;
  onLoad: (slotId: string) => Promise<void>;
  onDelete: (slotId: string) => Promise<void>;
  onExportJson: () => string | null;
  onImportJson: (raw: string) => Promise<boolean>;
}

const FIXED_SLOTS = ['auto', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5'] as const;

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  open,
  canSaveCurrent,
  slots,
  onClose,
  onSave,
  onLoad,
  onDelete,
  onExportJson,
  onImportJson,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  if (!open) return null;

  const slotMap = new Map(slots.map((s) => [s.slotId, s]));

  const handleSave = async (slotId: string, defaultLabel: string) => {
    setBusySlot(slotId);
    try {
      await onSave(slotId, defaultLabel);
    } finally {
      setBusySlot(null);
    }
  };

  const handleLoad = async (slotId: string) => {
    setBusySlot(slotId);
    try {
      await onLoad(slotId);
      onClose();
    } finally {
      setBusySlot(null);
    }
  };

  const handleDelete = async (slotId: string) => {
    setBusySlot(slotId);
    try {
      await onDelete(slotId);
    } finally {
      setBusySlot(null);
    }
  };

  const handleExport = () => {
    const json = onExportJson();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chalk-and-years-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const ok = await onImportJson(text);
      if (ok) {
        onClose();
      } else {
        setImportError('存档文件格式无效或版本不兼容。');
      }
    } catch {
      setImportError('读取存档文件失败，请确认是有效的 JSON 存档。');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2620]/45 p-2.5 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="存档与读档"
    >
      <div className="paper-surface animate-fade-in-up flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[#C28A52] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#DFD1B8] px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="font-serif-title text-lg font-bold text-[#1E4D3B] sm:text-xl">教案档案 · 存档管理</h2>
            <p className="text-[11px] text-[#6E6254] sm:text-xs">支持浏览器本地多槽存档与 JSON 导出迁移</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6E6254] transition hover:bg-[#F1E8D8] hover:text-[#2B2620]"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3 sm:px-6 sm:py-4">
          {FIXED_SLOTS.map((slotId, index) => {
            const meta = slotMap.get(slotId);
            const isAuto = slotId === 'auto';
            const label = isAuto ? '自动存档' : `存档槽 ${index}`;
            const busy = busySlot === slotId;

            return (
              <div
                key={slotId}
                className={`soft-card flex flex-wrap items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3 ${
                  isAuto ? 'border-[#C28A52]/70 bg-[#FDF0C7]/35' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        isAuto
                          ? 'bg-[#F5C451] text-[#4E3808]'
                          : 'bg-[#E3F0E9] text-[#1E4D3B]'
                      }`}
                    >
                      {label}
                    </span>
                    {meta ? (
                      <span className="font-bold text-sm text-[#2B2620]">
                        {meta.playerName} · {meta.year}年 ({meta.age}岁)
                      </span>
                    ) : (
                      <span className="text-sm text-[#9C8D78]">空槽位</span>
                    )}
                  </div>

                  {meta && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#6E6254]">
                      <span>{meta.schoolName}</span>
                      <span>{meta.titleLabel}</span>
                      <span>{MODE_LABELS[meta.mode]?.label ?? meta.mode}</span>
                      <span className="tabular-nums">{formatMoney(meta.money)}</span>
                      <span>声望 {Math.round(meta.reputation)}</span>
                      <span className="text-[11px] text-[#9C8D78]">
                        {formatDateTime(meta.savedAt)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {canSaveCurrent && !isAuto && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave(slotId, label)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-[#1E4D3B] bg-[#1E4D3B] px-3 py-1.5 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#2B674F] disabled:opacity-50 sm:min-h-0"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {meta ? '覆盖' : '保存'}
                    </button>
                  )}

                  {meta && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLoad(slotId)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-[#C28A52] bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#8C5E32] transition hover:bg-[#FDF0C7]/60 disabled:opacity-50 sm:min-h-0"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        读取
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(slotId)}
                        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E7B5B0] bg-[#FCE8E6]/60 p-1.5 text-[#B52B2B] transition hover:bg-[#FCE8E6] disabled:opacity-50 sm:h-auto sm:w-auto"
                        title="删除存档"
                        aria-label={`删除${label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {importError && (
            <div className="rounded-lg border border-[#E7B5B0] bg-[#FCE8E6] px-3 py-2 text-xs text-[#B52B2B]">
              {importError}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-b-[14px] border-t border-[#DFD1B8] bg-[#F1E8D8]/60 px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canSaveCurrent}
              onClick={handleExport}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C28A52] bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#8C5E32] transition hover:bg-[#FDF0C7]/60 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:px-3.5"
            >
              <Download className="h-3.5 w-3.5" />
              导出 JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1E4D3B]/40 bg-[#E3F0E9] px-3 py-1.5 text-xs font-semibold text-[#1E4D3B] transition hover:bg-[#D2E7DC] sm:min-h-0 sm:px-3.5"
            >
              <Upload className="h-3.5 w-3.5" />
              导入 JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] cursor-pointer rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] px-4 py-1.5 text-xs font-semibold text-[#6E6254] transition hover:text-[#2B2620] sm:min-h-0"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
