import { useEffect, useState } from 'react';
import { Activity, Moon, DollarSign, Smile, Trash2 } from 'lucide-react';
import styles from '../styles/dashboard.module.css';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

type DeleteStep = 'idle' | 'confirm' | 'password' | 'deleting' | 'done';

const CONFIRM_PHRASE = 'delete my account';

export default function Dashboard({ user, onLogout }: { user: any; onLogout?: () => void }) {
  const [stats, setStats] = useState<any>({
    moods: [],
    sleep: [],
    finance: {},
    financeList: { income: [], expenses: [] },
    workouts: []
  });
  const [loading, setLoading] = useState(true);

  const [deleteStep, setDeleteStep] = useState<DeleteStep>('idle');
  const [deleteTyped, setDeleteTyped] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch(`/api/mood-status/${user.user_id}`, { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/sleep/${user.user_id}`, { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/finance/summary/${user.user_id}`, { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/finance/${user.user_id}`, { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/workout-sessions/${user.user_id}`, { headers: authHeaders() }).then(r => r.json())
    ]).then(([moods, sleep, financeSummary, financeList, workouts]) => {
      setStats({ moods, sleep, finance: financeSummary, financeList, workouts });
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, [user.user_id]);

  const handleDeleteAccount = async () => {
    if (!deletePassword) { setDeleteError('Please enter your password.'); return; }
    setDeleteStep('deleting');
    setDeleteError('');
    try {
      const res = await fetch('/api/user/account', {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error ?? 'Something went wrong.');
        setDeleteStep('password');
        return;
      }
      setDeleteStep('done');
      localStorage.removeItem('token');
      setTimeout(() => onLogout?.(), 2500);
    } catch (e) {
      setDeleteError('Network error. Please try again.');
      setDeleteStep('password');
    }
  };

  const resetDelete = () => {
    setDeleteStep('idle');
    setDeleteTyped('');
    setDeletePassword('');
    setDeleteError('');
  };

  const recentMood = Array.isArray(stats.moods) ? stats.moods[0] : undefined;
  const recentSleep = Array.isArray(stats.sleep) ? stats.sleep[0] : undefined;
  const workoutsArray = Array.isArray(stats.workouts) ? stats.workouts : [];
  const recentWorkout = workoutsArray[0];
  const expensesArray = Array.isArray(stats.financeList?.expenses)
    ? stats.financeList.expenses : [];

  const balance = parseFloat(stats.finance?.balance ?? 0);
  const totalIncome = parseFloat(stats.finance?.total_income ?? 0);
  const totalExpenses = parseFloat(stats.finance?.total_expenses ?? 0);

  const currentMonthLabel = new Date().toLocaleString('en-US', {
    month: 'long', year: 'numeric'
  });

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  if (loading) return (
    <div className={styles.root}>
      <style>{`@keyframes dot{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', minHeight: '60vh', gap: 20,
        animation: 'fadeInUp .4s ease both'
      }}>
        <div style={{
          width: 52, height: 52, borderRadius: '50%',
          border: '3px solid rgba(99,102,241,.2)', borderTopColor: '#818cf8',
          animation: 'spin .85s linear infinite'
        }} />
        <p style={{ fontSize: 15, color: '#64748b', margin: 0 }}>Loading your dashboard…</p>
        <div style={{ display: 'flex', gap: 6 }}>
          {[0, 1, 2].map(i => (
            <span key={i} style={{
              width: 6, height: 6, borderRadius: '50%',
              background: '#818cf8', display: 'block',
              animation: `dot 1.2s ease-in-out ${i * .2}s infinite`
            }} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.root}>
      <div className={styles.container}>

        {/* ── HERO ── */}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Dashboard</span>
          <h1 className={styles.heroTitle}>
            {greeting}, <em>{user.first_name}</em>!
          </h1>
          <p className={styles.heroSub}>
            Here's a summary of your health and activity today.
          </p>
        </div>

        {/* ── STAT CARDS ── */}
        <div className={styles.statGrid}>

          <div className={`${styles.statCard} ${styles.statCardMood}`}>
            <div className={`${styles.statIcon} ${styles.statIconMood}`}>
              <Smile size={20} />
            </div>
            <div>
              <p className={styles.statLabel}>Latest Mood</p>
              <p className={styles.statValue}>
                {recentMood ? recentMood.mood_type : 'Not logged'}
              </p>
              {recentMood && (
                <p className={styles.statSub}>Intensity {recentMood.intensity_level}/10</p>
              )}
            </div>
          </div>

          <div className={`${styles.statCard} ${styles.statCardSleep}`}>
            <div className={`${styles.statIcon} ${styles.statIconSleep}`}>
              <Moon size={20} />
            </div>
            <div>
              <p className={styles.statLabel}>Last Sleep</p>
              <p className={styles.statValue}>
                {recentSleep
                  ? `${parseFloat(recentSleep.duration_hours ?? 0).toFixed(1)}h`
                  : 'Not logged'}
              </p>
              {recentSleep && (
                <p className={styles.statSub}>Quality {recentSleep.quality_score}/10</p>
              )}
            </div>
          </div>

          <div className={`${styles.statCard} ${styles.statCardWorkout}`}>
            <div className={`${styles.statIcon} ${styles.statIconWorkout}`}>
              <Activity size={20} />
            </div>
            <div>
              <p className={styles.statLabel}>Recent Workout</p>
              <p className={styles.statValue}>
                {recentWorkout ? recentWorkout.workout_name : 'Not logged'}
              </p>
              {recentWorkout && (
                <p className={styles.statSub}>{recentWorkout.duration_minutes} mins</p>
              )}
            </div>
          </div>

          <div className={`${styles.statCard} ${styles.statCardFinance}`}>
            <div className={`${styles.statIcon} ${styles.statIconFinance}`}>
              <DollarSign size={20} />
            </div>
            <div>
              <p className={styles.statLabel}>Balance · {currentMonthLabel}</p>
              <p className={styles.statValue}
                style={{ color: balance >= 0 ? '#059669' : '#dc2626' }}>
                {balance >= 0 ? '+' : ''}${balance.toFixed(2)}
              </p>
              <p className={styles.statSub}>
                +${totalIncome.toFixed(2)} / -${totalExpenses.toFixed(2)}
              </p>
            </div>
          </div>

        </div>

        {/* ── TWO COL ── */}
        <div className={styles.twoCol}>

          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Recent Activity</h2>
            {workoutsArray.length === 0 ? (
              <p className={styles.emptyState}>No recent workouts logged.</p>
            ) : (
              workoutsArray.slice(0, 4).map((w: any) => (
                <div key={`${w.workout_date}-${w.workout_id}`} className={styles.activityRow}>
                  <div>
                    <p className={styles.activityName}>{w.workout_name}</p>
                    <p className={styles.activityDate}>
                      {new Date(w.workout_date).toLocaleDateString('en-US', {
                        weekday: 'short', month: 'short', day: 'numeric'
                      })}
                    </p>
                  </div>
                  <span className={`${styles.activityBadge} ${styles.activityBadgeWorkout}`}>
                    {w.duration_minutes} min
                  </span>
                </div>
              ))
            )}
          </div>

          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Recent Expenses</h2>
            {expensesArray.length === 0 ? (
              <p className={styles.emptyState}>No recent expenses logged.</p>
            ) : (
              expensesArray.slice(0, 4).map((e: any) => (
                <div key={e.expense_id} className={styles.activityRow}>
                  <div>
                    <p className={styles.activityName}>{e.category}</p>
                    <p className={styles.activityDate}>
                      {new Date(e.spent_at).toLocaleDateString('en-US', {
                        weekday: 'short', month: 'short', day: 'numeric'
                      })}
                    </p>
                  </div>
                  <span className={`${styles.activityBadge} ${styles.activityBadgeExpense}`}>
                    -${parseFloat(e.amount).toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>

        </div>

        <div style={{ marginTop: 64 }}>

          {/* label divider */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20
          }}>
            <div style={{ flex: 1, height: 1, background: '#f1f5f9' }} />
            <span style={{
              fontSize: 10, fontWeight: 700, letterSpacing: '.14em',
              textTransform: 'uppercase', color: '#cbd5e1',
              whiteSpace: 'nowrap'
            }}>
              Account Settings
            </span>
            <div style={{ flex: 1, height: 1, background: '#f1f5f9' }} />
          </div>

          {/* ── DANGER ZONE ── */}
          <div style={{
            border: '1.5px solid rgba(239,68,68,.22)',
            borderRadius: 16,
            overflow: 'hidden',
            marginBottom: 48
          }}>

            {/* header strip */}
            <div style={{
              padding: '12px 22px',
              background: 'rgba(239,68,68,.04)',
              borderBottom: '1px solid rgba(239,68,68,.12)',
              display: 'flex', alignItems: 'center', gap: 10
            }}>
            </div>

            {/* body */}
            <div style={{ padding: '20px 22px', background: '#fff' }}>

              {deleteStep === 'idle' && (
                <div style={{
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'space-between', flexWrap: 'wrap', gap: 12
                }}>
                  <div>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      Delete Account
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                      Permanently removes your account and all associated data — goals, workouts,
                      sleep, mood, medicines, finances, contacts, classes and watchlist.
                    </p>
                  </div>
                  <button
                    onClick={() => setDeleteStep('confirm')}
                    style={{
                      flexShrink: 0,
                      display: 'flex', alignItems: 'center', gap: 6,
                      padding: '8px 16px',
                      border: '1.5px solid #fca5a5',
                      borderRadius: 8,
                      background: 'transparent',
                      color: '#dc2626',
                      fontSize: 12, fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all .15s'
                    }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLButtonElement).style.background = '#dc2626';
                      (e.currentTarget as HTMLButtonElement).style.color = '#fff';
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                      (e.currentTarget as HTMLButtonElement).style.color = '#dc2626';
                    }}
                  >
                    <Trash2 size={13} /> Delete Account
                  </button>
                </div>
              )}

              {deleteStep === 'confirm' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <p style={{ margin: '0 0 4px', fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      Are you absolutely sure?
                    </p>
                    <p style={{ margin: 0, fontSize: 12, color: '#64748b', lineHeight: 1.7 }}>
                      This will permanently delete all your goals, workouts, sleep logs, mood entries,
                      medicine courses, income & expenses, emergency contacts, class schedules,
                      watchlist, and your account. There is no undo.
                    </p>
                  </div>
                  <div>
                    <p style={{ margin: '0 0 6px', fontSize: 11, color: '#475569', fontWeight: 600 }}>
                      Type{' '}
                      <span style={{
                        fontFamily: 'monospace', fontSize: 11,
                        background: 'rgba(239,68,68,.08)', color: '#b91c1c',
                        padding: '2px 6px', borderRadius: 4
                      }}>
                        {CONFIRM_PHRASE}
                      </span>
                      {' '}to continue
                    </p>
                    <input
                      type="text"
                      value={deleteTyped}
                      onChange={e => setDeleteTyped(e.target.value)}
                      placeholder={CONFIRM_PHRASE}
                      autoFocus
                      style={{
                        width: '100%', maxWidth: 320,
                        padding: '8px 12px',
                        border: '1.5px solid #e2e8f0',
                        borderRadius: 8,
                        fontFamily: 'monospace', fontSize: 12,
                        outline: 'none', boxSizing: 'border-box'
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => { setDeleteStep('password'); setDeleteError(''); }}
                      disabled={deleteTyped !== CONFIRM_PHRASE}
                      style={{
                        padding: '8px 16px', borderRadius: 8, border: 'none',
                        background: deleteTyped === CONFIRM_PHRASE ? '#dc2626' : '#fca5a5',
                        color: '#fff', fontSize: 12, fontWeight: 700,
                        cursor: deleteTyped === CONFIRM_PHRASE ? 'pointer' : 'not-allowed',
                        transition: 'background .15s'
                      }}
                    >
                      Continue
                    </button>
                    <button
                      onClick={resetDelete}
                      style={{
                        padding: '8px 16px', borderRadius: 8,
                        border: '1.5px solid #e2e8f0', background: 'transparent',
                        color: '#64748b', fontSize: 12, fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {deleteStep === 'password' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <p style={{ margin: '0 0 4px', fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      Enter your password to confirm
                    </p>
                    <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                      One last step before everything is permanently deleted.
                    </p>
                  </div>
                  {deleteError && (
                    <div style={{
                      padding: '10px 14px',
                      background: 'rgba(239,68,68,.08)',
                      border: '1px solid rgba(239,68,68,.2)',
                      borderRadius: 8,
                      fontSize: 12, fontWeight: 600, color: '#dc2626'
                    }}>
                      {deleteError}
                    </div>
                  )}
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={e => setDeletePassword(e.target.value)}
                    placeholder="Your current password"
                    autoFocus
                    onKeyDown={e => e.key === 'Enter' && handleDeleteAccount()}
                    style={{
                      width: '100%', maxWidth: 320,
                      padding: '8px 12px',
                      border: '1.5px solid #e2e8f0',
                      borderRadius: 8,
                      fontSize: 13, outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={handleDeleteAccount}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '8px 16px', borderRadius: 8, border: 'none',
                        background: '#dc2626', color: '#fff',
                        fontSize: 12, fontWeight: 700, cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={13} /> Delete Everything
                    </button>
                    <button
                      onClick={resetDelete}
                      style={{
                        padding: '8px 16px', borderRadius: 8,
                        border: '1.5px solid #e2e8f0', background: 'transparent',
                        color: '#64748b', fontSize: 12, fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {deleteStep === 'deleting' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 0' }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%',
                    border: '2.5px solid rgba(239,68,68,.2)',
                    borderTopColor: '#ef4444',
                    animation: 'spin .7s linear infinite',
                    flexShrink: 0
                  }} />
                  <div>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#dc2626' }}>
                      Deleting your account…
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
                      Please don't close this tab.
                    </p>
                  </div>
                </div>
              )}

              {deleteStep === 'done' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 0' }}>
                  <span style={{ fontSize: 24 }}>👋</span>
                  <div>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      Account deleted successfully.
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
                      Redirecting you out…
                    </p>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>

      </div>
    </div>
  );
}