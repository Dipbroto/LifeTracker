import { useEffect, useState } from 'react';
import { Activity, Moon, DollarSign, Smile } from 'lucide-react';

export default function Dashboard({ user }: { user: any }) {
  const [stats, setStats] = useState<any>({
    moods:        [],
    sleep:        [],
    finance:      {},
    financeList:  { income: [], expenses: [] },
    workouts:     []
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/mood-status/${user.user_id}`).then(res => res.json()),
      fetch(`/api/sleep/${user.user_id}`).then(res => res.json()),
      fetch(`/api/finance/summary/${user.user_id}`).then(res => res.json()),
      fetch(`/api/finance/${user.user_id}`).then(res => res.json()),
      fetch(`/api/workout-sessions/${user.user_id}`).then(res => res.json())
    ]).then(([moods, sleep, financeSummary, financeList, workouts]) => {
      setStats({ moods, sleep, finance: financeSummary, financeList, workouts });
    }).catch(console.error);
  }, [user.user_id]);

  const recentMood    = Array.isArray(stats.moods)    ? stats.moods[0]    : undefined;
  const recentSleep   = Array.isArray(stats.sleep)    ? stats.sleep[0]    : undefined;
  const workoutsArray = Array.isArray(stats.workouts) ? stats.workouts    : [];
  const recentWorkout = workoutsArray[0];

  const expensesArray = Array.isArray(stats.financeList?.expenses)
    ? stats.financeList.expenses : [];

  const balance       = parseFloat(stats.finance?.balance        ?? 0);
  const totalIncome   = parseFloat(stats.finance?.total_income   ?? 0);
  const totalExpenses = parseFloat(stats.finance?.total_expenses ?? 0);

  const currentMonthLabel = new Date().toLocaleString('en-US', {
    month: 'long', year: 'numeric'
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-zinc-900">
        Welcome back, {user.first_name}!
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

        {/* Mood Card */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-100 flex items-center">
          <div className="p-4 bg-emerald-100 text-emerald-600 rounded-xl mr-4">
            <Smile size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Latest Mood</p>
            <h3 className="text-xl font-bold text-zinc-800">
              {recentMood ? recentMood.mood_type : 'Not logged'}
            </h3>
            {recentMood && (
              <p className="text-xs text-zinc-400 mt-1">
                Intensity: {recentMood.intensity_level}/10
              </p>
            )}
          </div>
        </div>

        {/* Sleep Card */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-100 flex items-center">
          <div className="p-4 bg-indigo-100 text-indigo-600 rounded-xl mr-4">
            <Moon size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Last Sleep</p>
            <h3 className="text-xl font-bold text-zinc-800">
              {recentSleep
                ? `${recentSleep.quality_score}/10 Quality`
                : 'Not logged'}
            </h3>
          </div>
        </div>

        {/* Workout Card */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-100 flex items-center">
          <div className="p-4 bg-orange-100 text-orange-600 rounded-xl mr-4">
            <Activity size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Recent Workout</p>
            <h3 className="text-xl font-bold text-zinc-800">
              {recentWorkout ? recentWorkout.workout_name : 'Not logged'}
            </h3>
            {recentWorkout && (
              <p className="text-xs text-zinc-400 mt-1">
                {recentWorkout.duration_minutes} mins
              </p>
            )}
          </div>
        </div>

        {/* Finance Card */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-100 flex items-center">
          <div className="p-4 bg-blue-100 text-blue-600 rounded-xl mr-4">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">
              Balance · {currentMonthLabel}
            </p>
            <h3 className={`text-xl font-bold ${
              balance >= 0 ? 'text-emerald-600' : 'text-red-600'
            }`}>
              {balance >= 0 ? '+' : ''}${balance.toFixed(2)}
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              +${totalIncome.toFixed(2)} / -${totalExpenses.toFixed(2)}
            </p>
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">

        {/* Recent Workouts */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-100">
          <h2 className="text-lg font-bold text-zinc-800 mb-4">Recent Activity</h2>
          <div className="space-y-4">
            {workoutsArray.slice(0, 3).map((w: any) => (
              <div
                key={w.workout_date + w.workout_id}
                className="flex justify-between items-center py-2 border-b border-zinc-50 last:border-0"
              >
                <div>
                  <p className="font-medium text-zinc-800">{w.workout_name}</p>
                  <p className="text-xs text-zinc-500">
                    {new Date(w.workout_date).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-sm font-semibold text-zinc-600">
                  {w.duration_minutes} min
                </span>
              </div>
            ))}
            {workoutsArray.length === 0 && (
              <p className="text-zinc-500 text-sm">No recent workouts.</p>
            )}
          </div>
        </div>

        {/* Recent Expenses */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-100">
          <h2 className="text-lg font-bold text-zinc-800 mb-4">Recent Expenses</h2>
          <div className="space-y-4">
            {expensesArray.slice(0, 3).map((e: any) => (
              <div
                key={e.expense_id}
                className="flex justify-between items-center py-2 border-b border-zinc-50 last:border-0"
              >
                <div>
                  <p className="font-medium text-zinc-800">{e.category}</p>
                  <p className="text-xs text-zinc-500">
                    {new Date(e.spent_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-sm font-semibold text-red-500">
                  -${parseFloat(e.amount).toFixed(2)}
                </span>
              </div>
            ))}
            {expensesArray.length === 0 && (
              <p className="text-zinc-500 text-sm">No recent expenses.</p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}