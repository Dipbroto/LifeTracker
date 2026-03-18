import React, { useState, useEffect } from 'react';

export default function Classes({ user }: { user: any }) {
  const [routine, setRoutine] = useState<any[]>([]);
  const [classesList, setClassesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({
    class_id: '',
    instructor: '',
    class_day: 'Monday',
    start_time: '',
    end_time: '',
    semester: ''
  });

  useEffect(() => {
    fetchData();
  }, [user.user_id]);

  const fetchData = async () => {
    try {
      const [routineRes, classesRes] = await Promise.all([
        fetch(`/api/organizes/${user.user_id}`),
        fetch('/api/classes')
      ]);
      const routineData = await routineRes.json();
      const classesData = await classesRes.json();
      
      setRoutine(Array.isArray(routineData) ? routineData : []);
      setClassesList(Array.isArray(classesData) ? classesData : []);
      
      if (Array.isArray(classesData) && classesData.length > 0) {
        setFormData(prev => ({ ...prev, class_id: classesData[0].class_id.toString() }));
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
      await fetch('/api/organizes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.user_id,
          class_id: formData.class_id,
          instructor: formData.instructor,
          class_day: formData.class_day,
          start_time: formData.start_time,
          end_time: formData.end_time,
          semester: formData.semester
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
        <h1 className="text-3xl font-bold text-zinc-900">Class Routine</h1>
        <p className="text-zinc-500 mt-2">Organize your classes and schedule.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Add to Routine</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Select Class</label>
              <select 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.class_id}
                onChange={e => setFormData({...formData, class_id: e.target.value})}
                required
              >
                {classesList.map(c => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.course_name} ({c.course_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Day of Week</label>
              <select 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.class_day}
                onChange={e => setFormData({...formData, class_day: e.target.value})}
              >
                <option value="Monday">Monday</option>
                <option value="Tuesday">Tuesday</option>
                <option value="Wednesday">Wednesday</option>
                <option value="Thursday">Thursday</option>
                <option value="Friday">Friday</option>
                <option value="Saturday">Saturday</option>
                <option value="Sunday">Sunday</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Start Time</label>
              <input 
                type="time" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.start_time}
                onChange={e => setFormData({...formData, start_time: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">End Time</label>
              <input 
                type="time" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.end_time}
                onChange={e => setFormData({...formData, end_time: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Instructor</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.instructor}
                onChange={e => setFormData({...formData, instructor: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">Semester</label>
              <input 
                type="text" 
                className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                value={formData.semester}
                onChange={e => setFormData({...formData, semester: e.target.value})}
              />
            </div>
          </div>
          <button 
            type="submit"
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
          >
            Add to Routine
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-100">
        <h2 className="text-xl font-semibold mb-4 text-zinc-800">Your Routine</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {routine.length === 0 ? (
            <p className="text-zinc-500 col-span-full">No classes added yet.</p>
          ) : (
            routine.map((c, i) => (
              <div key={i} className="p-4 border border-zinc-100 rounded-xl bg-zinc-50 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-bold text-lg text-zinc-800">{c.course_name}</h3>
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-700">
                      {c.class_type}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 mt-1">{c.course_code} • {c.credit} Credits</p>
                </div>
                <div className="mt-4 space-y-2 text-sm text-zinc-700">
                  <div className="flex justify-between">
                    <span className="font-medium">Schedule:</span>
                    <span>{c.class_day}, {c.start_time} - {c.end_time}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Location:</span>
                    <span>{c.building_name}, Room {c.room_number}</span>
                  </div>
                  {c.instructor && (
                    <div className="flex justify-between">
                      <span className="font-medium">Instructor:</span>
                      <span>{c.instructor}</span>
                    </div>
                  )}
                  {c.semester && (
                    <div className="flex justify-between">
                      <span className="font-medium">Semester:</span>
                      <span>{c.semester}</span>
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
