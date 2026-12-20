import Dashboard from '@/components/Dashboard';

// Access is enforced server-side in src/proxy.ts.
export default function Home() {
  return (
    <main>
      <Dashboard />
    </main>
  );
}
