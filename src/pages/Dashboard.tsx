import { useEffect, useState } from 'react';
import { Activity, Moon, DollarSign, Smile } from 'lucide-react';
import styles from '../styles/dashboard.module.css';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export default function Dashboard({ user }: { user: any }) {
  const [stats, setStats] = useState<any>({
    moods: [],
    sleep: [],
    finance: {},
    financeList: { income: [], expenses: [] },
    workouts: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/mood-status/${user.user_id}`,  { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/sleep/${user.user_id}`,         { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/finance/summary/${user.user_id}`,{ headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/finance/${user.user_id}`,       { headers: authHeaders() }).then(r => r.json()),
      fetch(`/api/workout-sessions/${user.user_id}`,{ headers: authHeaders() }).then(r => r.json())
    ]).then(([moods, sleep, financeSummary, financeList, workouts]) => {
      setStats({ moods, sleep, finance: financeSummary, financeList, workouts });
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, [user.user_id]);

  const recentMood    = Array.isArray(stats.moods)   ? stats.moods[0]    : undefined;
  const recentSleep   = Array.isArray(stats.sleep)   ? stats.sleep[0]    : undefined;
  const workoutsArray = Array.isArray(stats.workouts) ? stats.workouts    : [];
  const recentWorkout = workoutsArray[0];
  const expensesArray = Array.isArray(stats.financeList?.expenses)
    ? stats.financeList.expenses : [];

  const balance       = parseFloat(stats.finance?.balance       ?? 0);
  const totalIncome   = parseFloat(stats.finance?.total_income  ?? 0);
  const totalExpenses = parseFloat(stats.finance?.total_expenses ?? 0);

  const currentMonthLabel = new Date().toLocaleString('en-US', {
    month: 'long', year: 'numeric'
  });

  const hour     = new Date().getHours();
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

        {}
        <div className={styles.hero}>
          <span className={styles.heroBadge}>Dashboard</span>
          <h1 className={styles.heroTitle}>
            {greeting},{' '}
            <em>{user.first_name}</em>!
          </h1>
          <p className={styles.heroSub}>
            Here's a summary of your health and activity today.
          </p>
        </div>

        {}
        <div className={styles.statGrid}>

          {}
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
                <p className={styles.statSub}>
                  Intensity {recentMood.intensity_level}/10
                </p>
              )}
            </div>
          </div>

          {}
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
                <p className={styles.statSub}>
                  Quality {recentSleep.quality_score}/10
                </p>
              )}
            </div>
          </div>

          {}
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
                <p className={styles.statSub}>
                  {recentWorkout.duration_minutes} mins
                </p>
              )}
            </div>
          </div>

          {}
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

        {}
        <div className={styles.twoCol}>

          {/* Recent Workouts */}
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Recent Activity</h2>
            {workoutsArray.length === 0 ? (
              <p className={styles.emptyState}>No recent workouts logged.</p>
            ) : (
              workoutsArray.slice(0, 4).map((w: any) => (
                <div
                  key={`${w.workout_date}-${w.workout_id}`}
                  className={styles.activityRow}
                >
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

          {}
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

      </div>
    </div>
  );
}