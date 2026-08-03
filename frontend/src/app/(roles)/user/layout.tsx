import { ProtectedRoute } from "@/components/layout/ProtectedRoute";

export default function UserLayout({ children }: { children: React.ReactNode }) {
  // Allow 'guest' so they can access /user/identity to register
  return (
    <ProtectedRoute allowedRoles={['user', 'guest', 'admin', 'issuer', 'verifier']}>
      {children}
    </ProtectedRoute>
  );
}
