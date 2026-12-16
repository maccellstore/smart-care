import React, { useState } from 'react';
import { NotebookPen, MessageSquareQuote, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Job } from '../../types';

const KIND_STYLE: Record<string, { label: string; cls: string }> = {
  intake: { label: 'Customer said', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  technician: { label: 'Technician', cls: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' },
  front_desk: { label: 'Front desk', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300' },
};

/**
 * Notepad for a job: the customer's drop-off remarks at the top, then every saved note
 * (technician or front desk) with who wrote it and when. Notes are added, never overwritten.
 */
export const JobNotesPad: React.FC<{ job: Job }> = ({ job }) => {
  const { addJobNote, addToast, currentRole } = useApp();
  const [text, setText] = useState('');
  const notes = job.notes || [];

  const save = () => {
    if (!text.trim()) return;
    addJobNote(job.id, text);
    setText('');
    addToast('Note saved', 'success');
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-3">
      <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
        <NotebookPen className="w-3.5 h-3.5 text-purple-500" />
        <span>Notes</span>
      </h4>

      {job.intakeNotes && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
          <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 flex items-center gap-1 mb-1">
            <MessageSquareQuote className="w-3 h-3" /> Customer note at drop-off
          </div>
          <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{job.intakeNotes}</p>
        </div>
      )}

      {job.technicianNotes && (
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Earlier bench notes</div>
          <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{job.technicianNotes}</p>
        </div>
      )}

      {notes.length > 0 && (
        <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {notes.map((n) => {
            const k = KIND_STYLE[n.kind] || KIND_STYLE.front_desk;
            return (
              <li key={n.id} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2 text-[10px] text-slate-400 mb-1 flex-wrap">
                  <span className={`px-1.5 py-0.5 rounded-full font-bold ${k.cls}`}>{k.label}</span>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{n.by}</span>
                  <span>{n.at}</span>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{n.text}</p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-2">
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            currentRole === 'technician'
              ? 'Bench note: what you found, readings, parts replaced, next step…'
              : 'Add a note: customer call, promised time, extra request…'
          }
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!text.trim()}
            onClick={save}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold"
          >
            <Save className="w-3.5 h-3.5" /> Save note
          </button>
        </div>
      </div>
    </div>
  );
};
