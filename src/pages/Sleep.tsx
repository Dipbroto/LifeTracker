import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/sleep.module.css';

type RangeKey = '7d' | '14d' | '30d';

// ── Sleep quality message ─────────────────────────────────
function getSleepMessage(hours: number, quality: number): {
  text: string; cls: string;
} {
  if (hours < 5)
    return { text:'⚠ Very short sleep — try to get at least 7 hours', cls: styles.msgPoor };
  if (hours < 6)
    return { text:'⚠ Under 6 hours — you may feel fatigued today', cls: styles.msgShort };
  if (hours > 10)
    return { text:'💤 Over 10 hours — oversleeping can cause grogginess', cls: styles.msgLong };
  if (hours >= 7 && hours <= 9 && quality >= 8)
    return { text:'✦ Excellent sleep! Well rested and recovered', cls: styles.msgGreat };
  if (hours >= 7 && hours <= 9)
    return { text:'✓ Good duration — aim for a quality score above 7', cls: styles.msgGood };
  if (quality <= 4)
    return { text:'😴 Poor quality sleep — consider your sleep environment', cls: styles.msgPoor };
  return { text:'✓ Decent sleep — consistency is key', cls: styles.msgGood };
}

// ── Bar color by duration ─────────────────────────────────
function getBarColor(hours: number): string {
  if (hours === 0)    return '#e2e8f0';
  if (hours < 5)      return '#f87171';
  if (hours < 6)      return '#fbbf24';
  if (hours <= 9)     return '#8b5cf6';
  return '#f97316';
}

// ── Quality badge color ───────────────────────────────────
function getQualityColor(score: number): string {
  if (score >= 8) return '#10b981';
  if (score >= 6) return '#8b5cf6';
  if (score >= 4) return '#fbbf24';
  return '#ef4444';
}

