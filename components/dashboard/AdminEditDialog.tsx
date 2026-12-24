'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, X } from 'lucide-react';

export type AdminEditField = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'tel' | 'datetime-local' | 'textarea' | 'select';
  options?: { value: string; label: string }[];
  required?: boolean;
  min?: number;
  max?: number;
  step?: number | 'any';
  help?: string;
  /** Shown but not changeable. */
  locked?: boolean;
};

export type AdminEdit = {
  title: string;
  note?: string;
  fields: AdminEditField[];
  values: Record<string, string>;
  /** Returns true when saved. */
  save: (values: Record<string, string>) => Promise<boolean>;
  remove?: { label: string; question: string; run: () => Promise<boolean> };
};

const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-900 disabled:opacity-60';

/** One edit window for every Kickoff and Smash Off item. Only admins get the buttons that open it. */
export default function AdminEditDialog({ edit, onClose }: { edit: AdminEdit; onClose: () => void }) {
  const [values, setValues] = useState(edit.values);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await work().catch(() => false);
    setBusy(false);
    if (ok) onClose();
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[210] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={edit.title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => edit.save(values));
        }}
        className="glass-strong rounded-2xl p-6 max-w-md w-full max-h-[92vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl font-bold text-gray-900">{edit.title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="text-gray-500"><X className="w-5 h-5" /></button>
        </div>
        {edit.note && <p className="text-sm text-gray-600">{edit.note}</p>}
        {edit.fields.map((f) => {
          const shared = {
            value: values[f.key] ?? '',
            required: f.required,
            disabled: f.locked || busy,
            className: INPUT,
            onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [f.key]: e.target.value })),
          };
          return (
            <label key={f.key} className="block">
              <span className="block text-sm font-medium text-gray-700 mb-1">{f.label}</span>
              {f.type === 'select' ? (
                <select {...shared}>{(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              ) : f.type === 'textarea' ? (
                <textarea rows={4} {...shared} />
              ) : (
                <input type={f.type || 'text'} min={f.min} max={f.max} step={f.step} {...shared} />
              )}
              {f.help && <span className="block text-xs text-gray-500 mt-1">{f.help}</span>}
            </label>
          );
        })}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="flex-1 btn-gradient-blue py-2 rounded-xl font-semibold disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" disabled={busy} onClick={onClose} className="flex-1 py-2 rounded-xl bg-gray-200 text-gray-800 font-semibold">Cancel</button>
        </div>
        {edit.remove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(edit.remove!.question)) void run(edit.remove!.run);
            }}
            className="w-full py-2 rounded-xl border border-red-200 bg-white text-red-600 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" /> {edit.remove.label}
          </button>
        )}
      </form>
    </div>,
    document.body,
  );
}
