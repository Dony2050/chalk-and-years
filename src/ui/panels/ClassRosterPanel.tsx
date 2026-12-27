import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  TrendingUp,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import type { EngineCommand, StudentEntity, WorldState } from '@/engine/types';
import { FAMILY_TYPE_LABELS } from '@/data';
import { STUDENT_STATE_LABELS, clampPct } from '@/ui/shared/formatters';

interface ClassRosterPanelProps {
  world: WorldState;
  selectedStudentGuid: string | null;
  onSelectStudent: (guid: string | null) => void;
  onDispatch: (cmd: EngineCommand) => void;
}

type HeatmapMode = 'mastery' | 'focus' | 'stress';
type SortMode = 'seat' | 'mastery' | 'stress' | 'delta';

function getHeatmapColor(student: StudentEntity, mode: HeatmapMode): { bg: string; border: string; label: string } {
  if (mode === 'mastery') {
    const v = clampPct(student.mastery);
    if (v >= 80) return { bg: '#D4ECDD', border: '#2B674F', label: `${Math.round(v)}` };
    if (v >= 60) return { bg: '#EAF4EE', border: '#8AB89F', label: `${Math.round(v)}` };
    if (v >= 45) return { bg: '#FDF0C7', border: '#D4A838', label: `${Math.round(v)}` };
    return { bg: '#FCE8E6', border: '#D64545', label: `${Math.round(v)}` };
  }
  if (mode === 'focus') {
    const v = clampPct(student.focus);
    if (v >= 78) return { bg: '#DCEEFB', border: '#3B7EA6', label: `${Math.round(v)}` };
    if (v >= 55) return { bg: '#F0F6FA', border: '#8BB4CF', label: `${Math.round(v)}` };
    if (v >= 35) return { bg: '#FDF0C7', border: '#D4A838', label: `${Math.round(v)}` };
    return { bg: '#FCE8E6', border: '#D64545', label: `${Math.round(v)}` };
  }
  const v = clampPct(student.stress);
  if (v >= 75) return { bg: '#FCE8E6', border: '#D64545', label: `${Math.round(v)}` };
  if (v >= 55) return { bg: '#FCEBE2', border: '#CC7146', label: `${Math.round(v)}` };
  if (v >= 35) return { bg: '#FDF0C7', border: '#D4A838', label: `${Math.round(v)}` };
  return { bg: '#E3F0E9', border: '#5F9E7D', label: `${Math.round(v)}` };
}

