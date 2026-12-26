import { createContext, useState, type ReactNode } from 'react';

export const ReadingArea = createContext<{ viewport: HTMLElement | null; dock: HTMLDivElement | null }>({
  viewport: null, dock: null,
});

export function ReadingViewport({ children }: { children: ReactNode }) {
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  return <ReadingArea value={{ viewport, dock }}>
    <main ref={setViewport} className="panel-viewport">{children}</main>
    <div ref={setDock} className="panel-dock" />
  </ReadingArea>;
}
