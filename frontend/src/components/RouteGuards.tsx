import type { UserRole } from "@placementos/shared";
import { Navigate, Outlet, Link } from "react-router-dom";
import { useAuth } from "../store/auth";

export function ProtectedRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="aurora-glass rounded-xl px-6 py-4 text-sm text-[var(--text-secondary)]">
          Loading PlacementOS session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export function RoleGuard({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <ForbiddenPage />;
  }
  return <Outlet />;
}

export function ForbiddenPage() {
  return (
    <div className="aurora-glass rounded-2xl p-8 max-w-lg mx-auto my-12 text-center space-y-3">
      <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">
        403 Forbidden
      </p>
      <h1 className="text-xl font-semibold">Access Restricted</h1>
      <p className="text-sm text-[var(--text-secondary)]">
        Your role does not have permission to view this section.
      </p>
      <Link to="/dashboard" className="aurora-btn-primary inline-block">
        Back to Dashboard
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="aurora-glass rounded-2xl p-8 max-w-lg mx-auto my-12 text-center space-y-3">
      <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
        404 Not Found
      </p>
      <h1 className="text-xl font-semibold">Page Not Found</h1>
      <p className="text-sm text-[var(--text-secondary)]">
        The requested route does not exist in PlacementOS.
      </p>
      <Link to="/dashboard" className="aurora-btn-primary inline-block">
        Back to Dashboard
      </Link>
    </div>
  );
}
