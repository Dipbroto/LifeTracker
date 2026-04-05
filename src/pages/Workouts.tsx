import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/workouts.module.css';

type RangeKey = '7d' | '15d' | '30d' | '100d';
type ChartMode = 'duration' | 'weight' | 'reps';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export default function Workouts({ user }: { user: any }) {
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string>('all');
  const [workoutTypes, setWorkoutTypes]           = useState<any[]>([]);
  const [summary, setSummary]                     = useState<any>({});
  const [chartData, setChartData]                 = useState<any[]>([]);
  const [loading, setLoading]                     = useState(true);
  const [saving, setSaving]                       = useState(false);
  const [error, setError]                         = useState('');
  const [range, setRange]                         = useState<RangeKey>('7d');
  const [chartMode, setChartMode]                 = useState<ChartMode>('duration');

  const today = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    workout_id:       '',
    reps:             '',
    sets:             '',
    weight_kg:        '',
    duration_minutes: '',
    workout_date:     today,
    notes:            ''
  });

  useEffect(() => { fetchAll(); }, [user.user_id]);

  useEffect(() => {
    if (!loading) fetchChart(selectedWorkoutId, range);
  }, [range, selectedWorkoutId]);

  const buildChartUrl = (workoutId: string, currentRange: RangeKey) => {
    const days = currentRange === '7d' ? 7 : currentRange === '15d' ? 15 : currentRange === '30d' ? 30 : 100;
    const wid  = workoutId !== 'all' ? `&workout_id=${workoutId}` : '';
    return `/api/workout-chart/${user.user_id}?days=${days}${wid}`;
  };

  const fetchAll = async () => {
    try {
      const [typesRes, summaryRes, chartRes] = await Promise.all([
        fetch('/api/workouts',                          { headers: authHeaders() }),
        fetch(`/api/workout-summary/${user.user_id}`,  { headers: authHeaders() }),
        fetch(buildChartUrl(selectedWorkoutId, range),  { headers: authHeaders() })
      ]);
      const types = await typesRes.json();
      const sum   = await summaryRes.json();
      const chart = await chartRes.json();

      setWorkoutTypes(Array.isArray(types) ? types : []);
      if (Array.isArray(types) && types.length > 0)
        setFormData(prev => ({ ...prev, workout_id: types[0].workout_id.toString() }));
      setSummary(sum ?? {});
      setChartData(Array.isArray(chart) ? chart : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchChart = async (workoutId: string, currentRange: RangeKey) => {
    try {
      const res  = await fetch(buildChartUrl(workoutId, currentRange), { headers: authHeaders() });
      const data = await res.json();
      setChartData(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/workout-sessions', {
        method: 'POST',
        headers: authHeaders(),
        // user_id removed — backend now reads it from the token
        body: JSON.stringify({
          workout_id:       parseInt(formData.workout_id),
          reps:             formData.reps             ? parseInt(formData.reps)             : null,
          sets:             formData.sets             ? parseInt(formData.sets)             : null,
          weight_kg:        formData.weight_kg        ? parseFloat(formData.weight_kg)      : null,
          duration_minutes: formData.duration_minutes ? parseInt(formData.duration_minutes) : null,
          workout_date:     formData.workout_date,
          notes:            formData.notes || null,
        })
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Something went wrong.'); return; }
      setFormData(prev => ({
        ...prev, reps: '', sets: '', weight_kg: '',
        duration_minutes: '', notes: '', workout_date: today
      }));
      await fetchAll();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const chartValues = useMemo(() =>
    chartData.map((d, i) => ({
      label: range === '100d'
        ? `${i + 1}`
        : new Date(d.chart_date).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric'
          }),
      dayNumber: i + 1,
      value: chartMode === 'duration'
        ? (d.total_duration ?? 0)
        : chartMode === 'weight'
          ? (parseFloat(d.avg_weight) ?? 0)
          : (d.total_reps ?? 0),
      hasData: d.session_count > 0,
      tip: d.session_count > 0
        ? chartMode === 'duration'
          ? `${d.total_duration} min · ${d.session_count} session${d.session_count !== 1 ? 's' : ''}`
          : chartMode === 'weight'
            ? `Avg ${d.avg_weight}kg · ${d.session_count} session${d.session_count !== 1 ? 's' : ''}`
            : `${d.total_reps} reps · ${d.session_count} session${d.session_count !== 1 ? 's' : ''}`
        : 'No session',
    })),
    [chartData, chartMode, range]);

  const maxVal = Math.max(...chartValues.map(d => d.value), 1);

  const yLabels = useMemo(() => {
    const top = maxVal;
    return [top, top * .75, top * .5, top * .25, 0].map(v =>
      chartMode === 'duration'
        ? `${Math.round(v)}m`
        : chartMode === 'weight'
          ? `${v.toFixed(1)}kg`
          : `${Math.round(v)}`
    );
  }, [maxVal, chartMode]);

  const selectedWorkoutName = selectedWorkoutId !== 'all'
    ? workoutTypes.find(w => w.workout_id.toString() === selectedWorkoutId)?.workout_name ?? ''
    : '';

  const streak            = summary.streak            ?? 0;
  const totalDur          = summary.total_duration    ?? 0;
  const maxWeight         = parseFloat(summary.max_weight ?? 0);
  const bestLiftExercise  = summary.best_lift_exercise ?? '';
  const w30d              = summary.workouts_30d       ?? 0;

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your workouts…</p>
        <div className={styles.loadingDots}>
          {[0, 1, 2].map(i => (
            <span key={i} className={styles.loadingDot}
              style={{ animation: `dot 1.2s ease-in-out ${i * .2}s infinite` }} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.root}>

      {saving && (
        <div className={styles.savingOverlay}>
          <div className={styles.savingCard}>
            <div className={styles.savingRing} />
            <p className={styles.savingText}>Logging your session…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      <div className={styles.container}>

        {}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Gym Tracker</span>
          <h1 className={styles.heroTitle}>Your <em>workouts</em></h1>
          <p className={styles.heroSub}>Track every rep, set, and personal best.</p>

          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>
                {Math.round(Number(totalDur) / 60)}h
              </span>
              <span className={styles.heroStatLbl}>Total Time</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>
                {maxWeight > 0 ? `${maxWeight}kg` : '—'}
              </span>
              <span className={styles.heroStatLbl}>Best Lift</span>
              {bestLiftExercise && (
                <span style={{
                  fontSize: 11,
                  color: '#fb923c',
                  display: 'block',
                  marginTop: 2,
                  fontWeight: 500
                }}>
                  {bestLiftExercise}
                </span>
              )}
            </div>
            <div>
              <span className={styles.heroStatNum}>{w30d}</span>
              <span className={styles.heroStatLbl}>Last 30 Days</span>
            </div>
          </div>

          {}
          <div className={styles.streakBadge}>
            <span className={styles.streakFlame}>🔥</span>
            <span className={styles.streakNum}>{streak}</span>
            <div>
              <span className={styles.streakLabel}>
                day streak{streak !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>

        {}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Log Session</h2>
          {error && <div className={styles.errorBanner}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr',
              gap: 16, marginBottom: 16
            }}>

              <div style={{ gridColumn: '1/-1' }}>
                <label className={styles.label}>Workout</label>
                <select
                  className={styles.select}
                  value={formData.workout_id}
                  onChange={e => setFormData({ ...formData, workout_id: e.target.value })}
                  disabled={saving} required
                >
                  {workoutTypes.map(w => (
                    <option key={w.workout_id} value={w.workout_id}>
                      {w.workout_name} — {w.muscle_group}
                      {w.workout_type ? ` (${w.workout_type})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={styles.label}>Date</label>
                <input type="date" className={styles.input}
                  value={formData.workout_date} max={today}
                  onChange={e => setFormData({ ...formData, workout_date: e.target.value })}
                  disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Duration (min)</label>
                <input type="number" className={styles.input}
                  value={formData.duration_minutes}
                  onChange={e => setFormData({ ...formData, duration_minutes: e.target.value })}
                  placeholder="e.g. 45" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Sets</label>
                <input type="number" min="1" className={styles.input}
                  value={formData.sets}
                  onChange={e => setFormData({ ...formData, sets: e.target.value })}
                  placeholder="e.g. 4" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Reps</label>
                <input type="number" min="1" className={styles.input}
                  value={formData.reps}
                  onChange={e => setFormData({ ...formData, reps: e.target.value })}
                  placeholder="e.g. 12" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>Weight (kg)</label>
                <input type="number" step="any" className={styles.input}
                  value={formData.weight_kg}
                  onChange={e => setFormData({ ...formData, weight_kg: e.target.value })}
                  placeholder="e.g. 60" disabled={saving} />
              </div>
              <div>
                <label className={styles.label}>
                  Notes{' '}
                  <span style={{ textTransform: 'none', color: '#cbd5e1', fontWeight: 400 }}>
                    (optional)
                  </span>
                </label>
                <input type="text" className={styles.input}
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="How did it feel?" disabled={saving} />
              </div>
            </div>

            <button type="submit" className={styles.btn} disabled={saving}>
              {saving
                ? <><span className={styles.spinnerInline} /> Saving…</>
                : '💪 Log Session'}
            </button>
          </form>
        </div>

        {}
        <div className={styles.card}>

          {}
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', marginBottom: 16
          }}>
            <h2 className={styles.cardTitle} style={{ margin: 0 }}>
              Progress
              {selectedWorkoutName && (
                <span style={{
                  fontSize: 14, fontWeight: 400,
                  color: '#94a3b8', marginLeft: 10
                }}>
                  — {selectedWorkoutName}
                </span>
              )}
            </h2>
            <div className={styles.rangeRow}>
              {(['7d', '15d', '30d', '100d'] as RangeKey[]).map(r => (
                <button key={r}
                  className={`${styles.rangeBtn} ${range === r ? styles.rangeBtnActive : ''}`}
                  onClick={() => setRange(r)}>
                  {r === '7d' ? '7D' : r === '15d' ? '15D' : r === '30d' ? '30d' : '100d'}
                </button>
              ))}
            </div>
          </div>

          {}
          <div style={{ marginBottom: 14 }}>
            <select
              className={styles.select}
              value={selectedWorkoutId}
              onChange={e => setSelectedWorkoutId(e.target.value)}
              style={{ maxWidth: 340 }}
            >
              <option value="all">All Workouts</option>
              {workoutTypes.map(w => (
                <option key={w.workout_id} value={w.workout_id.toString()}>
                  {w.workout_name} — {w.muscle_group}
                </option>
              ))}
            </select>
          </div>

          {}
          <div className={styles.chartToggleRow}>
            <button
              className={`${styles.chartToggleBtn} ${chartMode === 'duration' ? styles.chartToggleBtnActive : ''}`}
              onClick={() => setChartMode('duration')}>
              ⏱ Duration (min)
            </button>
            <button
              className={`${styles.chartToggleBtn} ${chartMode === 'weight' ? styles.chartToggleBtnActive : ''}`}
              onClick={() => setChartMode('weight')}>
              🏋 Avg Weight (kg)
            </button>
            <button
              className={`${styles.chartToggleBtn} ${chartMode === 'reps' ? styles.chartToggleBtnActive : ''}`}
              onClick={() => setChartMode('reps')}>
              🔁 Total Reps
            </button>
          </div>

          {chartValues.every(d => !d.hasData) ? (
            <p className={styles.emptyChart}>
              No data for{selectedWorkoutName ? ` ${selectedWorkoutName}` : ''} in this period.
            </p>
          ) : (
            <div className={styles.chartWrap}>
              {}
              <div className={styles.chartYAxis}>
                {yLabels.map((l, i) => (
                  <span key={i} className={styles.chartYLabel}>{l}</span>
                ))}
              </div>

              <div className={styles.chartBars}>
                <div className={styles.barArea}>
                  {chartValues.map((d, i) => {
                    const h = d.value > 0 ? (d.value / maxVal) * 100 : 0;
                    const color = chartMode === 'duration'
                      ? 'linear-gradient(180deg,#fb923ccc,#ea580c)'
                      : chartMode === 'weight'
                        ? 'linear-gradient(180deg,#fbbf24cc,#f59e0b)'
                        : 'linear-gradient(180deg,#34d399cc,#10b981)';
                    return (
                      <div key={i} className={styles.barCol}>
                        <div className={styles.barTip}>{d.tip}</div>
                        <div
                          className={styles.barFill}
                          style={{
                            height: `${h}%`,
                            minHeight: d.hasData ? 5 : 2,
                            background: d.hasData ? color : '#f1f5f9',
                            opacity: d.hasData ? 1 : 0.3,
                            '--delay': `${i * 0.025}s`,
                          } as React.CSSProperties}
                        />
                        {(range === '7d' ||
                          (range === '15d' && i % 2 === 0) ||
                          (range === '30d' && i % 5 === 0) ||
                          (range === '100d' && i % 10 === 0)) && (
                            <span className={styles.barLbl}>
                              {range === '100d' ? d.label : d.label.split(' ')[1]}
                            </span>
                          )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}