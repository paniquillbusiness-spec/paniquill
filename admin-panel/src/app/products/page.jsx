'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

function buildCode(text, maxLen = 4) {
  const words = String(text || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'ITEM';
  if (words.length === 1) return words[0].slice(0, maxLen);
  const acr = words.map((w) => w[0]).join('').slice(0, maxLen);
  return acr.length >= 2 ? acr : words[0].slice(0, maxLen);
}

function previewProductSku(name) {
  if (!String(name || '').trim()) return '';
  return `PQ-${buildCode(name, 4)}-01`;
}

function previewVariantSku(baseSku, productName, variantTitle, index) {
  const base = (baseSku || previewProductSku(productName) || 'PQ-ITEM')
    .toUpperCase()
    .replace(/[^A-Z0-9-_]/g, '');
  const code = buildCode(variantTitle || `V${index + 1}`, 4);
  return `${base}-${code}`;
}

const CATEGORIES = ['Journal', 'Care Box', 'Bundle', 'Accessory'];

const BLANK_PRODUCT = {
  name: '',
  slug: '',
  category: 'Journal',
  tagline: '',
  description: '',
  highlightsText: '',
  priceRupees: '',
  mrpRupees: '',
  stock: 10,
  sku: '',
  skuManual: false,
  hsn: '4820',
  weightGrams: 350,
  gstPercent: 18,
  images: [],
  videos: [],
  active: true,
  variants: [],
};

function isDirectVideo(url = '') {
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(url) || url.startsWith('/uploads/');
}

export default function AdminProductsPage() {
  const { token } = useAdminAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | productId
  const [formData, setFormData] = useState(BLANK_PRODUCT);
  const [saving, setSaving] = useState(false);
  const [imgUrlInput, setImgUrlInput] = useState('');
  const [vidUrlInput, setVidUrlInput] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(''); // '' | 'image' | 'video' | 'var-<idx>'

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (token) fetchProducts();
  }, [token]);

  async function fetchProducts() {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/products/admin/all?limit=150', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load products'));
      const data = await res.json();
      setProducts(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleOpenCreate() {
    setEditing('new');
    setFormData({ ...BLANK_PRODUCT, images: [], videos: [], variants: [] });
    setImgUrlInput('');
    setVidUrlInput('');
    setError('');
    setMessage('');
  }

  function handleOpenEdit(product) {
    setEditing(product.id);
    const existingVariants = Array.isArray(product.variants)
      ? product.variants.map((v) => ({
        id: v.id,
        title: v.title || '',
        sku: v.sku || '',
        skuManual: Boolean(v.sku),
        priceRupees: v.pricePaise != null ? String(v.pricePaise / 100) : '',
        mrpRupees: v.mrpPaise ? String(v.mrpPaise / 100) : '',
        stock: v.stock ?? 0,
        weightGrams: v.weightGrams ?? product.weightGrams ?? 350,
        imageUrl: v.imageUrl || '',
        active: v.active !== false,
      }))
      : [];

    setFormData({
      id: product.id,
      name: product.name || '',
      slug: product.slug || '',
      category: product.category || 'Journal',
      tagline: product.tagline || '',
      description: product.description || '',
      highlightsText: Array.isArray(product.highlights) ? product.highlights.join('\n') : '',
      priceRupees: product.pricePaise != null ? String(product.pricePaise / 100) : '',
      mrpRupees: product.mrpPaise ? String(product.mrpPaise / 100) : '',
      stock: product.stock ?? 0,
      sku: product.sku || '',
      skuManual: Boolean(product.sku),
      hsn: product.hsn || '4820',
      weightGrams: product.weightGrams ?? product.weight ?? 350,
      gstPercent: product.gstPercent ?? 18,
      images: Array.isArray(product.images) ? product.images.filter(Boolean) : [],
      videos: Array.isArray(product.videos) ? product.videos.filter(Boolean) : [],
      active: Boolean(product.active),
      variants: existingVariants,
    });
    setImgUrlInput('');
    setVidUrlInput('');
    setError('');
    setMessage('');
  }

  async function handleFileUpload(files, target) {
    if (!files || !files.length) return;
    setUploadingMedia(target);
    setError('');
    try {
      const uploadedUrls = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const folder = target === 'video' ? 'products/videos' : 'products/images';
        const res = await fetch(`/api/uploads?folder=${encodeURIComponent(folder)}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        if (!res.ok) throw new Error(await parseApiError(res, `Failed to upload ${file.name}`));
        const data = await res.json();
        if (data.url) uploadedUrls.push(data.url);
      }
      if (uploadedUrls.length) {
        setFormData((prev) => ({
          ...prev,
          [target === 'video' ? 'videos' : 'images']: [
            ...(prev[target === 'video' ? 'videos' : 'images'] || []),
            ...uploadedUrls,
          ],
        }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingMedia('');
    }
  }

  function addMediaUrl(target) {
    const raw = (target === 'video' ? vidUrlInput : imgUrlInput).trim();
    if (!raw) return;
    if (!/^(https?:\/\/|\/)/i.test(raw)) {
      setError('Media link must start with https://, http://, or /');
      return;
    }
    const key = target === 'video' ? 'videos' : 'images';
    setFormData((prev) => ({
      ...prev,
      [key]: prev[key].includes(raw) ? prev[key] : [...prev[key], raw],
    }));
    if (target === 'video') setVidUrlInput('');
    else setImgUrlInput('');
  }

  function removeMedia(target, idx) {
    const key = target === 'video' ? 'videos' : 'images';
    setFormData((prev) => ({ ...prev, [key]: prev[key].filter((_, i) => i !== idx) }));
  }

  function setCoverImage(idx) {
    setFormData((prev) => {
      if (idx <= 0 || idx >= prev.images.length) return prev;
      const next = [...prev.images];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      return { ...prev, images: next };
    });
  }

  function updateProductName(name) {
    setFormData((prev) => {
      const nextSku = prev.skuManual ? prev.sku : previewProductSku(name);
      const nextVariants = prev.variants.map((v, idx) =>
        v.skuManual ? v : { ...v, sku: previewVariantSku(nextSku, name, v.title, idx) }
      );
      return { ...prev, name, sku: nextSku, variants: nextVariants };
    });
  }

  function updateProductSku(sku, manual = true) {
    const clean = sku.toUpperCase().replace(/[^A-Z0-9-_]/g, '');
    setFormData((prev) => {
      const nextVariants = prev.variants.map((v, idx) =>
        v.skuManual ? v : { ...v, sku: previewVariantSku(clean, prev.name, v.title, idx) }
      );
      return { ...prev, sku: clean, skuManual: manual, variants: nextVariants };
    });
  }

  async function handleVariantImageUpload(idx, files) {
    const file = files && files[0];
    if (!file) return;
    setUploadingMedia(`var-${idx}`);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?folder=products%2Fvariants', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error(await parseApiError(res, `Failed to upload ${file.name}`));
      const data = await res.json();
      if (data.url) updateVariant(idx, { imageUrl: data.url });
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingMedia('');
    }
  }

  function addVariant() {
    setFormData((prev) => {
      const idx = prev.variants.length;
      const newVar = {
        title: '',
        sku: previewVariantSku(prev.sku, prev.name, '', idx),
        skuManual: false,
        priceRupees: prev.priceRupees || '',
        mrpRupees: prev.mrpRupees || '',
        stock: 10,
        weightGrams: prev.weightGrams || 350,
        imageUrl: '',
        active: true,
      };
      return { ...prev, variants: [...prev.variants, newVar] };
    });
  }

  function updateVariant(idx, patch) {
    setFormData((prev) => {
      const next = prev.variants.map((v, i) => {
        if (i !== idx) return v;
        const merged = { ...v, ...patch };
        if ('title' in patch && !merged.skuManual) {
          merged.sku = previewVariantSku(prev.sku, prev.name, merged.title, i);
        }
        return merged;
      });
      return { ...prev, variants: next };
    });
  }

  function removeVariant(idx) {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== idx),
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');

    const priceNum = parseFloat(formData.priceRupees);
    if (!formData.name.trim() || Number.isNaN(priceNum) || priceNum < 0) {
      setError('Please enter a valid Product Title and Selling Price.');
      return;
    }

    for (let i = 0; i < formData.variants.length; i++) {
      const v = formData.variants[i];
      if (!v.title.trim()) {
        setError(`Variant #${i + 1} needs a Variant Title (e.g. Hardcover, Pack of 2).`);
        return;
      }
      const vp = parseFloat(v.priceRupees);
      if (Number.isNaN(vp) || vp < 0) {
        setError(`Variant "${v.title}" needs a valid Selling Price.`);
        return;
      }
    }

    setSaving(true);
    const pricePaise = Math.round(priceNum * 100);
    const mrpPaise = Math.round((parseFloat(formData.mrpRupees) || 0) * 100);
    const imgList = Array.isArray(formData.images) ? formData.images.filter(Boolean) : [];
    const vidList = Array.isArray(formData.videos) ? formData.videos.filter(Boolean) : [];
    const highlights = formData.highlightsText
      ? formData.highlightsText.split('\n').map((s) => s.trim()).filter(Boolean)
      : [];

    const variantsPayload = formData.variants.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      title: v.title.trim(),
      sku: v.sku.trim() || undefined,
      pricePaise: Math.round((parseFloat(v.priceRupees) || 0) * 100),
      mrpPaise: Math.round((parseFloat(v.mrpRupees) || 0) * 100),
      stock: Math.max(0, parseInt(v.stock, 10) || 0),
      weightGrams: Math.max(1, parseInt(v.weightGrams, 10) || parseInt(formData.weightGrams, 10) || 350),
      imageUrl: (v.imageUrl || '').trim() || null,
      active: v.active !== false,
    }));

    const payload = {
      name: formData.name.trim(),
      slug: formData.slug.trim() || undefined,
      category: formData.category || 'Journal',
      tagline: formData.tagline.trim(),
      description: formData.description.trim(),
      highlights,
      pricePaise,
      mrpPaise,
      stock: variantsPayload.length
        ? variantsPayload.reduce((s, v) => s + v.stock, 0)
        : Math.max(0, parseInt(formData.stock, 10) || 0),
      sku: formData.sku.trim() || undefined,
      hsn: formData.hsn.trim() || undefined,
      weightGrams: Math.max(0, parseInt(formData.weightGrams, 10) || 350),
      gstPercent: Math.max(0, parseInt(formData.gstPercent, 10) || 0),
      images: imgList,
      videos: vidList,
      active: formData.active,
      variants: variantsPayload,
    };

    try {
      const isNew = editing === 'new';
      const url = isNew ? '/api/products' : `/api/products/${editing}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save product'));

      setMessage(isNew ? 'Product created successfully!' : 'Product updated successfully!');
      setEditing(null);
      await fetchProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Are you sure you want to delete "${name}"? This action cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to delete product'));
      setMessage(`Deleted "${name}"`);
      await fetchProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleActive(p) {
    try {
      const res = await fetch(`/api/products/${p.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !p.active }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to toggle status'));
      await fetchProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  const totalVariantStock = formData.variants.reduce((s, v) => s + (parseInt(v.stock, 10) || 0), 0);

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Products &amp; Inventory</h2>
          <p className="muted">Manage storefront products, variants, auto-generated SKUs, stock, and GST.</p>
        </div>
        {!editing && (
          <button type="button" className="btn btn--sm" onClick={handleOpenCreate}>
            + Add Product
          </button>
        )}
      </div>

      {message && <div className="alert-ok" style={{ marginBottom: 14 }}>{message}</div>}
      {error && <div className="alert-error" role="alert" style={{ marginBottom: 14 }}><span>{error}</span></div>}

      {editing ? (
        <div className="card card--white stack" style={{ maxWidth: 960, padding: 26, margin: '0 auto 40px' }}>
          <button type="button" className="back" onClick={() => setEditing(null)}>
            ← Back to products list
          </button>
          <h3>{editing === 'new' ? 'Create New Product' : 'Edit Product'}</h3>

          <form onSubmit={handleSave} className="stack">
            <div className="grid grid--3">
              <label className="field">
                <span>Product Title *</span>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => updateProductName(e.target.value)}
                  placeholder="e.g. Anxiety Management Journal"
                />
              </label>

              <label className="field">
                <span>Category</span>
                <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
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

            <label className="field">
              <span>Tagline / Subheading</span>
              <input
                type="text"
                value={formData.tagline}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                placeholder="e.g. Turning Panic into Pages"
              />
            </label>

            <div className="grid grid--2">
              <label className="field">
                <span>Description</span>
                <textarea
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Full product details, paper quality, format, etc."
                />
              </label>

              <label className="field">
                <span>What&apos;s Inside / Highlights (one per line)</span>
                <textarea
                  rows={4}
                  value={formData.highlightsText}
                  onChange={(e) => setFormData({ ...formData, highlightsText: e.target.value })}
                  placeholder={"Daily Prompts\nAnxiety Worksheets\nMindfulness Exercises\nReflection Pages"}
                />
              </label>
            </div>

            <div className="grid grid--4">
              <label className="field">
                <span>Selling Price (₹) *</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formData.priceRupees}
                  onChange={(e) => setFormData({ ...formData, priceRupees: e.target.value })}
                  placeholder="1700"
                />
              </label>

              <label className="field">
                <span>MRP / List Price (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.mrpRupees}
                  onChange={(e) => setFormData({ ...formData, mrpRupees: e.target.value })}
                  placeholder="2500"
                />
              </label>

              <label className="field">
                <span>{formData.variants.length ? 'Total Stock (from variants)' : 'Current Stock *'}</span>
                <input
                  type="number"
                  min="0"
                  required={!formData.variants.length}
                  disabled={formData.variants.length > 0}
                  value={formData.variants.length ? totalVariantStock : formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  placeholder="25"
                />
              </label>

              <label className="field">
                <span>GST (%)</span>
                <input
                  type="number"
                  min="0"
                  max="28"
                  value={formData.gstPercent}
                  onChange={(e) => setFormData({ ...formData, gstPercent: e.target.value })}
                  placeholder="18"
                />
              </label>
            </div>

            <div className="grid grid--3">
              <label className="field">
                <span>Product SKU (auto-generated)</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => updateProductSku(e.target.value, true)}
                    placeholder="Auto: PQ-AMJ-01"
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    onClick={() => updateProductSku(previewProductSku(formData.name), false)}
                    title="Auto-generate SKU from product title"
                  >
                    Auto
                  </button>
                </div>
              </label>

              <label className="field">
                <span>HSN Code</span>
                <input
                  type="text"
                  value={formData.hsn}
                  onChange={(e) => setFormData({ ...formData, hsn: e.target.value })}
                  placeholder="4820"
                />
              </label>

              <label className="field">
                <span>Weight (grams)</span>
                <input
                  type="number"
                  min="0"
                  value={formData.weightGrams}
                  onChange={(e) => setFormData({ ...formData, weightGrams: e.target.value })}
                  placeholder="350"
                />
              </label>
            </div>

            {/* Product Media: Images & Videos (Upload or Paste Link) */}
            <div className="var-box">
              <div className="var-head">
                <div>
                  <h4 style={{ margin: 0, color: '#003366' }}>Product Images ({formData.images.length})</h4>
                  <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.78rem' }}>
                    Upload JPG / PNG / WebP files or paste an image link. First image is the store cover.
                  </p>
                </div>
                <label className="btn btn--sm btn--ghost" style={{ cursor: 'pointer', margin: 0 }}>
                  {uploadingMedia === 'image' ? 'Uploading…' : '↑ Upload Images'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={Boolean(uploadingMedia)}
                    style={{ display: 'none' }}
                    onChange={(e) => { handleFileUpload(e.target.files, 'image'); e.target.value = ''; }}
                  />
                </label>
              </div>

              <div className="media-link-row">
                <input
                  type="text"
                  value={imgUrlInput}
                  onChange={(e) => setImgUrlInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMediaUrl('image'); } }}
                  placeholder="Or paste an image URL (https://… or /images/…)"
                />
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => addMediaUrl('image')}>
                  + Add Link
                </button>
              </div>

              {formData.images.length > 0 && (
                <div className="media-grid">
                  {formData.images.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="media-card">
                      <img src={url} alt={`Product image ${idx + 1}`} className="media-thumb" />
                      <div className="media-actions">
                        {idx === 0 ? (
                          <span className="cover-badge">Cover</span>
                        ) : (
                          <button type="button" className="mini-btn" onClick={() => setCoverImage(idx)}>Set cover</button>
                        )}
                        <button type="button" className="mini-btn danger" onClick={() => removeMedia('image', idx)} title="Remove">×</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="var-box">
              <div className="var-head">
                <div>
                  <h4 style={{ margin: 0, color: '#003366' }}>Product Videos ({formData.videos.length})</h4>
                  <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.78rem' }}>
                    Upload MP4 / WebM / MOV (up to 25 MB) or paste a YouTube / Vimeo / video link.
                  </p>
                </div>
                <label className="btn btn--sm btn--ghost" style={{ cursor: 'pointer', margin: 0 }}>
                  {uploadingMedia === 'video' ? 'Uploading…' : '↑ Upload Video'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={Boolean(uploadingMedia)}
                    style={{ display: 'none' }}
                    onChange={(e) => { handleFileUpload(e.target.files, 'video'); e.target.value = ''; }}
                  />
                </label>
              </div>

              <div className="media-link-row">
                <input
                  type="text"
                  value={vidUrlInput}
                  onChange={(e) => setVidUrlInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMediaUrl('video'); } }}
                  placeholder="Or paste a video URL (https://youtube.com/… or .mp4 link)"
                />
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => addMediaUrl('video')}>
                  + Add Link
                </button>
              </div>

              {formData.videos.length > 0 && (
                <div className="media-grid">
                  {formData.videos.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="media-card video-card">
                      {isDirectVideo(url) ? (
                        <video src={url} controls muted className="media-thumb" />
                      ) : (
                        <div className="video-link-box">
                          <span>▶ Video Link</span>
                          <a href={url} target="_blank" rel="noopener noreferrer">{url}</a>
                        </div>
                      )}
                      <div className="media-actions">
                        <span className="muted" style={{ fontSize: '0.7rem' }}>Video {idx + 1}</span>
                        <button type="button" className="mini-btn danger" onClick={() => removeMedia('video', idx)} title="Remove">×</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Variants Section with Auto-Generated Variant SKUs */}
            <div className="var-box">
              <div className="var-head">
                <div>
                  <h4 style={{ margin: 0, color: '#003366' }}>Product Variants ({formData.variants.length})</h4>
                  <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.78rem' }}>
                    Optional — add sizes, covers, or packs. Each variant auto-generates its own SKU from the product SKU.
                  </p>
                </div>
                <button type="button" className="btn btn--sm btn--ghost" onClick={addVariant}>
                  + Add Variant
                </button>
              </div>

              {formData.variants.length > 0 && (
                <div className="var-list">
                  {formData.variants.map((v, idx) => (
                    <div key={v.id || `v-${idx}`} className="var-card">
                      <div className="var-row">
                        <label className="field">
                          <span>Variant Title *</span>
                          <input
                            type="text"
                            required
                            value={v.title}
                            onChange={(e) => updateVariant(idx, { title: e.target.value })}
                            placeholder="e.g. Hardcover - Blush"
                          />
                        </label>
                        <label className="field">
                          <span>Variant SKU (auto)</span>
                          <input
                            type="text"
                            value={v.sku}
                            onChange={(e) => updateVariant(idx, { sku: e.target.value.toUpperCase().replace(/[^A-Z0-9-_]/g, ''), skuManual: true })}
                            placeholder="Auto-generated"
                          />
                        </label>
                        <label className="field">
                          <span>Price (₹) *</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={v.priceRupees}
                            onChange={(e) => updateVariant(idx, { priceRupees: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          <span>MRP (₹)</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={v.mrpRupees}
                            onChange={(e) => updateVariant(idx, { mrpRupees: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          <span>Stock</span>
                          <input
                            type="number"
                            min="0"
                            value={v.stock}
                            onChange={(e) => updateVariant(idx, { stock: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          <span>Weight (g)</span>
                          <input
                            type="number"
                            min="1"
                            value={v.weightGrams}
                            onChange={(e) => updateVariant(idx, { weightGrams: e.target.value })}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          style={{ alignSelf: 'end', marginBottom: 2 }}
                          onClick={() => removeVariant(idx)}
                          title="Remove variant"
                        >
                          ×
                        </button>
                      </div>
                      <div className="var-img-row">
                        {v.imageUrl ? (
                          <img src={v.imageUrl} alt={v.title || `Variant ${idx + 1}`} className="var-thumb" />
                        ) : (
                          <div className="var-thumb var-thumb--empty">IMG</div>
                        )}
                        <input
                          type="text"
                          value={v.imageUrl || ''}
                          onChange={(e) => updateVariant(idx, { imageUrl: e.target.value })}
                          placeholder="Variant image URL (https://… or /images/…) or upload →"
                        />
                        <label className="btn btn--sm btn--ghost" style={{ cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                          {uploadingMedia === `var-${idx}` ? 'Uploading…' : '↑ Upload'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={Boolean(uploadingMedia)}
                            style={{ display: 'none' }}
                            onChange={(e) => { handleVariantImageUpload(idx, e.target.files); e.target.value = ''; }}
                          />
                        </label>
                        {v.imageUrl && (
                          <button type="button" className="mini-btn danger" onClick={() => updateVariant(idx, { imageUrl: '' })} title="Clear image">
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="check" style={{ marginTop: 6 }}>
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
              />
              <span><strong>Active &amp; Listed on Store</strong> (uncheck to hide from public catalog)</span>
            </label>

            <div className="row" style={{ marginTop: 12 }}>
              <button type="submit" className="btn" disabled={saving}>
                {saving ? 'Saving…' : editing === 'new' ? 'Create Product' : 'Save Changes'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : (
        <DataTable
          title="Catalog Products"
          rows={products}
          loading={loading}
          exportFilename="paniquill-products"
          searchPlaceholder="Search product title, SKU, slug, or variant SKU…"
          emptyText='No products yet. Click "+ Add Product" to create one.'
          filters={[
            { key: 'category', label: 'Category', options: CATEGORIES },
            { key: 'status', label: 'Status', accessor: (p) => (p.active ? 'Active' : 'Draft'), options: ['Active', 'Draft'] },
          ]}
          columns={[
            {
              key: 'name',
              label: 'Product',
              accessor: (p) => `${p.name} ${p.slug} ${(p.variants || []).map((v) => v.sku).join(' ')}`,
              render: (p) => {
                const primaryImg = Array.isArray(p.images) ? p.images[0] : null;
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {primaryImg ? (
                      <img src={primaryImg} alt={p.name} style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                    ) : (
                      <div style={{ width: 42, height: 42, background: 'var(--peach)', borderRadius: 8, display: 'grid', placeItems: 'center' }}>📦</div>
                    )}
                    <div>
                      <strong style={{ color: '#003366' }}>{p.name}</strong>
                      <div className="muted" style={{ fontSize: '0.75rem' }}>/{p.slug} · {p.category || 'Journal'}</div>
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'sku',
              label: 'SKU / Variants',
              accessor: (p) => [p.sku, ...(p.variants || []).map((v) => v.sku)].filter(Boolean).join(', '),
              render: (p) => (
                <div>
                  <strong style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{p.sku || '—'}</strong>
                  {p.hsn && <div className="muted" style={{ fontSize: '0.73rem' }}>HSN: {p.hsn}</div>}
                  {(p.variants?.length || 0) > 0 && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--terracotta)', fontWeight: 500 }}>
                      {p.variants.length} variant{p.variants.length > 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'pricePaise',
              label: 'Price / MRP',
              sortValue: (p) => p.pricePaise,
              accessor: (p) => `₹${(p.pricePaise / 100).toFixed(2)}`,
              render: (p) => (
                <div style={{ whiteSpace: 'nowrap' }}>
                  <strong>₹{(p.pricePaise / 100).toFixed(2)}</strong>
                  {p.mrpPaise > p.pricePaise && (
                    <div className="muted" style={{ fontSize: '0.75rem', textDecoration: 'line-through' }}>
                      ₹{(p.mrpPaise / 100).toFixed(2)}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'stock',
              label: 'Stock',
              sortValue: (p) => p.stock,
              accessor: (p) => `${p.stock} units`,
              render: (p) => {
                const low = p.stock <= 5;
                return (
                  <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: '0.76rem', fontWeight: 600, whiteSpace: 'nowrap', background: low ? '#fee2e2' : '#f1f5f9', color: low ? '#b91c1c' : '#003366' }}>
                    {p.stock} units
                  </span>
                );
              },
            },
            {
              key: 'active',
              label: 'Status',
              accessor: (p) => (p.active ? 'Active' : 'Draft'),
              render: (p) => (
                <button
                  type="button"
                  onClick={() => handleToggleActive(p)}
                  style={{
                    padding: '4px 10px', borderRadius: 999, border: 0, cursor: 'pointer', fontWeight: 600, fontSize: '0.76rem', whiteSpace: 'nowrap',
                    background: p.active ? '#dcf2e4' : '#e2e8f0', color: p.active ? '#1d6e42' : '#475569',
                  }}
                >
                  {p.active ? '● Active' : '○ Draft'}
                </button>
              ),
            },
            {
              key: 'actions',
              label: 'Actions',
              sortable: false,
              exportable: false,
              render: (p) => (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => handleOpenEdit(p)}>Edit</button>
                  <button type="button" className="btn btn--sm btn--danger" onClick={() => handleDelete(p.id, p.name)}>Delete</button>
                </div>
              ),
            },
          ]}
        />
      )}

      <style jsx>{`
        .var-box {
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 16px;
          background: var(--canvas);
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .var-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .var-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .var-card {
          background: #fff;
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .var-row {
          display: grid;
          grid-template-columns: 1.5fr 1.2fr 0.8fr 0.8fr 0.65fr 0.75fr auto;
          gap: 8px;
          align-items: end;
        }
        .var-img-row {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-top: 8px;
          border-top: 1px dashed var(--border);
        }
        .var-img-row input { flex: 1; min-width: 0; font-size: 0.82rem; }
        .var-thumb {
          width: 40px;
          height: 40px;
          border-radius: 8px;
          object-fit: cover;
          border: 1px solid var(--border);
          flex-shrink: 0;
          background: #f5ece5;
        }
        .var-thumb--empty {
          display: grid;
          place-items: center;
          font-size: 0.65rem;
          font-weight: 600;
          color: var(--muted);
        }
        @media (max-width: 900px) {
          .var-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .var-img-row { flex-wrap: wrap; }
        }
        .media-link-row {
          display: flex;
          gap: 8px;
          align-items: center;
        }
        .media-link-row input {
          flex: 1;
          min-width: 0;
        }
        .media-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
          gap: 10px;
        }
        .media-card {
          background: #fff;
          border: 1px solid var(--border);
          border-radius: 10px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .video-card { grid-column: span 1; }
        .media-thumb {
          width: 100%;
          height: 112px;
          object-fit: cover;
          background: #f5ece5;
          display: block;
        }
        .video-link-box {
          height: 112px;
          padding: 10px;
          background: #f5ece5;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 4px;
          font-size: 0.75rem;
          color: #003366;
        }
        .video-link-box a {
          color: var(--terracotta);
          word-break: break-all;
          overflow: hidden;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
        }
        .media-actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 8px;
          border-top: 1px solid #f2eae2;
        }
        .cover-badge {
          background: #003366;
          color: #fff;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 2px 7px;
          border-radius: 999px;
        }
        .mini-btn {
          border: 1px solid var(--border);
          background: #fff;
          color: #003366;
          font-size: 0.7rem;
          font-weight: 600;
          padding: 2px 7px;
          border-radius: 6px;
          cursor: pointer;
        }
        .mini-btn:hover { background: var(--peach); }
        .mini-btn.danger { color: #b91c1c; border-color: #f2c4be; }
        .mini-btn.danger:hover { background: #fdecea; }
      `}</style>
    </div>
  );
}
