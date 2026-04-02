import React, { useState, useEffect, useMemo } from 'react';

const MOOD_COLORS: Record<string, string> = {
  Happy: '#34d399',
  Sad: '#818cf8',
  Anxious: '#fbbf24',
  Angry: '#f87171',
  Calm: '#22d3ee',
};
const DEFAULT_COLOR = '#94a3b8';
type FilterRange = '7d' | '14d' | '30d';

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export default function Moods({ user }: { user: any }) {
  const [moods, setMoods] = useState<any[]>([]);
  const [moodTypes, setMoodTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState<FilterRange>('7d');
  const [formData, setFormData] = useState({
    mood_id: '', intensity_level: 5, notes: ''
  });

  useEffect(() => { fetchData(); }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [typesRes, statusRes] = await Promise.all([
        fetch('/api/moods'),
        fetch(`/api/mood-status/${user.user_id}`)
      ]);
      const types = await typesRes.json();
      const status = await statusRes.json();
      setMoodTypes(Array.isArray(types) ? types : []);
      if (Array.isArray(types) && types.length > 0)
        setFormData(prev => ({ ...prev, mood_id: types[0].mood_id.toString() }));
      setMoods(Array.isArray(status) ? status : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const todayLog = useMemo(() =>
    moods.find(m => {
      const date = m.logged_at ?? m.mood_date;
      return isSameDay(new Date(date), new Date());
    }), [moods]
  );
  const hasLoggedToday = Boolean(todayLog);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (hasLoggedToday) {
        await fetch(`/api/mood-status/${todayLog.mood_status_id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: user.user_id, ...formData })
        });
      } else {
        await fetch('/api/mood-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: user.user_id, ...formData })
        });
      }
      setFormData(prev => ({ ...prev, notes: '', intensity_level: 5 }));
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    const days = range === '7d' ? 7 : range === '14d' ? 14 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return moods.filter(m => new Date(m.logged_at) >= cutoff);
  }, [moods, range]);

  const chartData = useMemo(() => {
    const days = range === '7d' ? 7 : range === '14d' ? 14 : 30;
    const map: Record<string, { total: number; count: number; moods: string[] }> = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      map[key] = { total: 0, count: 0, moods: [] };
    }
    filtered.forEach(m => {
      const key = new Date(m.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      if (map[key]) {
        map[key].total += m.intensity_level;
        map[key].count += 1;
        map[key].moods.push(m.mood_type);
      }
    });
    return Object.entries(map).map(([date, val]) => ({
      date,
      avg: val.count > 0 ? val.total / val.count : 0,
      count: val.count,
      topMood: val.moods[0] ?? null,
    }));
  }, [filtered, range]);

  const activeMoods = useMemo(() =>
    [...new Set(filtered.map(m => m.mood_type))], [filtered]);

  if (loading) return (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeInUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
        @keyframes dot { 0%,100%{opacity:.3} 50%{opacity:1} }
      `}</style>
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', minHeight: '60vh', gap: '20px',
        animation: 'fadeInUp .4s ease both'
      }}>
        <div style={{
          width: 52, height: 52, borderRadius: '50%',
          border: '3px solid rgba(52,211,153,.2)', borderTopColor: '#34d399',
          animation: 'spin .85s linear infinite'
        }} />
        <p style={{ fontSize: 15, color: '#64748b', letterSpacing: '.02em' }}>Loading your moods…</p>
        <div style={{ display: 'flex', gap: 6 }}>
          {[0, 1, 2].map(i => (
            <span key={i} style={{
              width: 6, height: 6, borderRadius: '50%',
              background: '#34d399', display: 'block',
              animation: `dot 1.2s ease-in-out ${i * 0.2}s infinite`
            }} />
          ))}
        </div>
      </div>
    </>
  );

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500&display=swap');
        @keyframes spin    { to { transform: rotate(360deg); } }
        @keyframes fadeUp  { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }
        @keyframes shimmer { 0%,100%{opacity:.6} 50%{opacity:1} }
        @keyframes growBar { from { transform:scaleY(0); transform-origin:bottom; } to { transform:scaleY(1); } }
        .moods-root * { font-family: 'DM Sans', sans-serif; box-sizing: border-box; }
        .moods-root { max-width:860px; margin:0 auto; padding:0 0 80px; animation:fadeUp .5s ease both; }
        .moods-hero { position:relative; padding:48px 40px 40px; border-radius:24px; overflow:hidden; margin-bottom:28px; background:linear-gradient(135deg,#0f172a 0%,#1e293b 50%,#134e3a 100%); }
        .moods-hero::before { content:''; position:absolute; inset:0; background:radial-gradient(ellipse at 10% 50%,rgba(52,211,153,.18) 0%,transparent 60%),radial-gradient(ellipse at 90% 20%,rgba(34,211,238,.12) 0%,transparent 55%),radial-gradient(ellipse at 60% 90%,rgba(129,140,248,.1) 0%,transparent 50%); pointer-events:none; }
        .moods-hero-title { font-family:'DM Serif Display',serif; font-size:38px; color:#f8fafc; margin:0 0 8px; letter-spacing:-.5px; position:relative; }
        .moods-hero-title em { font-style:italic; color:#34d399; }
        .moods-hero-sub { font-size:15px; color:#94a3b8; margin:0; font-weight:300; letter-spacing:.01em; position:relative; }
        .moods-hero-badge { position:absolute; top:40px; right:40px; background:rgba(52,211,153,.15); border:1px solid rgba(52,211,153,.3); color:#34d399; font-size:12px; font-weight:500; padding:6px 14px; border-radius:99px; letter-spacing:.04em; text-transform:uppercase; }
        .moods-card { background:#ffffff; border:1px solid #e8edf3; border-radius:20px; padding:28px 32px; margin-bottom:20px; position:relative; overflow:hidden; transition:box-shadow .2s ease; }
        .moods-card::before { content:''; position:absolute; top:0; left:0; right:0; height:3px; background:linear-gradient(90deg,#34d399,#22d3ee,#818cf8); opacity:0; transition:opacity .2s ease; }
        .moods-card:hover::before { opacity:1; }
        .moods-card-title { font-family:'DM Serif Display',serif; font-size:20px; color:#0f172a; margin:0 0 20px; letter-spacing:-.2px; }
        .moods-label { display:block; font-size:12px; font-weight:500; color:#64748b; text-transform:uppercase; letter-spacing:.07em; margin-bottom:8px; }
        .moods-select, .moods-textarea { width:100%; padding:11px 14px; border:1.5px solid #e2e8f0; border-radius:12px; font-family:'DM Sans',sans-serif; font-size:14px; color:#0f172a; background:#f8fafc; outline:none; transition:border-color .15s,box-shadow .15s; appearance:none; }
        .moods-select:focus, .moods-textarea:focus { border-color:#34d399; box-shadow:0 0 0 3px rgba(52,211,153,.12); background:#fff; }
        .moods-textarea { resize:none; }
        .moods-slider { width:100%; accent-color:#34d399; cursor:pointer; }
        .intensity-display { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:50%; background:linear-gradient(135deg,#34d399,#22d3ee); color:#fff; font-size:13px; font-weight:500; margin-left:10px; flex-shrink:0; }
        .moods-btn { display:inline-flex; align-items:center; gap:8px; padding:12px 28px; background:linear-gradient(135deg,#10b981,#059669); color:#fff; border:none; border-radius:12px; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; cursor:pointer; transition:transform .15s,box-shadow .15s,opacity .15s; box-shadow:0 4px 14px rgba(16,185,129,.3); }
        .moods-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 6px 20px rgba(16,185,129,.4); }
        .moods-btn:active:not(:disabled) { transform:translateY(0); }
        .moods-btn:disabled { opacity:.6; cursor:not-allowed; }
        .today-notice { display:flex; align-items:center; gap:10px; padding:10px 16px; background:linear-gradient(90deg,rgba(52,211,153,.08),rgba(34,211,238,.06)); border:1px solid rgba(52,211,153,.25); border-radius:10px; font-size:13px; color:#0f7a5a; margin-bottom:20px; }
        .today-dot { width:8px; height:8px; border-radius:50%; background:#34d399; animation:shimmer 2s ease-in-out infinite; flex-shrink:0; }
        .saving-overlay { position:fixed; inset:0; background:rgba(15,23,42,.45); backdrop-filter:blur(4px); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16px; z-index:999; animation:fadeUp .2s ease both; }
        .saving-card { background:#fff; border-radius:20px; padding:36px 48px; display:flex; flex-direction:column; align-items:center; gap:14px; box-shadow:0 24px 60px rgba(0,0,0,.2); }
        .saving-ring { width:44px; height:44px; border:3px solid rgba(52,211,153,.2); border-top-color:#34d399; border-radius:50%; animation:spin .75s linear infinite; }
        .saving-text { font-size:15px; color:#334155; font-weight:500; }
        .saving-sub { font-size:13px; color:#94a3b8; margin-top:-6px; }
        .range-btn { padding:5px 14px; border-radius:99px; border:1.5px solid #e2e8f0; background:transparent; font-family:'DM Sans',sans-serif; font-size:12px; font-weight:500; color:#64748b; cursor:pointer; transition:all .15s; letter-spacing:.03em; }
        .range-btn:hover { border-color:#34d399; color:#10b981; }
        .range-btn.active { background:linear-gradient(135deg,#10b981,#059669); border-color:transparent; color:#fff; box-shadow:0 3px 10px rgba(16,185,129,.3); }
        .chart-wrap { display:flex; align-items:flex-end; gap:5px; height:160px; padding-bottom:28px; position:relative; border-bottom:1px solid #f1f5f9; }
        .bar-col { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; height:100%; position:relative; cursor:pointer; }
        .bar-fill { width:100%; border-radius:6px 6px 0 0; transition:filter .15s; animation:growBar .5s cubic-bezier(.34,1.56,.64,1) both; animation-delay:var(--delay,0s); transform-origin:bottom; }
        .bar-col:hover .bar-fill { filter:brightness(1.12); }
        .bar-tip { position:absolute; bottom:calc(100% + 6px); left:50%; transform:translateX(-50%); background:#0f172a; color:#f8fafc; font-size:11px; padding:4px 9px; border-radius:7px; white-space:nowrap; opacity:0; pointer-events:none; transition:opacity .15s; z-index:10; }
        .bar-tip::after { content:''; position:absolute; top:100%; left:50%; transform:translateX(-50%); border:4px solid transparent; border-top-color:#0f172a; }
        .bar-col:hover .bar-tip { opacity:1; }
        .bar-lbl { position:absolute; bottom:-22px; font-size:10px; color:#94a3b8; white-space:nowrap; }
        .log-entry { padding:16px 20px; border:1px solid #f1f5f9; border-radius:14px; background:#f8fafc; margin-bottom:12px; transition:box-shadow .15s,border-color .15s; position:relative; overflow:hidden; }
        .log-entry::before { content:''; position:absolute; left:0; top:0; bottom:0; width:3px; background:var(--mood-color,#94a3b8); border-radius:3px 0 0 3px; }
        .log-entry:hover { box-shadow:0 4px 12px rgba(0,0,0,.06); border-color:#e2e8f0; }
        .log-mood { font-size:17px; font-weight:500; color:#0f172a; margin:0 0 2px; }
        .log-time { font-size:12px; color:#94a3b8; }
        .log-badge { background:#f1f5f9; border:1px solid #e2e8f0; border-radius:99px; font-size:12px; font-weight:500; color:#475569; padding:4px 12px; }
        .log-notes { font-size:14px; color:#475569; margin-top:10px; line-height:1.6; }
        .legend-dot { width:9px; height:9px; border-radius:50%; flex-shrink:0; }
      `}</style>

      {/* ── Saving overlay ── */}
      {saving && (
        <div className="saving-overlay">
          <div className="saving-card">
            <div className="saving-ring" />
            <p className="saving-text">
              {hasLoggedToday ? 'Updating your mood…' : 'Saving your mood…'}
            </p>
            <p className="saving-sub">Please wait a moment</p>
          </div>
        </div>
      )}

      <div className="moods-root">

        {/* ── Hero ── */}
        <div className="moods-hero">
          <span className="moods-hero-badge">Daily Check-in</span>
          <h1 className="moods-hero-title">How are you <em>feeling</em>?</h1>
          <p className="moods-hero-sub">Track your emotional journey — one day at a time.</p>
        </div>

        {/* ── Log Mood ── */}
        <div className="moods-card">
          <h2 className="moods-card-title">Log Today's Mood</h2>

          {/* Today notice */}
          {hasLoggedToday && (
            <div className="today-notice">
              <span className="today-dot" />
              You've already logged <strong style={{ marginLeft: 4 }}>{todayLog.mood_type}</strong> today.
              &nbsp;Submitting will update today's entry.
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 18 }}>
              <div>
                <label className="moods-label">Mood</label>
                <select
                  className="moods-select"
                  value={formData.mood_id}
                  onChange={e => setFormData({ ...formData, mood_id: e.target.value })}
                  disabled={saving}
                  required
                >
                  {moodTypes.map(m => (
                    <option key={m.mood_id} value={m.mood_id}>{m.mood_type}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="moods-label" style={{ display: 'flex', alignItems: 'center' }}>
                  Intensity
                  <span className="intensity-display">{formData.intensity_level}</span>
                </label>
                <input
                  type="range" min="1" max="10"
                  className="moods-slider"
                  style={{ marginTop: 10 }}
                  value={formData.intensity_level}
                  disabled={saving}
                  onChange={e => setFormData({ ...formData, intensity_level: parseInt(e.target.value) })}
                />
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label className="moods-label">Notes <span style={{ textTransform: 'none', color: '#cbd5e1', fontWeight: 400 }}>(optional)</span></label>
              <textarea
                className="moods-textarea"
                rows={3}
                placeholder="What's on your mind?"
                value={formData.notes}
                disabled={saving}
                onChange={e => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>

            <button type="submit" className="moods-btn" disabled={saving}>
              {saving ? (
                <>
                  <span style={{
                    width: 14, height: 14, border: '2px solid rgba(255,255,255,.4)',
                    borderTopColor: '#fff', borderRadius: '50%', animation: 'spin .7s linear infinite',
                    display: 'inline-block'
                  }} />
                  {hasLoggedToday ? 'Updating…' : 'Saving…'}
                </>
              ) : hasLoggedToday ? '↻ Update Today\'s Mood' : '✦ Save Log'}
            </button>
          </form>
        </div>

        {/* ── Mood Chart ── */}
        <div className="moods-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <h2 className="moods-card-title" style={{ margin: 0 }}>Intensity Over Time</h2>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['7d', '14d', '30d'] as FilterRange[]).map(r => (
                <button key={r} className={`range-btn${range === r ? ' active' : ''}`} onClick={() => setRange(r)}>
                  {r === '7d' ? '7D' : r === '14d' ? '14D' : '30D'}
                </button>
              ))}
            </div>
          </div>

          {/* Chart with Y-axis */}
          <div style={{ display: 'flex', gap: 12 }}>

            {/* ── Y-axis labels ── */}
            <div style={{
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
              paddingBottom: 28, alignItems: 'flex-end', flexShrink: 0
            }}>
              {[10, 8, 6, 4, 2].map(v => (
                <span key={v} style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1 }}>{v}</span>
              ))}
            </div>

            {/* ── Bars ── */}
            <div style={{ flex: 1 }}>
              {moods.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: 14, padding: '32px 0' }}>
                  No data yet — log your first mood above.
                </p>
              ) : (
                <div className="chart-wrap">
                  {chartData.map((d, i) => {
                    const h = d.avg > 0 ? (d.avg / 10) * 100 : 0;
                    const color = d.topMood ? (MOOD_COLORS[d.topMood] ?? DEFAULT_COLOR) : '#e2e8f0';
                    return (
                      <div key={d.date} className="bar-col">
                        <div className="bar-tip">
                          {d.count > 0 ? `${d.topMood} · ${d.avg.toFixed(1)}/10` : 'No log'}
                        </div>
                        <div
                          className="bar-fill"
                          style={{
                            height: `${h}%`,
                            minHeight: d.avg > 0 ? 6 : 2,
                            background: d.avg > 0
                              ? `linear-gradient(180deg, ${color}cc, ${color})`
                              : '#f1f5f9',
                            opacity: d.count === 0 ? 0.4 : 1,
                            '--delay': `${i * 0.025}s`,
                          } as React.CSSProperties}
                        />
                        {(range !== '30d' || i % 5 === 0) && (
                          <span className="bar-lbl">{d.date.split(' ')[1]}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── Legend — always shows all moods ── */}
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20,
            paddingTop: 16, borderTop: '1px solid #f1f5f9'
          }}>
            {Object.entries(MOOD_COLORS).map(([mood, color]) => (
              <div key={mood} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                fontSize: 12, fontWeight: 500,
                color: '#3e4756'
              }}>
                <span className="legend-dot"
                  style={{ background: color }} />
                {mood}
              </div>
            ))}
          </div>
        </div>

        <div className="moods-card">
          <h2 className="moods-card-title">Recent Logs</h2>
          {moods.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: 14 }}>No moods logged yet.</p>
          ) : (
            moods.map((m, i) => (
              <div key={i} className="log-entry"
                style={{ '--mood-color': MOOD_COLORS[m.mood_type] ?? DEFAULT_COLOR } as React.CSSProperties}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <p className="log-mood">{m.mood_type}</p>
                    <p className="log-time">{new Date(m.logged_at).toLocaleString()}</p>
                  </div>
                  <span className="log-badge">Intensity {m.intensity_level}/10</span>
                </div>
                {m.notes && <p className="log-notes">{m.notes}</p>}
              </div>
            ))
          )}
        </div>

      </div>
    </>
  );
}