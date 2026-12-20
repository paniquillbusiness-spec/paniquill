'use client';
import { useState, useEffect, useRef } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

const CATEGORIES = [
  'Anxiety & Overthinking',
  'Self-Love',
  'Mindfulness',
  'Healing & Growth',
  'Relationships',
  'Productivity',
  'Stories',
];

const BLANK_POST = {
  title: '',
  slug: '',
  category: 'Anxiety & Overthinking',
  excerpt: '',
  bodyHtml: '',
  coverImage: '',
  coverAlt: '',
  authorName: 'Paniquill Editorial Team',
  seoTitle: '',
  seoDescription: '',
  published: true,
};

export default function AdminBlogPage() {
  const { token } = useAdminAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(BLANK_POST);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [sourceMode, setSourceMode] = useState(false);

  const editorRef = useRef(null);
  const coverInputRef = useRef(null);
  const inlineImgRef = useRef(null);

  useEffect(() => {
    if (token) fetchPosts();
  }, [token]);

  // Sync HTML into contentEditable when opening an article or toggling back from source mode
  useEffect(() => {
    if (editing && !sourceMode && editorRef.current) {
      if (editorRef.current.innerHTML !== (formData.bodyHtml || '')) {
        editorRef.current.innerHTML = formData.bodyHtml || '';
      }
    }
  }, [editing, sourceMode]);

  async function fetchPosts() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/blog/admin/all?limit=200', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res));
      const data = await res.json();
      setPosts(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleOpenCreate() {
    setEditing('new');
    setFormData(BLANK_POST);
    setSourceMode(false);
    setError(null);
    setMessage(null);
  }

  function handleOpenEdit(post) {
    setEditing(post.id);
    setFormData({
      id: post.id,
      title: post.title || '',
      slug: post.slug || '',
      category: post.category || 'Anxiety & Overthinking',
      excerpt: post.excerpt || '',
      bodyHtml: post.bodyHtml || post.body || '',
      coverImage: post.coverImage || '',
      coverAlt: post.coverAlt || '',
      authorName: post.authorName || 'Paniquill Editorial Team',
      seoTitle: post.seoTitle || '',
      seoDescription: post.seoDescription || '',
      published: Boolean(post.publishedAt),
    });
    setSourceMode(false);
    setError(null);
    setMessage(null);
  }

  function execCmd(cmd, value = null) {
    if (sourceMode || !editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(cmd, false, value);
    setFormData((prev) => ({ ...prev, bodyHtml: editorRef.current.innerHTML }));
  }

  function insertLink() {
    if (sourceMode || !editorRef.current) return;
    const url = window.prompt('Enter URL (https://...):', 'https://');
    if (url && /^https?:\/\//i.test(url.trim())) {
      execCmd('createLink', url.trim());
    }
  }

  async function uploadImageFile(file) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    if (!res.ok) throw new Error(await parseApiError(res));
    const data = await res.json();
    return data.url;
  }

  async function handleCoverUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    try {
      const url = await uploadImageFile(file);
      setFormData((prev) => ({ ...prev, coverImage: url }));
    } catch (err) {
      setError(`Cover upload failed: ${err.message}`);
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  }

  async function handleInlineImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingInline(true);
    setError(null);
    try {
      const url = await uploadImageFile(file);
      const imgTag = `<figure style="margin:18px 0;"><img src="${url}" alt="Article visual" style="max-width:100%;border-radius:12px;" /></figure><p><br/></p>`;
      if (sourceMode) {
        setFormData((prev) => ({ ...prev, bodyHtml: (prev.bodyHtml || '') + '\n' + imgTag }));
      } else if (editorRef.current) {
        editorRef.current.focus();
        document.execCommand('insertHTML', false, imgTag);
        setFormData((prev) => ({ ...prev, bodyHtml: editorRef.current.innerHTML }));
      }
    } catch (err) {
      setError(`Image insert failed: ${err.message}`);
    } finally {
      setUploadingInline(false);
      e.target.value = '';
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const htmlContent = !sourceMode && editorRef.current ? editorRef.current.innerHTML : formData.bodyHtml;
    const plainCheck = String(htmlContent || '').replace(/<[^>]+>/g, '').trim();
    if (!plainCheck) {
      setError('Article content cannot be empty.');
      setSaving(false);
      return;
    }

    const isNew = editing === 'new';
    const url = isNew ? '/api/blog' : `/api/blog/${editing}`;
    const method = isNew ? 'POST' : 'PUT';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...formData, bodyHtml: htmlContent }),
      });

      if (!res.ok) throw new Error(await parseApiError(res));

      setMessage(isNew ? 'Article published to database!' : 'Article updated in database!');
      setEditing(null);
      await fetchPosts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, title) {
    if (!confirm(`Are you sure you want to permanently delete "${title}"?`)) return;
    try {
      const res = await fetch(`/api/blog/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res));
      setMessage(`Deleted "${title}"`);
      await fetchPosts();
    } catch (err) {
      setError(err.message);
    }
  }

  const columns = [
    {
      key: 'title',
      label: 'Article',
      sortable: true,
      render: (p) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {p.coverImage && (
            <img
              src={p.coverImage}
              alt=""
              style={{ width: 48, height: 36, objectFit: 'cover', borderRadius: 6, border: '1px solid #EBE0D6', flexShrink: 0 }}
            />
          )}
          <div>
            <strong style={{ color: '#003366' }}>{p.title}</strong>
            <div className="muted" style={{ fontSize: 12 }}>/blog/{p.slug}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      render: (p) => <span className="adm-pill">{p.category}</span>,
    },
    { key: 'authorName', label: 'Author', sortable: true },
    {
      key: 'readMinutes',
      label: 'Read Time',
      sortable: true,
      render: (p) => `${p.readMinutes || 3} min`,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (p) => {
        const pub = Boolean(p.publishedAt);
        return (
          <span
            style={{
              padding: '3px 9px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              background: pub ? '#dcfce7' : '#fef3c7',
              color: pub ? '#166534' : '#92400e',
            }}
          >
            {pub ? '● Published' : '○ Draft'}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => handleOpenEdit(p)}>
            Edit
          </button>
          <button type="button" className="btn btn--sm btn--danger" onClick={() => handleDelete(p.id, p.title)}>
            Delete
          </button>
        </div>
      ),
    },
  ];

  const toolbarBtnStyle = {
    padding: '5px 10px',
    borderRadius: 6,
    border: '1px solid #EBE0D6',
    background: '#fff',
    color: '#003366',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  };

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Articles & Blog Studio</h2>
          <p className="muted">
            Create, edit, and publish database-backed articles with rich formatting and inline images.
          </p>
        </div>
        {!editing && (
          <button type="button" className="btn btn--sm" onClick={handleOpenCreate}>
            + Write Article
          </button>
        )}
      </div>

      {message && <div className="notice" style={{ marginBottom: 16 }}>{message}</div>}
      {error && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{error}</div>}

      {editing ? (
        <div className="card card--white stack" style={{ padding: 28, marginBottom: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <button type="button" className="back" onClick={() => setEditing(null)}>
              ← Back to articles list
            </button>
            <h3 style={{ margin: 0 }}>{editing === 'new' ? 'Write New Article' : 'Edit Article'}</h3>
          </div>

          <form onSubmit={handleSave} className="stack">
            <div className="grid grid--2">
              <label className="field">
                <span>Article Title *</span>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Grounding Techniques for Sudden Panic Attacks"
                />
              </label>

              <label className="field">
                <span>URL Slug (optional)</span>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="auto-generated from title"
                />
              </label>
            </div>

            <div className="grid grid--2">
              <label className="field">
                <span>Category</span>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Author Byline</span>
                <input
                  type="text"
                  value={formData.authorName}
                  onChange={(e) => setFormData({ ...formData, authorName: e.target.value })}
                  placeholder="Paniquill Editorial Team"
                />
              </label>
            </div>

            {/* Cover Image Upload + URL */}
            <div className="grid grid--2" style={{ alignItems: 'end' }}>
              <div className="field">
                <span>Cover Image</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    value={formData.coverImage}
                    onChange={(e) => setFormData({ ...formData, coverImage: e.target.value })}
                    placeholder="Upload an image or paste URL"
                    style={{ flex: 1 }}
                  />
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleCoverUpload}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                  >
                    {uploadingCover ? 'Uploading…' : 'Upload Cover'}
                  </button>
                </div>
              </div>

              <label className="field">
                <span>Cover Alt Text</span>
                <input
                  type="text"
                  value={formData.coverAlt}
                  onChange={(e) => setFormData({ ...formData, coverAlt: e.target.value })}
                  placeholder="Describe the cover image for accessibility"
                />
              </label>
            </div>

            {formData.coverImage && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 10, background: '#FDF8F4', borderRadius: 10, border: '1px solid #EBE0D6' }}>
                <img
                  src={formData.coverImage}
                  alt={formData.coverAlt || 'Cover preview'}
                  style={{ width: 120, height: 72, objectFit: 'cover', borderRadius: 8 }}
                />
                <div style={{ fontSize: 12.5, color: '#5B6472' }}>
                  <strong>Cover Preview</strong>
                  <div>{formData.coverImage}</div>
                </div>
              </div>
            )}

            <label className="field">
              <span>Short Summary / Excerpt</span>
              <textarea
                rows={2}
                value={formData.excerpt}
                onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                placeholder="A gentle 1–2 sentence preview for listing cards and social sharing."
              />
            </label>

            {/* Rich Content Editor */}
            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span>Article Content *</span>
                <button
                  type="button"
                  onClick={() => setSourceMode((s) => !s)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#D96236',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {sourceMode ? 'Switch to Visual Editor' : 'Switch to HTML Source'}
                </button>
              </div>

              {/* Editor Toolbar */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  padding: '8px 10px',
                  background: '#FDF8F4',
                  border: '1px solid #EBE0D6',
                  borderBottom: 'none',
                  borderRadius: '10px 10px 0 0',
                  alignItems: 'center',
                }}
              >
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('bold')} title="Bold"><strong>B</strong></button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('italic')} title="Italic"><em>I</em></button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('underline')} title="Underline"><u>U</u></button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('formatBlock', 'H2')} title="Heading 2">H2</button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('formatBlock', 'H3')} title="Heading 3">H3</button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('insertUnorderedList')} title="Bullet List">• List</button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('insertOrderedList')} title="Numbered List">1. List</button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('formatBlock', 'BLOCKQUOTE')} title="Quote">“ Quote</button>
                <button type="button" style={toolbarBtnStyle} onClick={insertLink} title="Insert Link">Link</button>
                <input
                  ref={inlineImgRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleInlineImageUpload}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  style={{ ...toolbarBtnStyle, background: '#003366', color: '#fff', borderColor: '#003366' }}
                  disabled={uploadingInline}
                  onClick={() => inlineImgRef.current?.click()}
                >
                  {uploadingInline ? 'Uploading…' : '+ Insert Image'}
                </button>
                <button type="button" style={toolbarBtnStyle} onClick={() => execCmd('removeFormat')} title="Clear Formatting">Tx</button>
              </div>

              {sourceMode ? (
                <textarea
                  rows={14}
                  value={formData.bodyHtml}
                  onChange={(e) => setFormData({ ...formData, bodyHtml: e.target.value })}
                  style={{
                    width: '100%',
                    borderRadius: '0 0 10px 10px',
                    border: '1px solid #EBE0D6',
                    padding: 14,
                    fontFamily: 'monospace',
                    fontSize: 13,
                  }}
                />
              ) : (
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => {
                    if (editorRef.current) {
                      setFormData((prev) => ({ ...prev, bodyHtml: editorRef.current.innerHTML }));
                    }
                  }}
                  style={{
                    minHeight: 320,
                    maxHeight: 560,
                    overflowY: 'auto',
                    padding: 16,
                    background: '#fff',
                    border: '1px solid #EBE0D6',
                    borderRadius: '0 0 10px 10px',
                    fontSize: 15,
                    lineHeight: 1.65,
                    color: '#1f2a44',
                    outline: 'none',
                  }}
                />
              )}
            </div>

            <label className="check" style={{ marginTop: 6 }}>
              <input
                type="checkbox"
                checked={formData.published}
                onChange={(e) => setFormData({ ...formData, published: e.target.checked })}
              />
              <span><strong>Publish Article Immediately</strong> (uncheck to save as draft)</span>
            </label>

            <div className="row" style={{ marginTop: 12 }}>
              <button type="submit" className="btn" disabled={saving}>
                {saving ? 'Saving…' : editing === 'new' ? 'Publish Article' : 'Save Changes'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : (
        <DataTable
          title="All Blog Articles"
          rows={posts}
          columns={columns}
          loading={loading}
          searchKeys={['title', 'slug', 'category', 'authorName']}
          filters={[
            { key: 'category', label: 'Category', options: CATEGORIES },
            { key: 'status', label: 'Status', options: ['published', 'draft'] },
          ]}
          exportFilename="paniquill-blog-articles"
          emptyText='No articles yet. Click "+ Write Article" to create your first post.'
        />
      )}
    </div>
  );
}
