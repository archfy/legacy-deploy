export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 rounded w-1/4" style={{ background: 'rgba(255,255,255,0.05)' }} />
      <div className="h-4 rounded w-1/2" style={{ background: 'rgba(255,255,255,0.03)' }} />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-24 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)' }} />
        ))}
      </div>
      <div className="h-72 rounded-xl mt-4" style={{ background: 'rgba(255,255,255,0.03)' }} />
    </div>
  )
}
