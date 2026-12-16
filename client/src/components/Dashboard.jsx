import { useState, useEffect, useCallback } from 'react';
import { Clipboard, Copy, Check, Sparkles, Upload, Trash2, Search, Leaf } from 'lucide-react';

const LOCAL_HISTORY_KEY = 'watch_ig_seo_history_v2';

function CopyButton({ label, copied, onCopy }) {
  return (
    <button type="button" className="btn-ghost" onClick={onCopy}>
      {copied ? (
        <>
          <Check size={14} /> Copied
        </>
      ) : (
        <>
          <Copy size={14} /> {label}
        </>
      )}
    </button>
  );
}

function Field({ title, icon, action, children }) {
  return (
    <div>
      <div className="field-head">
        <span className="field-title">
          {icon}
          {title}
        </span>
        {action}
      </div>
      {children}
    </div>
  );
}

export default function Dashboard() {
  const [imagePreview, setImagePreview] = useState(null);
  const [imagePayload, setImagePayload] = useState(null);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');

  const saveLocalHistory = (items) => {
    const trimmed = items.slice(0, 15);
    setHistory(trimmed);
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota issues
    }
  };

  const processImageFile = useCallback((file) => {
    setError('');
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1400;
        const scale = Math.min(1, MAX_WIDTH / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setImagePreview(dataUrl);
        setImagePayload({
          base64: dataUrl.split(',')[1],
          mimeType: 'image/jpeg',
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }, []);

  const handlePaste = useCallback(
    (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processImageFile(file);
          }
          break;
        }
      }
    },
    [processImageFile]
  );

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  useEffect(() => {
    const syncHistory = async () => {
      try {
        const res = await fetch('/api/history');
        if (!res.ok) return;
        const serverPosts = await res.json();
        if (Array.isArray(serverPosts) && serverPosts.length > 0) {
          saveLocalHistory(serverPosts);
        }
      } catch {
        // Keep local history when offline or without DB
      }
    };
    syncHistory();
  }, []);

  const handleGenerate = async () => {
    if (!imagePayload) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imagePayload.base64,
          mimeType: imagePayload.mimeType,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate post.');

      setResult(data);
      const nextHistory = [data, ...history.filter((h) => h._id !== data._id)];
      saveLocalHistory(nextHistory);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const clearUpload = () => {
    setImagePreview(null);
    setImagePayload(null);
    setError('');
  };

  const copyText = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const formattedHashtags = (result?.hashtags || [])
    .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`))
    .join(' ');

  const formattedKeywords = (result?.seoKeywords || []).join(', ');

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark" aria-hidden="true">
            <Leaf size={22} />
          </div>
          <div>
            <h1 className="brand-title">Watch IG SEO Generator</h1>
            <p className="brand-sub">
              Upload or paste a watch photo to identify the timepiece and generate Instagram
              captions, SEO keywords &amp; hashtags
            </p>
          </div>
        </div>
      </header>

      <main className="workspace">
        {/* Left column: photo upload and generate */}
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Watch Photo</h2>
            {imagePreview && (
              <button type="button" className="btn-ghost danger" onClick={clearUpload}>
                <Trash2 size={14} /> Clear Photo
              </button>
            )}
          </div>

          <label className="dropzone">
            {imagePreview ? (
              <img src={imagePreview} alt="Uploaded watch preview" className="preview-img" />
            ) : (
              <div className="dropzone-empty">
                <div className="dropzone-icon">
                  <Clipboard size={26} />
                </div>
                <p className="dropzone-title">Paste watch photo (Ctrl+V / Cmd+V)</p>
                <span className="dropzone-hint">
                  <Upload size={14} /> or click to choose an image file
                </span>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => e.target.files?.[0] && processImageFile(e.target.files[0])}
            />
          </label>

          <input
            type="text"
            className="input"
            placeholder="Optional notes (e.g., condition, box & papers, year, price)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {error && <p className="error-text">{error}</p>}

          <button
            type="button"
            className="btn-primary"
            onClick={handleGenerate}
            disabled={!imagePayload || loading}
          >
            <Sparkles size={18} />
            {loading ? 'Analyzing Watch & Generating SEO...' : 'Analyze Watch & Generate Post'}
          </button>
        </section>

        {/* Right column: identification, caption, keywords, hashtags, alt text */}
        <section className="panel">
          {result ? (
            <div className="result">
              <div className="identified">
                <span className="identified-label">Identified Watch</span>
                <h2 className="identified-name">{result.brandModel}</h2>
                <p className="identified-ref">Reference: {result.referenceNumber}</p>
                {result.watchSpecs && <p className="identified-specs">{result.watchSpecs}</p>}
              </div>

              <Field
                title="Instagram SEO Caption"
                action={
                  <CopyButton
                    label="Copy Caption"
                    copied={copiedField === 'caption'}
                    onCopy={() => copyText(result.caption, 'caption')}
                  />
                }
              >
                <textarea
                  className="textarea"
                  readOnly
                  value={result.caption}
                  rows={7}
                />
              </Field>

              <Field
                title={`SEO Keywords (${result.seoKeywords?.length || 0})`}
                icon={<Search size={14} color="var(--leaf-600)" />}
                action={
                  <CopyButton
                    label="Copy Keywords"
                    copied={copiedField === 'keywords'}
                    onCopy={() => copyText(formattedKeywords, 'keywords')}
                  />
                }
              >
                <div className="chips">
                  {(result.seoKeywords || []).map((kw, idx) => (
                    <span key={`${kw}-${idx}`} className="chip">
                      {kw}
                    </span>
                  ))}
                </div>
              </Field>

              <Field
                title={`Hashtags (${result.hashtags?.length || 0})`}
                action={
                  <CopyButton
                    label="Copy Hashtags"
                    copied={copiedField === 'tags'}
                    onCopy={() => copyText(formattedHashtags, 'tags')}
                  />
                }
              >
                <div className="tags-box">{formattedHashtags}</div>
              </Field>

              {result.altText && (
                <Field
                  title="Instagram Alt Text"
                  action={
                    <CopyButton
                      label="Copy Alt Text"
                      copied={copiedField === 'alt'}
                      onCopy={() => copyText(result.altText, 'alt')}
                    />
                  }
                >
                  <p className="alt-box">{result.altText}</p>
                </Field>
              )}
            </div>
          ) : (
            <div className="empty-state">
              <div>
                Upload or paste a watch photo on the left and click{' '}
                <strong>Analyze Watch &amp; Generate Post</strong> to identify the watch and
                generate your caption, SEO keywords, and hashtags.
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Recent generations */}
      {history.length > 0 && (
        <section className="history">
          <h3 className="history-title">Recent Analyzed Watches</h3>
          <div className="history-track">
            {history.map((item, idx) => {
              const isActive = result && (result._id === item._id);
              return (
                <button
                  key={item._id || idx}
                  type="button"
                  className={`history-item${isActive ? ' active' : ''}`}
                  onClick={() => setResult(item)}
                >
                  <div className="history-name">{item.brandModel}</div>
                  <div className="history-sub">{item.referenceNumber || 'Watch Post'}</div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