export const ClassRosterPanel: React.FC<ClassRosterPanelProps> = ({
  world,
  selectedStudentGuid,
  onSelectStudent,
  onDispatch,
}) => {
  const [heatmap, setHeatmap] = useState<HeatmapMode>('mastery');
  const [sortBy, setSortBy] = useState<SortMode>('seat');
  const [swapMode, setSwapMode] = useState(false);
  const [swapSourceGuid, setSwapSourceGuid] = useState<string | null>(null);
  const [dragGuid, setDragGuid] = useState<string | null>(null);
  const [dragOverSeat, setDragOverSeat] = useState<string | null>(null);

  const students = world.cohort.students;
  const selectedStudent = selectedStudentGuid
    ? students.find((s) => s.guid === selectedStudentGuid) ?? null
    : null;

  const seatGrid = useMemo(() => {
    const map = new Map<string, StudentEntity>();
    for (const s of students) {
      map.set(`${s.seatRow}-${s.seatCol}`, s);
    }
    return map;
  }, [students]);

  const sortedStudents = useMemo(() => {
    const list = [...students];
    switch (sortBy) {
      case 'mastery':
        list.sort((a, b) => b.mastery - a.mastery);
        break;
      case 'stress':
        list.sort((a, b) => b.stress - a.stress);
        break;
      case 'delta':
        list.sort((a, b) => b.mastery - b.baseline - (a.mastery - a.baseline));
        break;
      default:
        list.sort((a, b) => a.seatRow * 10 + a.seatCol - (b.seatRow * 10 + b.seatCol));
    }
    return list;
  }, [students, sortBy]);

  const handleSeatClick = (student: StudentEntity) => {
    if (swapMode) {
      if (!swapSourceGuid) {
        setSwapSourceGuid(student.guid);
      } else if (swapSourceGuid === student.guid) {
        setSwapSourceGuid(null);
      } else {
        onDispatch({ type: 'SWAP_SEATS', guidA: swapSourceGuid, guidB: student.guid });
        setSwapSourceGuid(null);
      }
      return;
    }
    onSelectStudent(student.guid);
  };

  const handleDropOnStudent = (targetGuid: string) => {
    setDragOverSeat(null);
    if (dragGuid && dragGuid !== targetGuid) {
      onDispatch({ type: 'SWAP_SEATS', guidA: dragGuid, guidB: targetGuid });
    }
    setDragGuid(null);
  };

  // Student Dossier detail view
  if (selectedStudent) {
    const stateMeta = STUDENT_STATE_LABELS[selectedStudent.liveState];
    const delta = selectedStudent.mastery - selectedStudent.baseline;
    const basePct = clampPct(selectedStudent.baseline);
    const curPct = clampPct(selectedStudent.mastery);

    return (
      <div className="min-w-0 max-w-full space-y-3.5 overflow-x-hidden p-3.5 pb-6 lg:pb-3.5">
        <button
          type="button"
          onClick={() => onSelectStudent(null)}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#DFD1B8] bg-[#FFFDF8] px-2.5 py-1 text-xs font-medium text-[#5C4E3E] transition hover:bg-[#F1E8D8] lg:min-h-0"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          返回班级座次
        </button>

        <div className="paper-surface rounded-2xl border border-[#C28A52] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h3 className="font-serif-title text-xl font-bold text-[#1E4D3B]">
                  {selectedStudent.name}
                </h3>
                <span className="rounded bg-[#F1E8D8] px-1.5 py-0.5 text-[10px] font-medium text-[#5C4E3E]">
                  {selectedStudent.gender === 'M' ? '男' : '女'} · 第{selectedStudent.seatRow + 1}排{selectedStudent.seatCol + 1}列
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded bg-[#FAF6EE] border border-[#DFD1B8] px-2 py-0.5 text-[#5C4E3E]">
                  {FAMILY_TYPE_LABELS[selectedStudent.familyType]?.label ?? '普通家庭'}
                </span>
                <span
                  className="rounded px-2 py-0.5 font-semibold"
                  style={{ backgroundColor: stateMeta.bg, color: stateMeta.color }}
                >
                  {stateMeta.label}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDispatch({ type: 'CLICK_STUDENT', studentGuid: selectedStudent.guid })}
              className="shrink-0 cursor-pointer rounded-xl bg-[#1E4D3B] px-3 py-1.5 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#2B674F]"
            >
              关注提醒
            </button>
          </div>

          {selectedStudent.traits.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selectedStudent.traits.map((t, i) => (
                <span
                  key={`${t}-${i}`}
                  className="rounded-full border border-[#DFD1B8] bg-[#FDF0C7]/55 px-2.5 py-0.5 text-[11px] font-medium text-[#6B4E16]"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          {/* Value-Added Bar Chart */}
          <div className="mt-4 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] p-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#1E4D3B]">
                <TrendingUp className="h-3.5 w-3.5" />
                入班基线 vs 当前掌握度
              </span>
              <span
                className={`font-bold tabular-nums ${
                  delta >= 0 ? 'text-[#1E4D3B]' : 'text-[#D64545]'
                }`}
              >
                {delta >= 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
              </span>
            </div>

            <div className="space-y-2 text-[11px]">
              <div>
                <div className="mb-0.5 flex justify-between text-[#6E6254]">
                  <span>入班基线</span>
                  <span className="tabular-nums">{Math.round(basePct)}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#ECE3D4]">
                  <div
                    className="h-full rounded-full bg-[#B5A38A]"
                    style={{ width: `${basePct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-0.5 flex justify-between text-[#1E4D3B] font-semibold">
                  <span>当前掌握</span>
                  <span className="tabular-nums">{Math.round(curPct)}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#ECE3D4]">
                  <div
                    className="h-full rounded-full bg-[#1E4D3B] transition-all"
                    style={{ width: `${curPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 5 Student gauges */}
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {[
              { label: '专注度', val: selectedStudent.focus, color: '#355070' },
              { label: '自信心', val: selectedStudent.confidence, color: '#C28A52' },
              { label: '心理压力', val: selectedStudent.stress, color: selectedStudent.stress > 70 ? '#D64545' : '#A34822' },
              { label: '信任度', val: selectedStudent.trust, color: '#1E4D3B' },
              { label: '敬重度', val: selectedStudent.respect, color: '#2B674F' },
            ].map((g) => (
              <div key={g.label} className="rounded-lg bg-[#FAF6EE] px-2.5 py-2">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#6E6254]">{g.label}</span>
                  <span className="font-bold tabular-nums" style={{ color: g.color }}>
                    {Math.round(clampPct(g.val))}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#E8DDCB]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${clampPct(g.val)}%`, backgroundColor: g.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          {selectedStudent.scoreHistory.length > 0 && (
            <div className="mt-3 rounded-xl bg-[#FAF6EE] p-3 text-xs">
              <div className="mb-1.5 font-semibold text-[#5C4E3E]">历次考试曲线</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedStudent.scoreHistory.map((sc, idx) => (
                  <span
                    key={idx}
                    className="rounded border border-[#DFD1B8] bg-[#FFFDF8] px-2 py-0.5 text-[11px] font-bold text-[#1E4D3B] tabular-nums"
                  >
                    #{idx + 1} {Math.round(sc)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {selectedStudent.notes.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#E8CE82] bg-[#FDF0C7]/40 p-3 text-xs">
              <div className="mb-1 font-semibold text-[#8A5A00]">班主任观察笔记</div>
              <ul className="space-y-1 text-[11px] text-[#5C4E3E]">
                {selectedStudent.notes.slice(-4).map((note, idx) => (
                  <li key={idx}>• {note}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Class overview averages
  const avgMastery =
    students.length > 0
      ? students.reduce((sum, s) => sum + s.mastery, 0) / students.length
      : 0;
  const avgStress =
    students.length > 0
      ? students.reduce((sum, s) => sum + s.stress, 0) / students.length
      : 0;
  const highStressCount = students.filter((s) => s.stress >= 72).length;

  return (
    <div className="min-w-0 max-w-full space-y-3.5 overflow-x-hidden p-3 pb-6 sm:p-3.5 lg:pb-3.5">
      {/* Header summary */}
      <div className="rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
          <div className="min-w-0">
            <h3 className="font-serif-title truncate text-sm font-bold text-[#1E4D3B]">
              {world.cohort.name}
            </h3>
            <p className="text-[11px] text-[#6E6254]">
              第 {world.cohort.gradeYear}/{world.cohort.maxGradeYears} 学年 · 在读 {students.length} 人
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-center text-[10px]">
            <div className="rounded-lg bg-[#E3F0E9] px-2 py-1">
              <div className="text-[#2B674F]">均掌握</div>
              <div className="text-xs font-bold text-[#1E4D3B] tabular-nums">
                {avgMastery.toFixed(0)}
              </div>
            </div>
            <div className="rounded-lg bg-[#FAF6EE] px-2 py-1">
              <div className="text-[#6E6254]">均压力</div>
              <div
                className={`text-xs font-bold tabular-nums ${
                  avgStress >= 68 ? 'text-[#D64545]' : 'text-[#2B2620]'
                }`}
              >
                {avgStress.toFixed(0)}
              </div>
            </div>
          </div>
        </div>
        {highStressCount > 0 && (
          <div className="mt-2 flex items-center gap-1 rounded-lg bg-[#FCE8E6] px-2.5 py-1 text-[11px] font-medium text-[#B52B2B]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            有 {highStressCount} 名学生焦虑偏高，建议减负或约谈疏导
          </div>
        )}
      </div>

      {/* Controls: heatmap + swap mode */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center rounded-lg border border-[#DFD1B8] bg-[#FAF6EE] p-0.5 text-[11px]">
          {(
            [
              { id: 'mastery' as const, label: '掌握' },
              { id: 'focus' as const, label: '专注' },
              { id: 'stress' as const, label: '压力' },
            ]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setHeatmap(m.id)}
              className={`cursor-pointer rounded-md px-2 py-1 font-semibold transition ${
                heatmap === m.id ? 'bg-[#1E4D3B] text-[#FAF6EE]' : 'text-[#6E6254]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setSwapMode((v) => !v);
            setSwapSourceGuid(null);
          }}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
            swapMode
              ? 'border-[#1E4D3B] bg-[#F5C451] text-[#3E2C06]'
              : 'border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E] hover:bg-[#F1E8D8]'
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          {swapMode ? '退出调座模式' : '点击调座'}
        </button>
      </div>

      {/* 4x5 Interactive Seating Chart */}
      <div className="paper-surface rounded-xl border border-[#C28A52] p-2 sm:p-2.5">
        <div className="mb-2 flex items-center justify-center rounded-md bg-[#1E4D3B] py-1 text-[10px] font-bold tracking-widest text-[#FAF6EE]">
          讲台 · 黑板（前排更易专注）
        </div>

        {swapMode && (
          <div className="mb-2 text-center text-[11px] font-medium text-[#8A5A00]">
            {swapSourceGuid ? '请轻点第二位同学完成互换' : '先轻点第一位要调座的同学'}
          </div>
        )}

        <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
          {Array.from({ length: 4 }).map((_, row) =>
            Array.from({ length: 5 }).map((__, col) => {
              const key = `${row}-${col}`;
              const stu = seatGrid.get(key);
              if (!stu) {
                return (
                  <div
                    key={key}
                    className="flex h-[54px] min-w-0 items-center justify-center rounded-lg border border-dashed border-[#DFD1B8] bg-[#FAF6EE]/50 text-[10px] text-[#B8A890]"
                  >
                    空座
                  </div>
                );
              }
              const heat = getHeatmapColor(stu, heatmap);
              const stateMeta = STUDENT_STATE_LABELS[stu.liveState];
              const isSwapSelected = swapSourceGuid === stu.guid;
              const isDragTarget = dragOverSeat === key;

              return (
                <button
                  key={stu.guid}
                  type="button"
                  draggable
                  onDragStart={() => setDragGuid(stu.guid)}
                  onDragEnd={() => {
                    setDragGuid(null);
                    setDragOverSeat(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverSeat(key);
                  }}
                  onDragLeave={() => setDragOverSeat(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnStudent(stu.guid);
                  }}
                  onClick={() => handleSeatClick(stu)}
                  style={{
                    backgroundColor: heat.bg,
                    borderColor: isSwapSelected || isDragTarget ? '#1E4D3B' : heat.border,
                  }}
                  className={`relative flex h-[54px] min-w-0 cursor-pointer flex-col items-center justify-center rounded-lg border-[1.5px] px-0.5 text-center transition hover:brightness-95 ${
                    isSwapSelected || isDragTarget ? 'ring-2 ring-[#F5C451] scale-[1.03]' : ''
                  }`}
                  title={`${stu.name}（可拖拽或点击调座）· 掌握${Math.round(stu.mastery)} 专注${Math.round(stu.focus)} 压力${Math.round(stu.stress)}`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: stateMeta.color }}
                  />
                  <span className="max-w-full truncate whitespace-nowrap text-[10.5px] font-bold leading-tight text-[#2B2620] sm:text-[11px]">
                    {stu.name}
                  </span>
                  <span className="text-[10px] font-semibold text-[#5C4E3E] tabular-nums">
                    {heat.label}
                  </span>
                </button>
              );
            }),
          )}
        </div>
        <p className="mt-1.5 text-center text-[10px] text-[#8C7B65]">
          <span className="lg:hidden">点上方「点击调座」后，轻点两位同学即可互换座位</span>
          <span className="hidden lg:inline">支持直接拖拽互换座位，或点击上方「点击调座」按钮依次选择两人</span>
        </p>
      </div>

      {/* Sortable roster list */}
      <div className="soft-card rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-1 text-xs font-bold text-[#1E4D3B]">
            <UserCheck className="h-3.5 w-3.5" />
            花名册档案
          </h4>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="rounded-md border border-[#DFD1B8] bg-[#FAF6EE] px-2 py-0.5 text-[11px] text-[#5C4E3E]"
            aria-label="排序方式"
          >
            <option value="seat">按座次</option>
            <option value="mastery">按掌握度</option>
            <option value="delta">按增值进步</option>
            <option value="stress">按压力预警</option>
          </select>
        </div>

        <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
          {sortedStudents.map((stu) => {
            const delta = stu.mastery - stu.baseline;
            const st = STUDENT_STATE_LABELS[stu.liveState];
            return (
              <button
                key={stu.guid}
                type="button"
                onClick={() => onSelectStudent(stu.guid)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#ECE3D4] bg-[#FAF6EE] px-2.5 py-1.5 text-left text-xs transition hover:border-[#1E4D3B] hover:bg-[#FFFDF8]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[#2B2620]">{stu.name}</span>
                    <span
                      className="rounded px-1.5 py-0.2 text-[9px] font-semibold"
                      style={{ backgroundColor: st.bg, color: st.color }}
                    >
                      {st.label}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#6E6254]">
                    {FAMILY_TYPE_LABELS[stu.familyType]?.label ?? '普通家庭'} · {stu.seatRow + 1}排{stu.seatCol + 1}列
                  </div>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <div className="text-xs font-bold text-[#1E4D3B]">
                    {Math.round(stu.mastery)}分
                  </div>
                  <div
                    className={`text-[10px] font-medium ${
                      delta >= 0 ? 'text-[#2B674F]' : 'text-[#D64545]'
                    }`}
                  >
                    {delta >= 0 ? `+${delta.toFixed(0)}` : delta.toFixed(0)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
