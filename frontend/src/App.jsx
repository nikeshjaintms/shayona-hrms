import { useEffect, useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/badge';
import { SHAYONA_PALETTE, SIDEBAR_GROUPS } from '@/theme/themeConfig';

function App() {
  const [activeItem, setActiveItem] = useState('overview');
  const [apiStatus, setApiStatus] = useState('checking');

  const activeLabel = useMemo(() => {
    for (const group of SIDEBAR_GROUPS) {
      const match = group.items.find((item) => item.id === activeItem);
      if (match) return match.label;
    }
    return 'Overview';
  }, [activeItem]);

  useEffect(() => {
    let isMounted = true;

    fetch('/api/health')
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error('API error'))
      )
      .then((data) => {
        if (isMounted && data?.status === 'connected') {
          setApiStatus('connected');
        } else if (isMounted) {
          setApiStatus('standby');
        }
      })
      .catch(() => {
        if (isMounted) setApiStatus('standby');
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <AppLayout
      activeItem={activeItem}
      activeLabel={activeLabel}
      onSelectItem={setActiveItem}
      apiStatus={apiStatus}
    >
      <section
        aria-label="Theme Layout Container"
        className="flex flex-1 items-center justify-center"
      >
        <div className="w-full max-w-[680px] rounded-2xl border border-border bg-card p-6 text-center shadow-md sm:p-8">
          <Badge className="mb-4 px-3.5 py-1 tracking-wider uppercase">
            shadcn/ui Theme Shell Ready
          </Badge>

          <h2 className="mb-2 text-2xl font-bold text-foreground">
            {activeLabel}
          </h2>

          <p className="mx-auto mb-6 max-w-[480px] text-sm text-muted-foreground">
            Shayona Glass Decor Tailwind + shadcn/ui theme shell is active with
            Header, Sidebar, and Footer. Individual module pages can be built
            inside this container.
          </p>

          <div className="grid grid-cols-2 gap-3 border-t border-border pt-5 sm:grid-cols-4">
            {SHAYONA_PALETTE.map((swatch) => (
              <div
                key={swatch.token}
                className="flex flex-col items-center gap-2 rounded-xl border border-border bg-[#f8fcfe] px-2 py-3"
              >
                <span
                  aria-hidden="true"
                  className="h-7 w-7 rounded-full shadow-xs"
                  style={{ backgroundColor: swatch.hex }}
                />
                <span className="text-xs font-semibold text-foreground">
                  {swatch.name}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {swatch.hex}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </AppLayout>
  );
}

export default App;