export default function Sleep({ user }: { user: any }) {
  const [sleepLogs, setSleepLogs] = useState<any[]>([]);
  const [summary, setSummary]     = useState<any>({});
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [range, setRange]         = useState<RangeKey>('7d');

  const [formData, setFormData] = useState({
    start_time: '', end_time: '', quality_score: 7, notes: ''
  });

  useEffect(() => { fetchData(); }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [logsRes, summaryRes] = await Promise.all([
        fetch(`/api/sleep/${user.user_id}?days=30`),
        fetch(`/api/sleep-summary/${user.user_id}?days=30`)
      ]);
      const logs = await logsRes.json();
      const sum  = await summaryRes.json();
      setSleepLogs(Array.isArray(logs) ? logs : []);
      setSummary(sum ?? {});
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/sleep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.user_id, ...formData })
      });
      setFormData({ start_time:'', end_time:'', quality_score:7, notes:'' });
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  // ── Chart data: group by date within selected range ───────
  const chartData = useMemo(() => {
    const days = range === '7d' ? 7 : range === '14d' ? 14 : 30;
    const map: Record<string, { hours: number; quality: number; count: number }> = {};

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString('en-US', { month:'short', day:'numeric' });
      map[key] = { hours: 0, quality: 0, count: 0 };
    }

    sleepLogs.forEach(s => {
      const key = new Date(s.sleep_date).toLocaleDateString('en-US', {
        month:'short', day:'numeric'
      });
      if (key in map) {
        map[key].hours   += parseFloat(s.duration_hours ?? 0);
        map[key].quality += s.quality_score ?? 0;
        map[key].count   += 1;
      }
    });

    return Object.entries(map).map(([date, val]) => ({
      date,
      hours:   val.count > 0 ? Math.round(val.hours * 10) / 10 : 0,
      quality: val.count > 0 ? Math.round(val.quality / val.count * 10) / 10 : 0,
      count:   val.count,
    }));
  }, [sleepLogs, range]);

  const maxHours = Math.max(...chartData.map(d => d.hours), 9);

  // Hero stats from summary
  const avgDuration = summary.avg_duration ? parseFloat(summary.avg_duration) : null;
  const avgQuality  = summary.avg_quality  ? parseFloat(summary.avg_quality)  : null;
  const totalLogs   = summary.total_logs   ?? 0;
  const bestNight   = summary.best_night   ? parseFloat(summary.best_night)   : null;

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your sleep data…</p>
        <div className={styles.loadingDots}>
          {[0,1,2].map(i => (
            <span key={i} className={styles.loadingDot}
              style={{ animation:`dot 1.2s ease-in-out ${i*.2}s infinite` }} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.root}>

      {/* ── Saving overlay ── */}
      {saving && (
        <div className={styles.savingOverlay}>
          <div className={styles.savingCard}>
            <div className={styles.savingRing} />
            <p className={styles.savingText}>Saving your sleep log…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      <div className={styles.container}>

        {/* ── Hero ── */}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Sleep Tracker</span>
          <h1 className={styles.heroTitle}>Your <em>sleep</em></h1>
          <p className={styles.heroSub}>Track your rest, improve your recovery.</p>
          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>
                {avgDuration !== null ? `${avgDuration.toFixed(1)}h` : '—'}
              </span>
              <span className={styles.heroStatLbl}>Avg Duration</span>
            </div>
          </div>
        </div>

        {/* ── Log Sleep ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Log Sleep</h2>
          <form onSubmit={handleSubmit}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
              <div>
                <label className={styles.label}>Fell Asleep At</label>
                <input
                  type="datetime-local"
                  className={styles.input}
                  value={formData.start_time}
                  onChange={e => setFormData({ ...formData, start_time: e.target.value })}
                  disabled={saving}
                  required
                />
              </div>
              <div>
                <label className={styles.label}>Woke Up At</label>
                <input
                  type="datetime-local"
                  className={styles.input}
                  value={formData.end_time}
                  onChange={e => setFormData({ ...formData, end_time: e.target.value })}
                  disabled={saving}
                  required
                />
              </div>
            </div>

            <div style={{ marginBottom:16 }}>
              <label className={styles.label} style={{ display:'flex', alignItems:'center' }}>
                Sleep Quality
                <span className={styles.qualityDisplay}>{formData.quality_score}</span>
              </label>
              <input
                type="range" min="1" max="10"
                style={{ width:'100%', marginTop:10, accentColor:'#8b5cf6' }}
                value={formData.quality_score}
                onChange={e => setFormData({ ...formData, quality_score: parseInt(e.target.value) })}
                disabled={saving}
              />
            </div>

            <div style={{ marginBottom:20 }}>
              <label className={styles.label}>
                Notes <span style={{ textTransform:'none', color:'#cbd5e1', fontWeight:400 }}>(optional)</span>
              </label>
              <textarea
                className={styles.textarea}
                rows={3}
                placeholder="How did you sleep? Any disturbances?"
                value={formData.notes}
                onChange={e => setFormData({ ...formData, notes: e.target.value })}
                disabled={saving}
              />
            </div>

            <button type="submit" className={styles.btn} disabled={saving}>
              {saving
                ? <><span className={styles.spinnerInline} /> Saving…</>
                : '🌙 Log Sleep'}
            </button>
          </form>
        </div>

        {/* ── Sleep Chart ── */}
        <div className={styles.card}>
          <div style={{ display:'flex', justifyContent:'space-between',
            alignItems:'center', marginBottom:20 }}>
            <div>
              <h2 className={styles.cardTitle} style={{ margin:'0 0 2px' }}>Sleep Duration</h2>
              <p style={{ fontSize:13, color:'#94a3b8', margin:0 }}>
                Hours of sleep per night
              </p>
            </div>
            <div className={styles.rangeRow}>
              {(['7d','14d','30d'] as RangeKey[]).map(r => (
                <button key={r}
                  className={`${styles.rangeBtn} ${range===r ? styles.rangeBtnActive:''}`}
                  onClick={() => setRange(r)}>
                  {r === '7d' ? '7D' : r === '14d' ? '14D' : '30D'}
                </button>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div style={{ display:'flex', gap:16, marginBottom:16, fontSize:11, color:'#94a3b8' }}>
            {[
              { color:'#f87171', label:'< 5h (very short)' },
              { color:'#fbbf24', label:'5–6h (short)' },
              { color:'#8b5cf6', label:'6–9h (optimal)' },
              { color:'#f97316', label:'> 9h (long)' },
            ].map(l => (
              <div key={l.label} style={{ display:'flex', alignItems:'center', gap:5 }}>
                <span style={{ width:8, height:8, borderRadius:2, background:l.color, display:'block' }} />
                {l.label}
              </div>
            ))}
          </div>

          <div className={styles.chartWrap}>
            {/* Y axis */}
            <div className={styles.chartYAxis}>
              {[9,7,5,3,0].map(v => (
                <span key={v} className={styles.chartYLabel}>{v}h</span>
              ))}
            </div>

            {/* Bars */}
            <div className={styles.chartBars}>
              <div className={styles.barArea}>
                {chartData.map((d, i) => {
                  const h = d.hours > 0 ? (d.hours / maxHours) * 100 : 0;
                  const color = getBarColor(d.hours);
                  return (
                    <div key={d.date} className={styles.barCol}>
                      <div className={styles.barTip}>
                        {d.count > 0
                          ? `${d.hours}h · Q:${d.quality}/10`
                          : 'No log'}
                      </div>
                      <div
                        className={styles.barFill}
                        style={{
                          height: `${h}%`,
                          minHeight: d.hours > 0 ? 6 : 2,
                          background: d.hours > 0
                            ? `linear-gradient(180deg, ${color}bb, ${color})`
                            : '#f1f5f9',
                          opacity: d.count === 0 ? 0.3 : 1,
                          '--delay': `${i * 0.02}s`,
                        } as React.CSSProperties}
                      />
                      {(range === '7d' ||
                        (range === '14d' && i % 2 === 0) ||
                        (range === '30d' && i % 5 === 0)) && (
                        <span className={styles.barLbl}>
                          {d.date.split(' ')[1]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Reference line note */}
          <p style={{ fontSize:11, color:'#94a3b8', marginTop:16, textAlign:'center' }}>
            Recommended: 7–9 hours · WHO guideline for adults
          </p>
        </div>

        {/* ── Recent Logs ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Recent Logs</h2>

          {sleepLogs.length === 0 ? (
            <p className={styles.emptyText}>No sleep logged yet — track your first night above.</p>
          ) : (
            sleepLogs.map((s, i) => {
              const start   = new Date(s.start_time);
              const end     = new Date(s.end_time);
              const hours   = parseFloat(s.duration_hours ?? 0);
              const qColor  = getQualityColor(s.quality_score);
              const msg     = getSleepMessage(hours, s.quality_score);

              return (
                <div
                  key={s.sleep_id ?? i}
                  className={styles.logEntry}
                  style={{ '--quality-color': qColor } as React.CSSProperties}
                >
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                    <div>
                      <p className={styles.logDate}>
                        {new Date(s.sleep_date).toLocaleDateString('en-US', {
                          weekday:'short', month:'short', day:'numeric'
                        })}
                      </p>
                      <p className={styles.logTime}>
                        {start.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                        {' → '}
                        {end.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                      </p>
                    </div>
                    <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                      <span className={styles.logBadge}>
                        🌙 {hours.toFixed(1)}h
                      </span>
                      <span className={styles.logBadge}
                        style={{ borderColor: qColor, color: qColor }}>
                        ★ {s.quality_score}/10
                      </span>
                    </div>
                  </div>

                  {/* Sleep message */}
                  <div className={`${styles.msgBanner} ${msg.cls}`}>
                    {msg.text}
                  </div>

                  {s.notes && (
                    <p className={styles.logNotes}>{s.notes}</p>
                  )}
                </div>
              );
            })
          )}
        </div>

      </div>
    </div>
  );
}