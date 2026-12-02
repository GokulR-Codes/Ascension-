'use client';
import { EXPORTS, ExportId, exportCsv, exportFilename, exportJson } from '@/lib/exports';
import { useApp } from '../AppProvider';
import { downloadText } from '../download';

export default function ExportPanel() {
  const { data, toast } = useApp();
  const go = (id: ExportId, ext: 'csv' | 'json') => {
    try { const now = Date.now(); const text = ext === 'csv' ? exportCsv(id, data, now) : exportJson(id, data, now); downloadText(exportFilename(id, ext, now), text, ext === 'csv' ? 'text/csv;charset=utf-8' : 'application/json'); toast(`Exported ${exportFilename(id, ext, now)}`); }
    catch (e) { toast('Export failed: ' + (e as Error).message); }
  };
  return (
    <section className="card" aria-label="Export tables">
      <h2>Export tables</h2>
      <p className="muted">For spreadsheets and analysis. This is not a backup: use use &ldquo;Export backup&rdquo; belowldquo;Export JSON backupuse &ldquo;Export backup&rdquo; belowrdquo; below to be able to restore everything. Text that could run as a spreadsheet formula (starting with = + - @) is saved with a leading apostrophe so it stays inert.</p>
      <div className="stack">{EXPORTS.map(e => (
        <div className="quest" key={e.id}><div className="t">{e.label}</div><div className="row">
          <button className="ghost" data-export={`${e.id}-csv`} aria-label={`Export ${e.label} as CSV`} onClick={() => go(e.id, 'csv')}>CSV</button>
          <button className="ghost" data-export={`${e.id}-json`} aria-label={`Export ${e.label} as JSON`} onClick={() => go(e.id, 'json')}>JSON</button>
        </div></div>))}
      </div>
    </section>
  );
}
