import React, { useState, useEffect, useMemo } from 'react';
import styles from '../styles/goals.module.css';

const PRIORITY_ORDER = ['Critical', 'High', 'Medium', 'Low', 'Completed'];

const PRIORITY_COLORS: Record<string, { bg: string; text: string; dot: string; var: string }> = {
  Critical: { bg:'rgba(239,68,68,.12)',  text:'#991b1b', dot:'#ef4444', var:'#ef4444' },
  High:     { bg:'rgba(249,115,22,.12)', text:'#9a3412', dot:'#f97316', var:'#f97316' },
  Medium:   { bg:'rgba(251,191,36,.12)', text:'#92400e', dot:'#fbbf24', var:'#fbbf24' },
  Low:      { bg:'rgba(148,163,184,.12)',text:'#475569', dot:'#94a3b8', var:'#94a3b8' },
  Completed:      { bg:'rgba(80, 88, 100, 0.12)',text:'#3bad51', dot:'#313b48', var:'#55b053' },
};

const ALL_PRIORITIES = ['All', 'Critical', 'High', 'Medium', 'Low', 'Completed'];
const WARNING_DAYS   = 3;

function getDaysRemaining(endDate: string | null): number | null {
  if (!endDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function Goals({ user }: { user: any }) {
  const [goals, setGoals]                 = useState<any[]>([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [filter, setFilter]               = useState('All');
  const [selectedGoal, setSelectedGoal]   = useState<any | null>(null);
  const [newEndDate, setNewEndDate]       = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [formData, setFormData] = useState({
    goal_title: '',
    goal_type: '',
    priority_level: 'Medium',
    end_date: ''
  });

  useEffect(() => { fetchData(); }, [user.user_id]);

  const fetchData = async () => {
    try {
      const res  = await fetch(`/api/goals/${user.user_id}`);
      const data = await res.json();
      setGoals(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.user_id,
          ...formData,
          end_date: formData.end_date || null
        })
      });
      setFormData({ goal_title:'', goal_type:'', priority_level:'Medium', end_date:'' });
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleComplete = async () => {
    if (!selectedGoal) return;
    setSaving(true);
    setSelectedGoal(null);
    try {
      const res = await fetch(`/api/goals/${selectedGoal.goal_id}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.user_id })
      });
      const data = await res.json();
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleExtendDate = async () => {
    if (!selectedGoal || !newEndDate) return;
    setSaving(true);
    setSelectedGoal(null);
    try {
      await fetch(`/api/goals/${selectedGoal.goal_id}/extend`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ end_date: newEndDate, user_id: user.user_id })
      });
      setNewEndDate('');
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!selectedGoal) return;
    setSaving(true);
    setSelectedGoal(null);
    setConfirmDelete(false);
    try {
      await fetch(`/api/goals/${selectedGoal.goal_id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.user_id })
      });
      await fetchData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const sortedGoals = useMemo(() => {
    return [...goals].sort((a, b) => {
      const pa = PRIORITY_ORDER.indexOf(a.priority_level);
      const pb = PRIORITY_ORDER.indexOf(b.priority_level);
      if (pa !== pb) return pa - pb;
      if (a.end_date && b.end_date)
        return new Date(a.end_date).getTime() - new Date(b.end_date).getTime();
      if (a.end_date) return -1;
      if (b.end_date) return 1;
      return 0;
    });
  }, [goals]);

  const filteredGoals = useMemo(() => {
    if (filter === 'All') return sortedGoals;
    if (filter === 'Completed') return sortedGoals.filter(g => g.is_completed);
    return sortedGoals.filter(g => g.priority_level === filter && !g.is_completed);
  }, [sortedGoals, filter]);

  const total     = goals.length;
  const completed = goals.filter(g => g.is_completed).length;
  const active    = goals.filter(g => !g.is_completed).length;
  const critical  = goals.filter(g => g.priority_level === 'Critical' && !g.is_completed).length;

  const closeModal = () => {
    setSelectedGoal(null);
    setConfirmDelete(false);
    setNewEndDate('');
  };

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div className={styles.loadingWrap}>
        <div className={styles.loadingRing} />
        <p className={styles.loadingText}>Loading your goals…</p>
        <div className={styles.loadingDots}>
          {[0,1,2].map(i => (
            <span key={i} className={styles.loadingDot}
              style={{ animation:`dot 1.2s ease-in-out ${i * .2}s infinite` }} />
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
            <p className={styles.savingText}>Updating your goals…</p>
            <p className={styles.savingSub}>Please wait a moment</p>
          </div>
        </div>
      )}

      {/* ── Goal action modal ── */}
      {selectedGoal && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <div className={styles.modalCard} onClick={e => e.stopPropagation()}>

            <p className={styles.modalTitle}>{selectedGoal.goal_title}</p>
            <p className={styles.modalSub}>
              {selectedGoal.goal_type ? `${selectedGoal.goal_type} · ` : ''}
              {selectedGoal.priority_level} priority
              {selectedGoal.end_date
                ? ` · Due ${new Date(selectedGoal.end_date).toLocaleDateString()}`
                : ''}
            </p>

            {/* Complete toggle */}
            <div className={styles.modalSection}>
              <p className={styles.modalSectionTitle}>Actions</p>
              <div className={styles.modalActions}>
                <button
                  className={`${styles.modalAction} ${selectedGoal.is_completed ? styles.modalActionActive : ''}`}
                  style={{ '--action-color':'#10b981' } as React.CSSProperties}
                  onClick={handleComplete}
                >
                  <span className={styles.modalActionIcon}>
                    {selectedGoal.is_completed ? '↩' : '✓'}
                  </span>
                  <span>
                    {selectedGoal.is_completed ? 'Mark as Incomplete' : 'Mark as Completed'}
                  </span>
                  {selectedGoal.is_completed && (
                    <span style={{ marginLeft:'auto', fontSize:11, color:'#10b981', opacity:.8 }}>
                      Done
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Extend date */}
            <div className={styles.modalSection}>
              <p className={styles.modalSectionTitle}>Extend Target Date</p>
              <input
                type="date"
                className={styles.modalDateInput}
                value={newEndDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={e => setNewEndDate(e.target.value)}
              />
              <button
                className={styles.modalDateBtn}
                onClick={handleExtendDate}
                disabled={!newEndDate}
              >
                ↗ Update Date
              </button>
            </div>

            {/* Delete */}
            {!confirmDelete ? (
              <button
                className={styles.modalDanger}
                onClick={() => setConfirmDelete(true)}
              >
                <span className={styles.modalActionIcon}>🗑</span>
                Delete this goal
              </button>
            ) : (
              <div style={{ marginBottom:20 }}>
                <p style={{ fontSize:13, color:'#ef4444', marginBottom:10, fontWeight:500 }}>
                  Are you sure? This cannot be undone.
                </p>
                <div style={{ display:'flex', gap:8 }}>
                  <button
                    className={styles.modalDanger}
                    style={{ flex:1, justifyContent:'center' }}
                    onClick={handleDelete}
                  >
                    Yes, delete
                  </button>
                  <button
                    className={styles.modalClose}
                    style={{ flex:1 }}
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <button className={styles.modalClose} onClick={closeModal}>
              Close
            </button>

          </div>
        </div>
      )}

      <div className={styles.container}>

        {/* ── Hero ── */}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Goal Tracker</span>
          <h1 className={styles.heroTitle}>Your <em>goals</em></h1>
          <p className={styles.heroSub}>Set targets, track progress, stay accountable.</p>
          <div className={styles.heroStats}>
            <div>
              <span className={styles.heroStatNum}>{total}</span>
              <span className={styles.heroStatLbl}>Total</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{active}</span>
              <span className={styles.heroStatLbl}>Active</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{completed}</span>
              <span className={styles.heroStatLbl}>Completed</span>
            </div>
            <div>
              <span className={styles.heroStatNum}>{critical}</span>
              <span className={styles.heroStatLbl}>Critical</span>
            </div>
          </div>
        </div>

        {/* ── Add New Goal ── */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Add New Goal</h2>
          <form onSubmit={handleSubmit}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
              <div>
                <label className={styles.label}>Goal Title</label>
                <input
                  type="text"
                  className={styles.input}
                  value={formData.goal_title}
                  onChange={e => setFormData({ ...formData, goal_title: e.target.value })}
                  placeholder="What do you want to achieve?"
                  disabled={saving}
                  required
                />
              </div>
              <div>
                <label className={styles.label}>Category</label>
                <input
                  type="text"
                  className={styles.input}
                  value={formData.goal_type}
                  onChange={e => setFormData({ ...formData, goal_type: e.target.value })}
                  placeholder="e.g. Fitness, Career, Personal"
                  disabled={saving}
                />
              </div>
              <div>
                <label className={styles.label}>Priority Level</label>
                <select
                  className={styles.select}
                  value={formData.priority_level}
                  onChange={e => setFormData({ ...formData, priority_level: e.target.value })}
                  disabled={saving}
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className={styles.label}>Target Date</label>
                <input
                  type="date"
                  className={styles.input}
                  value={formData.end_date}
                  onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                  disabled={saving}
                />
              </div>
            </div>
            <button type="submit" className={styles.btn} disabled={saving}>
              {saving
                ? <><span className={styles.spinnerInline} /> Creating…</>
                : '✦ Create Goal'}
            </button>
          </form>
        </div>

        {/* ── Goals List ── */}
        <div className={styles.card}>
          <div style={{ display:'flex', justifyContent:'space-between',
            alignItems:'center', marginBottom:20 }}>
            <h2 className={styles.cardTitle} style={{ margin:0 }}>Your Goals</h2>
            <div className={styles.filterRow} style={{ margin:0 }}>
              {ALL_PRIORITIES.map(p => (
                <button
                  key={p}
                  onClick={() => setFilter(p)}
                  className={`${styles.filterBtn} ${
                      filter === p
                        ? p === 'Completed'
                          ? styles.filterBtnCompleted
                          : styles.filterBtnActive
                        : ''
                    }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.goalGrid}>
            {filteredGoals.length === 0 ? (
              <p className={styles.emptyText}>
                {filter === 'All'
                  ? 'No goals yet — create your first one above.'
                  : filter === 'Completed'
                  ? 'No completed goals yet.'
                  : `No ${filter} priority goals.`}
              </p>
            ) : (
              filteredGoals.map(g => {
                const days     = getDaysRemaining(g.end_date);
                const isOver   = days !== null && days < 0   && !g.is_completed;
                const isUrgent = days !== null && days <= 1  && days >= 0 && !g.is_completed;
                const isWarn   = days !== null && days > 1   && days <= WARNING_DAYS && !g.is_completed;
                const pc       = PRIORITY_COLORS[g.priority_level] ??
                  { bg:'#f1f5f9', text:'#475569', dot:'#94a3b8', var:'#94a3b8' };

                // ── className strings built cleanly ──
                const cardClass = [
                  styles.goalCard,
                  g.is_completed              ? styles.goalCardCompleted : '',
                  (isWarn || isUrgent || isOver) ? styles.goalCardWarning  : '',
                ].filter(Boolean).join(' ');

                const daysClass = [
                  styles.goalDays,
                  (isOver || isUrgent) ? styles.goalDaysUrgent  :
                  isWarn               ? styles.goalDaysWarning :
                                         styles.goalDaysOk,
                ].join(' ');

                return (
                  <div
                    key={g.goal_id}
                    className={cardClass}
                    style={{ '--priority-color': pc.var } as React.CSSProperties}
                    onClick={() => {
                      setSelectedGoal(g);
                      setNewEndDate(
                        g.end_date
                          ? new Date(g.end_date).toISOString().split('T')[0]
                          : ''
                      );
                      setConfirmDelete(false);
                    }}
                  >
                    {/* Top row */}
                    <div className={styles.goalCardTop}>
                      <p className={styles.goalTitle}>{g.goal_title}</p>
                      <span
                        className={styles.priorityBadge}
                        style={{ background:pc.bg, color:pc.text }}
                      >
                        {g.priority_level}
                      </span>
                    </div>

                    {/* Category */}
                    {g.goal_type && (
                      <p className={styles.goalType}>{g.goal_type}</p>
                    )}

                    {/* Bottom */}
                    <div className={styles.goalCardBottom}>

                      {/* Days remaining text */}
                      {days !== null && !g.is_completed && (
                        <span className={daysClass}>
                          {isOver
                            ? `⚠ Overdue by ${Math.abs(days)} day${Math.abs(days) !== 1 ? 's' : ''}`
                            : days === 0
                            ? '⚠ Due today'
                            : `${days} day${days !== 1 ? 's' : ''} remaining`}
                        </span>
                      )}

                      {/* Warning banner — approaching */}
                      {(isWarn || isUrgent) && (
                        <div className={styles.warningBanner}>
                          ⚠ Deadline approaching —{' '}
                          {days === 0
                            ? 'due today'
                            : `${days} day${days !== 1 ? 's' : ''} left`}
                        </div>
                      )}

                      {/* Warning banner — overdue */}
                      {isOver && (
                        <div className={styles.warningBanner}>
                          🔴 This goal is overdue
                        </div>
                      )}

                      {/* Completed banner */}
                      {g.is_completed && (
                        <div className={styles.completedBanner}>
                          ✓ Completed
                        </div>
                      )}

                      {/* Target date */}
                      {g.end_date && (
                        <span style={{ fontSize:12, color:'#94a3b8' }}>
                          Target:{' '}
                          {new Date(g.end_date).toLocaleDateString('en-US', {
                            month: 'short',
                            day:   'numeric',
                            year:  'numeric',
                          })}
                        </span>
                      )}

                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>
    </div>
  );
}