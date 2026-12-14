import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { EventsPage } from '@/pages/EventsPage';
import { EventDetailPage } from '@/pages/EventDetailPage';

export default function App() {
  const [openEventId, setOpenEventId] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <CalendarDays className="h-5 w-5" />
          </span>
          <button
            onClick={() => setOpenEventId(null)}
            className="text-lg font-bold text-slate-900 hover:text-blue-600 transition-colors"
          >
            Event RSVP
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {openEventId ? (
          <EventDetailPage eventId={openEventId} onBack={() => setOpenEventId(null)} />
        ) : (
          <EventsPage onOpenEvent={setOpenEventId} />
        )}
      </main>
    </div>
  );
}
