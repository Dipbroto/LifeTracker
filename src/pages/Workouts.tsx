import React, { useState, useEffect } from 'react';

export default function Workouts({ user }: { user: any }) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [workoutTypes, setWorkoutTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({
    workout_id: '',
    reps: '',
    sets: '',
    weight_kg: '',
    duration_minutes: '',
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [typesRes, sessionsRes] = await Promise.all([
        fetch('/api/workouts'),
        fetch(`/api/workout-sessions/${user.user_id}`)
      ]);
      const types = await typesRes.json();
      const sessionsData = await sessionsRes.json();
      
      setWorkoutTypes(Array.isArray(types) ? types : []);
      if (Array.isArray(types) && types.length > 0) {
        setFormData(prev => ({ ...prev, workout_id: types[0].workout_id.toString() }));
      }
      setSessions(Array.isArray(sessionsData) ? sessionsData : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/workout-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.user_id,
          ...formData,
          reps: formData.reps ? parseInt(formData.reps) : null,
          sets: formData.sets ? parseInt(formData.sets) : null,
          weight_kg: formData.weight_kg ? parseFloat(formData.weight_kg) : null,
          duration_minutes: formData.duration_minutes ? parseInt(formData.duration_minutes) : null,
        })
      });
      setFormData({ ...formData, reps: '', sets: '', weight_kg: '', duration_minutes: '', notes: '' });
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900">Workouts</h1>
        <p className="text-zinc-500 mt-2">Track your fitness journey.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Log Session</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Workout Type</label>
              <select 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                value={formData.workout_id}
                onChange={e => setFormData({...formData, workout_id: e.target.value})}
                required
              >
                {workoutTypes.map(w => (
                  <option key={w.workout_id} value={w.workout_id}>{w.workout_name} ({w.muscle_group})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Duration (minutes)</label>
              <input 
                type="number" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                value={formData.duration_minutes}
                onChange={e => setFormData({...formData, duration_minutes: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Sets</label>
              <input 
                type="number" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                value={formData.sets}
                onChange={e => setFormData({...formData, sets: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Reps</label>
              <input 
                type="number" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                value={formData.reps}
                onChange={e => setFormData({...formData, reps: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Weight (kg)</label>
              <input 
                type="number" step="0.1"
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                value={formData.weight_kg}
                onChange={e => setFormData({...formData, weight_kg: e.target.value})}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Notes</label>
            <textarea 
              className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              rows={2}
              value={formData.notes}
              onChange={e => setFormData({...formData, notes: e.target.value})}
            />
          </div>
          <button 
            type="submit"
            className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium"
          >
            Save Session
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Recent Sessions</h2>
        <div className="space-y-4">
          {sessions.length === 0 ? (
            <p className="text-zinc-500">No workouts logged yet.</p>
          ) : (
            sessions.map((s, i) => (
              <div key={i} className="p-4 border border-zinc-100 rounded-xl bg-zinc-50">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg text-zinc-800">{s.workout_name}</h3>
                    <p className="text-sm text-zinc-500">
                      {new Date(s.workout_date).toLocaleDateString()} • {s.muscle_group}
                    </p>
                  </div>
                  <div className="text-right text-sm text-zinc-600">
                    {s.duration_minutes && <span>{s.duration_minutes} mins</span>}
                  </div>
                </div>
                <div className="mt-3 flex gap-4 text-sm font-medium text-zinc-700">
                  {s.sets && <span>Sets: {s.sets}</span>}
                  {s.reps && <span>Reps: {s.reps}</span>}
                  {s.weight_kg && <span>Weight: {s.weight_kg}kg</span>}
                </div>
                {s.notes && <p className="mt-2 text-sm text-zinc-500">{s.notes}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
