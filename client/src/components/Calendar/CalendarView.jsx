import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import CalendarDay from './CalendarDay';
import DayDetailModal from './DayDetailModal';
import ChoreForm from '../Chores/ChoreForm';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function CalendarView() {
  const { apiFetch, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [currentDate, setCurrentDate] = useState(new Date());
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showChoreForm, setShowChoreForm] = useState(false);
  const [editingChore, setEditingChore] = useState(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  useEffect(() => {
    loadChores();
  }, [year, month]);

  async function loadChores() {
    setLoading(true);
    try {
      const data = await apiFetch(`/chores?month=${month}&year=${year}`);
      setInstances(
        isAdmin ? data : data.filter((inst) => inst.assigned_to === user?.id)
      );
    } catch (err) {
      console.error('Failed to load chores:', err);
    } finally {
      setLoading(false);
    }
  }

  function prevMonth() {
    setCurrentDate(new Date(year, month - 2, 1));
  }

  function nextMonth() {
    setCurrentDate(new Date(year, month, 1));
  }

  function goToToday() {
    setCurrentDate(new Date());
  }

  // Build calendar grid
  const firstDayOfMonth = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const daysInPrevMonth = new Date(year, month - 1, 0).getDate();

  const calendarDays = [];

  // Previous month trailing days
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    calendarDays.push({
      day: daysInPrevMonth - i,
      isCurrentMonth: false,
      date: null,
    });
  }

  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    calendarDays.push({
      day,
      isCurrentMonth: true,
      date: dateStr,
    });
  }

  // Next month leading days
  const remaining = 42 - calendarDays.length;
  for (let i = 1; i <= remaining; i++) {
    calendarDays.push({
      day: i,
      isCurrentMonth: false,
      date: null,
    });
  }

  // Group instances by date
  const instancesByDate = {};
  for (const inst of instances) {
    if (!instancesByDate[inst.date]) instancesByDate[inst.date] = [];
    instancesByDate[inst.date].push(inst);
  }

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  function handleDayClick(dateStr) {
    if (dateStr) setSelectedDate(dateStr);
  }

  function handleAddChore(dateStr) {
    setEditingChore(null);
    setShowChoreForm(true);
    if (dateStr) setSelectedDate(dateStr);
  }

  function handleEditChore(chore) {
    setEditingChore(chore);
    setShowChoreForm(true);
  }

  async function handleToggleInstance(instanceId) {
    try {
      await apiFetch(`/chores/instances/${instanceId}/toggle`, { method: 'PATCH' });
      loadChores();
    } catch (err) {
      console.error('Failed to toggle:', err);
    }
  }

  async function handleDeleteChore(choreId) {
    try {
      await apiFetch(`/chores/${choreId}`, { method: 'DELETE' });
      loadChores();
      setSelectedDate(null);
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  }

  function handleChoreSaved() {
    setShowChoreForm(false);
    setEditingChore(null);
    loadChores();
  }

  return (
    <div className="flex-1 flex flex-col p-6 overflow-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            {MONTH_NAMES[month - 1]}{' '}
            <span className="text-gray-400 font-bold">{year}</span>
          </h2>
          <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-lg hover:bg-white hover:shadow-sm text-gray-600 transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={goToToday}
              className="px-3 py-1 text-sm font-semibold text-blue-600 hover:bg-white hover:shadow-sm rounded-lg transition-all"
            >
              Today
            </button>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-lg hover:bg-white hover:shadow-sm text-gray-600 transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
        {isAdmin && (
          <button
            onClick={() => handleAddChore(null)}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 active:scale-[0.98] flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Task
          </button>
        )}
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50/50">
          {DAYS_OF_WEEK.map((day) => (
            <div key={day} className="px-2 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">
              {day}
            </div>
          ))}
        </div>

        {/* Day cells */}
        {loading ? (
          <div className="flex items-center justify-center h-96">
            <div className="flex flex-col items-center gap-3">
              <svg className="animate-spin w-8 h-8 text-blue-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              <span className="text-sm text-gray-400">Loading calendar...</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-7 grid-rows-6 flex-1" style={{ minHeight: '480px' }}>
            {calendarDays.map((dayInfo, index) => (
              <CalendarDay
                key={index}
                day={dayInfo.day}
                date={dayInfo.date}
                isCurrentMonth={dayInfo.isCurrentMonth}
                isToday={dayInfo.date === todayStr}
                instances={dayInfo.date ? (instancesByDate[dayInfo.date] || []) : []}
                onClick={() => handleDayClick(dayInfo.date)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Day Detail Modal */}
      {selectedDate && !showChoreForm && (
        <DayDetailModal
          date={selectedDate}
          instances={instancesByDate[selectedDate] || []}
          onClose={() => setSelectedDate(null)}
          onToggle={handleToggleInstance}
          onAddChore={() => handleAddChore(selectedDate)}
          onEditChore={handleEditChore}
          onDeleteChore={handleDeleteChore}
        />
      )}

      {/* Chore Form Modal */}
      {showChoreForm && (
        <ChoreForm
          initialDate={selectedDate}
          editingChore={editingChore}
          onClose={() => { setShowChoreForm(false); setEditingChore(null); }}
          onSaved={handleChoreSaved}
        />
      )}
    </div>
  );
}
