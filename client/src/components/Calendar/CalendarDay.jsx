export default function CalendarDay({ day, date, isCurrentMonth, isToday, instances, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`border-b border-r border-gray-100 p-1.5 min-h-[80px] cursor-pointer transition-all duration-200 group ${
        !isCurrentMonth
          ? 'bg-gray-50/60'
          : 'hover:bg-blue-50/40 hover:shadow-inner'
      }`}
    >
      <div className={`text-xs font-semibold mb-1 ${
        isToday
          ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white w-6 h-6 rounded-full flex items-center justify-center shadow-sm shadow-blue-500/30'
          : isCurrentMonth
            ? 'text-gray-700 group-hover:text-blue-600 transition-colors'
            : 'text-gray-300'
      }`}>
        {day}
      </div>

      <div className="space-y-0.5">
        {instances.slice(0, 3).map((inst) => (
          <div
            key={inst.instance_id}
            className={`text-[11px] px-1.5 py-0.5 rounded-md truncate font-medium transition-all ${
              inst.status === 'completed'
                ? 'line-through opacity-40'
                : 'group-hover:shadow-sm'
            }`}
            style={{
              backgroundColor: (inst.assignee_color || '#3b82f6') + '18',
              color: inst.assignee_color || '#3b82f6',
              borderLeft: `2px solid ${inst.assignee_color || '#3b82f6'}`,
            }}
          >
            {inst.title}
          </div>
        ))}
        {instances.length > 3 && (
          <div className="text-[11px] text-gray-400 pl-1 font-medium">+{instances.length - 3} more</div>
        )}
      </div>
    </div>
  );
}
