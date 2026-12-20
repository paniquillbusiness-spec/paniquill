'use client';
import { useState, useMemo, useEffect } from 'react';

function getValue(row, col) {
  if (typeof col.accessor === 'function') return col.accessor(row);
  if (col.key) return row?.[col.key];
  return '';
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsv(val) {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeHtml(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function DataTable({
  title,
  rows = [],
  columns = [],
  filters = [],
  searchPlaceholder = 'Search…',
  exportFilename = 'paniquill-export',
  loading = false,
  emptyText = 'No matching records found.',
  renderMobileCard,
  initialPageSize = 25,
}) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);
  const [appliedFilters, setAppliedFilters] = useState({});
  const [draftFilters, setDraftFilters] = useState({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState('asc');
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [page, setPage] = useState(1);
  const [exportOpen, setExportOpen] = useState(false);

  const exportableCols = useMemo(() => columns.filter((c) => c.exportable !== false && c.label), [columns]);

  const activeFilterEntries = useMemo(
    () =>
      filters
        .map((f) => ({ filter: f, value: appliedFilters[f.key] }))
        .filter((e) => e.value && e.value !== 'ALL'),
    [filters, appliedFilters]
  );

  const openFilterPopover = () => {
    setDraftFilters({ ...appliedFilters });
    setExportOpen(false);
    setFilterOpen((v) => !v);
  };

  const applyDraftFilters = () => {
    setAppliedFilters({ ...draftFilters });
    setPage(1);
    setFilterOpen(false);
  };

  const clearAllFilters = () => {
    setDraftFilters({});
    setAppliedFilters({});
    setPage(1);
    setFilterOpen(false);
  };

  const removeSingleFilter = (key) => {
    setAppliedFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setPage(1);
  };

  const filteredAndSorted = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let list = rows.filter((row) => {
      for (const f of filters) {
        const val = appliedFilters[f.key];
        if (val && val !== 'ALL') {
          const rowVal = typeof f.accessor === 'function' ? f.accessor(row) : row?.[f.key];
          if (String(rowVal ?? '').toLowerCase() !== String(val).toLowerCase()) return false;
        }
      }
      if (!q) return true;
      return columns.some((c) => {
        if (c.searchable === false) return false;
        const v = getValue(row, c);
        return v != null && String(v).toLowerCase().includes(q);
      });
    });

    if (sortKey) {
      const col = columns.find((c) => (c.key || c.label) === sortKey);
      if (col) {
        list = [...list].sort((a, b) => {
          const va = col.sortValue ? col.sortValue(a) : getValue(a, col);
          const vb = col.sortValue ? col.sortValue(b) : getValue(b, col);
          if (va == null && vb == null) return 0;
          if (va == null) return 1;
          if (vb == null) return -1;
          let cmp = 0;
          if (typeof va === 'number' && typeof vb === 'number') cmp = va - vb;
          else cmp = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' });
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, columns, filters, appliedFilters, debouncedSearch, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (colId) => {
    setPage(1);
    if (sortKey !== colId) { setSortKey(colId); setSortDir('asc'); }
    else if (sortDir === 'asc') setSortDir('desc');
    else { setSortKey(''); setSortDir('asc'); }
  };

  const toExportMatrix = () =>
    filteredAndSorted.map((row) =>
      exportableCols.map((c) => {
        const raw = c.exportValue ? c.exportValue(row) : getValue(row, c);
        return raw == null ? '' : raw;
      })
    );

  const stamp = new Date().toISOString().slice(0, 10);

  const exportCsv = () => {
    const header = exportableCols.map((c) => escapeCsv(c.label)).join(',');
    const body = toExportMatrix().map((r) => r.map(escapeCsv).join(',')).join('\r\n');
    downloadBlob('\uFEFF' + header + '\r\n' + body, `${exportFilename}-${stamp}.csv`, 'text/csv;charset=utf-8');
    setExportOpen(false);
  };

  const exportExcel = () => {
    const thead = `<tr>${exportableCols.map((c) => `<th style="background:#f5ece5;font-weight:bold;border:1px solid #d9c8ba;padding:6px 10px;">${escapeHtml(c.label)}</th>`).join('')}</tr>`;
    const tbody = toExportMatrix()
      .map((r) => `<tr>${r.map((cell) => `<td style="border:1px solid #e5d8cd;padding:6px 10px;">${escapeHtml(cell)}</td>`).join('')}</tr>`)
      .join('');
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table><thead>${thead}</thead><tbody>${tbody}</tbody></table></body></html>`;
    downloadBlob(html, `${exportFilename}-${stamp}.xls`, 'application/vnd.ms-excel;charset=utf-8');
    setExportOpen(false);
  };

  const exportJson = () => {
    const objects = filteredAndSorted.map((row) => {
      const obj = {};
      exportableCols.forEach((c) => { obj[c.label] = c.exportValue ? c.exportValue(row) : getValue(row, c); });
      return obj;
    });
    downloadBlob(JSON.stringify(objects, null, 2), `${exportFilename}-${stamp}.json`, 'application/json;charset=utf-8');
    setExportOpen(false);
  };

  const exportPrintPdf = () => {
    setExportOpen(false);
    const w = window.open('', '_blank', 'width=1000,height=720');
    if (!w) return;
    const thead = `<tr>${exportableCols.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('')}</tr>`;
    const tbody = toExportMatrix().map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
    w.document.write(`<!doctype html><html><head><title>${escapeHtml(title || exportFilename)}</title>
      <style>body{font-family:Poppins,system-ui,sans-serif;padding:24px;color:#003366}h2{margin:0 0 6px}p{color:#64748b;font-size:12px;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ddd;padding:7px 9px;text-align:left}th{background:#f5ece5}</style>
      </head><body><h2>${escapeHtml(title || exportFilename)}</h2><p>Exported ${new Date().toLocaleString('en-IN')} • ${filteredAndSorted.length} rows</p>
      <table><thead>${thead}</thead><tbody>${tbody}</tbody></table></body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  };

  return (
    <div className="dt-card card">
      {/* Clean Executive Toolbar: Title + Search + Filter Button + Export */}
      <div className="dt-toolbar">
        <div className="dt-left">
          {title && <h3 className="dt-title">{title}</h3>}
          <span className="dt-count">{filteredAndSorted.length}</span>
        </div>

        <div className="dt-controls">
          <input
            type="search"
            className="dt-search"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />

          {filters.length > 0 && (
            <div className="dt-pop-wrap">
              <button
                type="button"
                className={`dt-tool-btn ${activeFilterEntries.length > 0 ? 'has-active' : ''}`}
                onClick={openFilterPopover}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>Filters</span>
                {activeFilterEntries.length > 0 && <span className="dt-badge">{activeFilterEntries.length}</span>}
              </button>

              {filterOpen && (
                <div className="dt-popover">
                  <div className="dt-pop-head">
                    <strong>Filter records</strong>
                    <button type="button" className="dt-link" onClick={clearAllFilters}>Reset</button>
                  </div>

                  <div className="dt-pop-fields">
                    {filters.map((f) => (
                      <label key={f.key} className="dt-pop-field">
                        <span>{f.label}</span>
                        <select
                          value={draftFilters[f.key] || 'ALL'}
                          onChange={(e) => setDraftFilters((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        >
                          <option value="ALL">All {f.label}</option>
                          {(f.options || []).map((opt) => {
                            const val = typeof opt === 'string' ? opt : opt.value;
                            const lab = typeof opt === 'string' ? opt : opt.label;
                            return <option key={val} value={val}>{lab}</option>;
                          })}
                        </select>
                      </label>
                    ))}
                  </div>

                  <div className="dt-pop-foot">
                    <button type="button" className="btn btn--sm btn--ghost" onClick={() => setFilterOpen(false)}>Cancel</button>
                    <button type="button" className="btn btn--sm" onClick={applyDraftFilters}>Apply filters</button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="dt-pop-wrap">
            <button
              type="button"
              className="dt-tool-btn"
              onClick={() => { setFilterOpen(false); setExportOpen((v) => !v); }}
            >
              <span>Export</span>
              <span style={{ fontSize: '0.7rem' }}>▾</span>
            </button>
            {exportOpen && (
              <div className="dt-export-menu" onMouseLeave={() => setExportOpen(false)}>
                <button type="button" onClick={exportCsv}>CSV (.csv)</button>
                <button type="button" onClick={exportExcel}>Excel (.xls)</button>
                <button type="button" onClick={exportJson}>JSON (.json)</button>
                <button type="button" onClick={exportPrintPdf}>Print / PDF</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Removable active filter chips (shown ONLY when a filter is applied) */}
      {activeFilterEntries.length > 0 && (
        <div className="dt-active-bar">
          {activeFilterEntries.map(({ filter, value }) => (
            <span key={filter.key} className="dt-active-chip">
              {filter.label}: <strong>{value}</strong>
              <button type="button" onClick={() => removeSingleFilter(filter.key)} aria-label={`Remove ${filter.label} filter`}>×</button>
            </span>
          ))}
          <button type="button" className="dt-link" onClick={clearAllFilters}>Clear all</button>
        </div>
      )}

      {/* Desktop & Tablet Table */}
      <div className={`table-wrap ${renderMobileCard ? 'dt-desktop' : ''}`}>
        <table>
          <thead>
            <tr>
              {columns.map((c) => {
                const colId = c.key || c.label;
                const sortable = c.sortable !== false && Boolean(c.label);
                const active = sortKey === colId;
                return (
                  <th key={colId}>
                    {sortable ? (
                      <button type="button" className={`dt-sort-btn ${active ? 'on' : ''}`} onClick={() => toggleSort(colId)}>
                        <span>{c.label}</span>
                        <span className="dt-arrow">{active ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}</span>
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columns.length} className="center muted">Loading…</td></tr>
            ) : pageRows.length === 0 ? (
              <tr><td colSpan={columns.length} className="center muted">{emptyText}</td></tr>
            ) : (
              pageRows.map((row, idx) => (
                <tr key={row.id || idx}>
                  {columns.map((c) => (
                    <td key={c.key || c.label}>
                      {c.render ? c.render(row) : (getValue(row, c) ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      {renderMobileCard && (
        <div className="dt-mobile">
          {loading ? (
            <p className="muted center">Loading…</p>
          ) : pageRows.length === 0 ? (
            <p className="muted center">{emptyText}</p>
          ) : (
            pageRows.map((row, idx) => <div key={row.id || idx}>{renderMobileCard(row)}</div>)
          )}
        </div>
      )}

      {/* Pagination Footer */}
      {filteredAndSorted.length > 0 && (
        <div className="dt-footer">
          <div className="dt-pagesize">
            <span className="muted" style={{ fontSize: '0.78rem' }}>Rows:</span>
            <select
              className="dt-select-sm"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="dt-pager">
            <span className="muted" style={{ fontSize: '0.78rem' }}>Page {safePage} / {totalPages}</span>
            <button type="button" className="dt-tool-btn" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
            <button type="button" className="dt-tool-btn" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</button>
          </div>
        </div>
      )}

      <style jsx>{`
        .dt-card { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; }
        .dt-toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
        .dt-left { display: flex; align-items: center; gap: 8px; }
        .dt-title { margin: 0; font-size: 0.96rem; font-weight: 600; color: #003366; }
        .dt-count { font-size: 0.74rem; font-weight: 600; background: var(--peach); color: #003366; padding: 2px 8px; border-radius: 999px; }
        .dt-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .dt-search {
          height: 34px; min-height: 34px; padding: 0 13px; border-radius: 999px;
          border: 1px solid var(--border); background: #fff; font-size: 0.82rem; min-width: 210px;
        }
        .dt-tool-btn {
          display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 13px;
          border-radius: 999px; border: 1px solid var(--border); background: #fff;
          color: #003366; font-size: 0.81rem; font-weight: 500; cursor: pointer;
        }
        .dt-tool-btn:hover { background: var(--peach); border-color: var(--rose); }
        .dt-tool-btn:disabled { opacity: 0.45; cursor: not-allowed; }
        .dt-tool-btn.has-active { border-color: #003366; background: var(--peach); }
        .dt-badge { background: #003366; color: #fff; font-size: 0.68rem; font-weight: 600; padding: 1px 6px; border-radius: 999px; }

        .dt-pop-wrap { position: relative; }
        .dt-popover {
          position: absolute; right: 0; top: 40px; z-index: 50; width: 270px;
          background: #fff; border: 1px solid var(--border); border-radius: 14px;
          box-shadow: 0 14px 34px rgba(0,25,51,0.14); padding: 14px; display: flex; flex-direction: column; gap: 12px;
        }
        .dt-pop-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.84rem; color: #003366; }
        .dt-pop-fields { display: flex; flex-direction: column; gap: 10px; }
        .dt-pop-field { display: flex; flex-direction: column; gap: 4px; margin: 0; }
        .dt-pop-field span { font-size: 0.74rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.03em; }
        .dt-pop-field select { height: 36px; min-height: 36px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--border); font-size: 0.83rem; color: #003366; background: #fff; }
        .dt-pop-foot { display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px; border-top: 1px solid #f2eae2; }

        .dt-export-menu {
          position: absolute; right: 0; top: 40px; z-index: 50; min-width: 155px;
          background: #fff; border: 1px solid var(--border); border-radius: 12px;
          box-shadow: 0 12px 28px rgba(0,25,51,0.12); padding: 5px; display: flex; flex-direction: column;
        }
        .dt-export-menu button { text-align: left; padding: 8px 11px; border: 0; background: transparent; border-radius: 8px; font-size: 0.82rem; color: #003366; cursor: pointer; }
        .dt-export-menu button:hover { background: var(--peach); }

        .dt-active-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .dt-active-chip {
          display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px;
          border-radius: 999px; background: var(--peach); color: #003366; font-size: 0.78rem;
        }
        .dt-active-chip button { border: 0; background: none; color: #003366; font-size: 0.95rem; cursor: pointer; padding: 0 2px; line-height: 1; }
        .dt-link { border: 0; background: none; color: var(--terracotta); font-size: 0.78rem; font-weight: 500; cursor: pointer; padding: 0; }

        .dt-sort-btn { display: inline-flex; align-items: center; gap: 4px; background: none; border: 0; padding: 0; color: inherit; font: inherit; cursor: pointer; }
        .dt-sort-btn.on { color: #003366; }
        .dt-arrow { font-size: 0.65rem; opacity: 0.7; }
        .dt-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; padding-top: 2px; }
        .dt-pagesize, .dt-pager { display: flex; align-items: center; gap: 8px; }
        .dt-select-sm { height: 30px; min-height: 30px; padding: 0 8px; border-radius: 8px; border: 1px solid var(--border); font-size: 0.78rem; color: #003366; background: #fff; }
        .dt-mobile { display: none; flex-direction: column; gap: 10px; }

        @media (max-width: 767px) {
          .dt-desktop { display: none; }
          .dt-mobile { display: flex; }
          .dt-controls { width: 100%; }
          .dt-search { flex: 1; min-width: 0; }
        }
      `}</style>
    </div>
  );
}
