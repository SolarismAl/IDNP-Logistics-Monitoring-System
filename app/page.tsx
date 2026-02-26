import MonitoringSystem from '@/components/monitoring-system';
import AuthGuard from '@/components/auth-guard';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f8f9fa]">
      <AuthGuard>
        <MonitoringSystem />
      </AuthGuard>
    </main>
  );
}
