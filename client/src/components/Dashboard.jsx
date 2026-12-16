import { useState, useEffect, useCallback } from 'react';
import { Clipboard, Copy, Check, Sparkles, Upload, Trash2, Search } from 'lucide-react';

const LOCAL_HISTORY_KEY = 'watch_ig_seo_history_v2';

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
    <div
      style={{
        minHeight: '100vh',
        background: '#0b0f19',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        padding: '1.5rem',
      }}
    >
      <header
        style={{
          maxWidth: '1140px',
          margin: '0 auto 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          borderBottom: '1px solid #1f2937',
          paddingBottom: '1rem',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700 }}>
            Watch IG SEO Generator
          </h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#94a3b8' }}>
            Upload or paste a watch photo to identify the timepiece and generate Instagram captions, SEO keywords & hashtags
          </p>
        </div>
      </header>

      <main
        style={{
          maxWidth: '1140px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '2rem',
          alignItems: 'start',
        }}
      >
        {/* Left Column: Image Upload / Paste */}
        <section
          style={{
            background: '#111827',
            padding: '1.5rem',
            borderRadius: '12px',
            border: '1px solid #1f2937',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.75rem',
            }}
          >
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#cbd5e1' }}>
              Watch Photo
            </span>
            {imagePreview && (
              <button
                type="button"
                onClick={clearUpload}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  color: '#f87171',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                }}
              >
                <Trash2 size={14} /> Clear Photo
              </button>
            )}
          </div>

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '290px',
              border: '2px dashed #374151',
              borderRadius: '10px',
              cursor: 'pointer',
              overflow: 'hidden',
              background: '#0f172a',
              marginBottom: '1rem',
            }}
          >
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="Uploaded watch preview"
                style={{ maxHeight: '340px', width: '100%', objectFit: 'contain' }}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#9ca3af' }}>
                <Clipboard size={36} style={{ marginBottom: '0.75rem', color: '#60a5fa' }} />
                <p style={{ margin: '0 0 0.5rem', fontWeight: 600, color: '#e2e8f0' }}>
                  Paste watch photo (Ctrl+V / Cmd+V)
                </p>
                <span
                  style={{
                    fontSize: '0.85rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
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
            placeholder="Optional notes (e.g., condition, box & papers, year, price)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{
              width: '100%',
              padding: '0.75rem',
              marginBottom: '1rem',
              borderRadius: '8px',
              border: '1px solid #374151',
              background: '#1f2937',
              color: '#fff',
              boxSizing: 'border-box',
              fontSize: '0.9rem',
            }}
          />

          {error && (
            <p style={{ color: '#f87171', fontSize: '0.85rem', marginTop: 0, marginBottom: '1rem' }}>
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={!imagePayload || loading}
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: '8px',
              border: 'none',
              background: !imagePayload || loading ? '#1e3a8a' : '#2563eb',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: !imagePayload || loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Sparkles size={18} />
            {loading ? 'Analyzing Watch & Generating SEO...' : 'Analyze Watch & Generate Post'}
          </button>
        </section>

        {/* Right Column: Identification, Caption, SEO Keywords, Hashtags & Alt Text */}
        <section
          style={{
            background: '#111827',
            padding: '1.5rem',
            borderRadius: '12px',
            border: '1px solid #1f2937',
          }}
        >
          {result ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div
                style={{
                  padding: '0.9rem 1rem',
                  borderRadius: '10px',
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                }}
              >
                <span
                  style={{
                    fontSize: '0.72rem',
                    textTransform: 'uppercase',
                    color: '#60a5fa',
                    letterSpacing: '0.06em',
                    fontWeight: 700,
                  }}
                >
                  Identified Watch
                </span>
                <h2 style={{ margin: '0.25rem 0 0', fontSize: '1.2rem' }}>{result.brandModel}</h2>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#94a3b8' }}>
                  Reference: {result.referenceNumber}
                </p>
                {result.watchSpecs && (
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.84rem', color: '#cbd5e1' }}>
                    {result.watchSpecs}
                  </p>
                )}
              </div>

              {/* Instagram Caption */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.4rem',
                  }}
                >
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#cbd5e1' }}>
                    Instagram SEO Caption
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(result.caption, 'caption')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#60a5fa',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                    }}
                  >
                    {copiedField === 'caption' ? (
                      <>
                        <Check size={14} /> Copied
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> Copy Caption
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={result.caption}
                  rows={7}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #374151',
                    background: '#0f172a',
                    color: '#f1f5f9',
                    fontFamily: 'inherit',
                    lineHeight: 1.55,
                    boxSizing: 'border-box',
                    fontSize: '0.9rem',
                  }}
                />
              </div>

              {/* SEO Keywords */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.4rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: '#cbd5e1',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Search size={14} color="#60a5fa" /> SEO Keywords ({result.seoKeywords?.length || 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(formattedKeywords, 'keywords')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#60a5fa',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                    }}
                  >
                    {copiedField === 'keywords' ? (
                      <>
                        <Check size={14} /> Copied
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> Copy Keywords
                      </>
                    )}
                  </button>
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #374151',
                    background: '#0f172a',
                  }}
                >
                  {(result.seoKeywords || []).map((kw, idx) => (
                    <span
                      key={`${kw}-${idx}`}
                      style={{
                        fontSize: '0.78rem',
                        padding: '0.28rem 0.6rem',
                        borderRadius: '999px',
                        background: '#1e293b',
                        color: '#e2e8f0',
                        border: '1px solid #334155',
                      }}
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              {/* Hashtags */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.4rem',
                  }}
                >
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#cbd5e1' }}>
                    Hashtags ({result.hashtags?.length || 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(formattedHashtags, 'tags')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#60a5fa',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                    }}
                  >
                    {copiedField === 'tags' ? (
                      <>
                        <Check size={14} /> Copied
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> Copy Hashtags
                      </>
                    )}
                  </button>
                </div>
                <div
                  style={{
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #374151',
                    background: '#0f172a',
                    fontSize: '0.85rem',
                    color: '#93c5fd',
                    lineHeight: 1.6,
                  }}
                >
                  {formattedHashtags}
                </div>
              </div>

              {/* Instagram Alt Text */}
              {result.altText && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: '0.4rem',
                    }}
                  >
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#cbd5e1' }}>
                      Instagram Alt Text
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(result.altText, 'alt')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#60a5fa',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.8rem',
                      }}
                    >
                      {copiedField === 'alt' ? (
                        <>
                          <Check size={14} /> Copied
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> Copy Alt Text
                        </>
                      )}
                    </button>
                  </div>
                  <p
                    style={{
                      margin: 0,
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #374151',
                      background: '#0f172a',
                      fontSize: '0.85rem',
                      color: '#cbd5e1',
                      lineHeight: 1.5,
                    }}
                  >
                    {result.altText}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div
              style={{
                minHeight: '340px',
                display: 'grid',
                placeItems: 'center',
                color: '#64748b',
                textAlign: 'center',
                padding: '2rem',
              }}
            >
              Upload or paste a watch photo on the left and click{' '}
              <strong style={{ color: '#94a3b8' }}>Analyze Watch & Generate Post</strong> to identify
              the watch and generate your caption, SEO keywords, and hashtags.
            </div>
          )}
        </section>
      </main>

      {/* Recent Generations History */}
      {history.length > 0 && (
        <section style={{ maxWidth: '1140px', margin: '2rem auto 0' }}>
          <h3 style={{ fontSize: '1rem', color: '#9ca3af', marginBottom: '0.75rem' }}>
            Recent Analyzed Watches
          </h3>
          <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
            {history.map((item, idx) => (
              <button
                key={item._id || idx}
                type="button"
                onClick={() => setResult(item)}
                style={{
                  flexShrink: 0,
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  border: '1px solid #1f2937',
                  background: '#111827',
                  color: '#e2e8f0',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{item.brandModel}</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  {item.referenceNumber || 'Watch Post'}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
