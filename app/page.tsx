import MonitoringSystem from '@/components/monitoring-system';
import AuthGuard from '@/components/auth-guard';

export default function Home() {
  return (
    <main className="min-h-screen">
      <AuthGuard>
        <MonitoringSystem />
      </AuthGuard>
    </main>
  );
}
