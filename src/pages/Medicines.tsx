import React, { useState, useEffect } from 'react';

export default function Medicines({ user }: { user: any }) {
  const [takes, setTakes] = useState<any[]>([]);
  const [medicinesList, setMedicinesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({
    medicine_id: '',
    frequency: '',
    dosage: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: '',
    reminder_time: '',
    prescribed_by: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [takesRes, medicinesRes] = await Promise.all([
        fetch(`/api/takes/${user.user_id}`),
        fetch('/api/medicines')
      ]);
      const takesData = await takesRes.json();
      const medicinesData = await medicinesRes.json();
      
      setTakes(Array.isArray(takesData) ? takesData : []);
      setMedicinesList(Array.isArray(medicinesData) ? medicinesData : []);
      
      if (Array.isArray(medicinesData) && medicinesData.length > 0) {
        setFormData(prev => ({ ...prev, medicine_id: medicinesData[0].medicine_id.toString() }));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/takes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.user_id,
          medicine_id: formData.medicine_id,
          frequency: formData.frequency,
          dosage: formData.dosage,
          start_date: formData.start_date,
          end_date: formData.end_date || null,
          reminder_time: formData.reminder_time || null,
          prescribed_by: formData.prescribed_by
        })
      });
      fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900">Medicines</h1>
        <p className="text-zinc-500 mt-2">Track your prescriptions and supplements.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Add Medicine</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Select Medicine</label>
              <select 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.medicine_id}
                onChange={e => setFormData({...formData, medicine_id: e.target.value})}
                required
              >
                {medicinesList.map(m => (
                  <option key={m.medicine_id} value={m.medicine_id}>
                    {m.medicine_name} ({m.medicine_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Dosage</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.dosage}
                onChange={e => setFormData({...formData, dosage: e.target.value})}
                placeholder="e.g. 500mg, 1 tablet"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Frequency</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.frequency}
                onChange={e => setFormData({...formData, frequency: e.target.value})}
                placeholder="e.g. Twice a day, After meals"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Reminder Time</label>
              <input 
                type="time" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.reminder_time}
                onChange={e => setFormData({...formData, reminder_time: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Start Date</label>
              <input 
                type="date" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.start_date}
                onChange={e => setFormData({...formData, start_date: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">End Date (Optional)</label>
              <input 
                type="date" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.end_date}
                onChange={e => setFormData({...formData, end_date: e.target.value})}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-zinc-700 mb-1">Prescribed By</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.prescribed_by}
                onChange={e => setFormData({...formData, prescribed_by: e.target.value})}
                placeholder="e.g. Dr. Smith"
              />
            </div>
          </div>
          <button 
            type="submit"
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
          >
            Add Medicine
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Your Medicines</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {takes.length === 0 ? (
            <p className="text-zinc-500 col-span-full">No medicines added yet.</p>
          ) : (
            takes.map((t, i) => (
              <div key={i} className="p-4 border border-zinc-100 rounded-xl bg-zinc-50 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-bold text-lg text-zinc-800">{t.medicine_name}</h3>
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-teal-100 text-teal-700">
                      {t.medicine_type}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 mt-1">{t.description}</p>
                </div>
                <div className="mt-4 space-y-2 text-sm text-zinc-700">
                  {t.dosage && (
                    <div className="flex justify-between">
                      <span className="font-medium">Dosage:</span>
                      <span>{t.dosage}</span>
                    </div>
                  )}
                  {t.frequency && (
                    <div className="flex justify-between">
                      <span className="font-medium">Frequency:</span>
                      <span>{t.frequency}</span>
                    </div>
                  )}
                  {t.reminder_time && (
                    <div className="flex justify-between">
                      <span className="font-medium">Reminder Time:</span>
                      <span>{t.reminder_time}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="font-medium">Duration:</span>
                    <span>
                      {new Date(t.start_date).toLocaleDateString()} 
                      {t.end_date ? ` - ${new Date(t.end_date).toLocaleDateString()}` : ' (Ongoing)'}
                    </span>
                  </div>
                  {t.prescribed_by && (
                    <div className="flex justify-between">
                      <span className="font-medium">Prescribed By:</span>
                      <span>{t.prescribed_by}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
