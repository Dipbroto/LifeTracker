import React, { useState, useEffect } from 'react';

export default function Goals({ user }: { user: any }) {
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({
    goal_title: '',
    goal_type: '',
    priority_level: 'Medium',
    end_date: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/goals/${user.user_id}`);
      const data = await res.json();
      setGoals(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      setFormData({ goal_title: '', goal_type: '', priority_level: 'Medium', end_date: '' });
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900">Goals</h1>
        <p className="text-zinc-500 mt-2">Set and track your personal goals.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Add New Goal</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Goal Title</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                value={formData.goal_title}
                onChange={e => setFormData({...formData, goal_title: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Category / Type</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                value={formData.goal_type}
                onChange={e => setFormData({...formData, goal_type: e.target.value})}
                placeholder="e.g., Fitness, Career, Personal"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Priority Level</label>
              <select 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                value={formData.priority_level}
                onChange={e => setFormData({...formData, priority_level: e.target.value})}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Target Date</label>
              <input 
                type="date" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none"
                value={formData.end_date}
                onChange={e => setFormData({...formData, end_date: e.target.value})}
              />
            </div>
          </div>
          <button 
            type="submit"
            className="px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors font-medium"
          >
            Create Goal
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Your Goals</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.length === 0 ? (
            <p className="text-zinc-500 col-span-full">No goals set yet.</p>
          ) : (
            goals.map((g, i) => (
              <div key={i} className="p-4 border border-zinc-100 rounded-xl bg-zinc-50 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-bold text-lg text-zinc-800">{g.goal_title}</h3>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      g.priority_level === 'Critical' ? 'bg-red-100 text-red-700' :
                      g.priority_level === 'High' ? 'bg-orange-100 text-orange-700' :
                      g.priority_level === 'Medium' ? 'bg-blue-100 text-blue-700' :
                      'bg-zinc-200 text-zinc-700'
                    }`}>
                      {g.priority_level}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 mt-1">{g.goal_type}</p>
                </div>
                <div className="mt-4 flex gap-4 text-sm font-medium text-zinc-700">
                  {g.end_date && <span>Target: {new Date(g.end_date).toLocaleDateString()}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
