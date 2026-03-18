import React, { useState, useEffect } from 'react';

export default function Sleep({ user }: { user: any }) {
  const [sleepLogs, setSleepLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({
    start_time: '',
    end_time: '',
    quality_score: 5,
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/sleep/${user.user_id}`);
      const data = await res.json();
      setSleepLogs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/sleep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.user_id,
          ...formData
        })
      });
      setFormData({ start_time: '', end_time: '', quality_score: 5, notes: '' });
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900">Sleep Tracker</h1>
        <p className="text-zinc-500 mt-2">Log your sleep duration and quality.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Log Sleep</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Fell Asleep At</label>
              <input 
                type="datetime-local" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                value={formData.start_time}
                onChange={e => setFormData({...formData, start_time: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Woke Up At</label>
              <input 
                type="datetime-local" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                value={formData.end_time}
                onChange={e => setFormData({...formData, end_time: e.target.value})}
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Quality Score (1-10): {formData.quality_score}</label>
            <input 
              type="range" 
              min="1" max="10" 
              className="w-full mt-2"
              value={formData.quality_score}
              onChange={e => setFormData({...formData, quality_score: parseInt(e.target.value)})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Notes (Optional)</label>
            <textarea 
              className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              rows={3}
              value={formData.notes}
              onChange={e => setFormData({...formData, notes: e.target.value})}
              placeholder="How did you sleep?"
            />
          </div>
          <button 
            type="submit"
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            Save Log
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Recent Logs</h2>
        <div className="space-y-4">
          {sleepLogs.length === 0 ? (
            <p className="text-zinc-500">No sleep logged yet.</p>
          ) : (
            sleepLogs.map((s, i) => {
              const start = new Date(s.start_time);
              const end = new Date(s.end_time);
              const durationHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
              
              return (
                <div key={i} className="p-4 border border-zinc-100 rounded-xl bg-zinc-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-lg text-zinc-800">{new Date(s.sleep_date).toLocaleDateString()}</h3>
                      <p className="text-sm text-zinc-500">
                        {start.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - {end.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="block px-3 py-1 bg-white border border-zinc-200 rounded-full text-sm font-medium text-zinc-600">
                        {durationHours.toFixed(1)} hrs
                      </span>
                      <span className="block mt-1 text-xs text-zinc-500">Quality: {s.quality_score}/10</span>
                    </div>
                  </div>
                  {s.notes && <p className="mt-3 text-zinc-700">{s.notes}</p>}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
