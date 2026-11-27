export default function Loading() {
  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 lg:px-6" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr_1fr]">
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded skeleton" />
          ))}
        </div>
        <div className="space-y-3">
          <div className="aspect-video rounded skeleton" />
          <div className="h-8 w-4/5 rounded skeleton" />
          <div className="h-4 w-full rounded skeleton" />
        </div>
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 rounded skeleton" />
          ))}
        </div>
      </div>
    </div>
  );
}
