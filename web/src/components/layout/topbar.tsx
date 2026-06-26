'use client';

import { usePathname } from 'next/navigation';

const titles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/connections': 'Connections',
  '/resources': 'Resources',
  '/activity': 'Activity',
  '/settings': 'Settings',
};

export function Topbar() {
  const pathname = usePathname();

  const title = Object.entries(titles).find(([path]) =>
    pathname.startsWith(path)
  )?.[1] ?? 'InfraWeave';

  return (
    <header className="h-14 border-b border-border flex items-center px-6">
      <h1 className="text-lg font-medium">{title}</h1>
    </header>
  );
}
