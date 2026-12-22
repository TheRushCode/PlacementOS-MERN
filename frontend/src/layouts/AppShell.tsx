import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UserRole } from "@placementos/shared";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Video,
  X,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type { NotificationEntity } from "../types/api";
import { Modal } from "../components/ui/Modal";
import { useToast } from "../components/ui/Toast";

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  roles: UserRole[];
}

const ALL_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "DEPARTMENT_STAFF",
  "RECRUITER",
  "STUDENT",
];

const STAFF_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "DEPARTMENT_STAFF",
  "RECRUITER",
];

const NAV_ITEMS: NavItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    roles: ALL_ROLES,
  },
  {
    to: "/colleges",
    label: "Colleges",
    icon: <GraduationCap className="h-4 w-4 shrink-0" />,
    roles: ["SUPER_ADMIN"],
  },
  {
    to: "/settings/college",
    label: "College Setup",
    icon: <Settings className="h-4 w-4 shrink-0" />,
    roles: ["COLLEGE_ADMIN", "PLACEMENT_OFFICER"],
  },
  {
    to: "/catalogs",
    label: "Catalogs",
    icon: <BookOpen className="h-4 w-4 shrink-0" />,
    roles: STAFF_ROLES,
  },
  {
    to: "/candidates",
    label: "Candidates",
    icon: <Users className="h-4 w-4 shrink-0" />,
    roles: STAFF_ROLES,
  },
  {
    to: "/companies",
    label: "Companies",
    icon: <Building2 className="h-4 w-4 shrink-0" />,
    roles: ["SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER", "RECRUITER"],
  },
  {
    to: "/jobs",
    label: "Jobs",
    icon: <Briefcase className="h-4 w-4 shrink-0" />,
    roles: ALL_ROLES,
  },
  {
    to: "/drives",
    label: "Drives",
    icon: <Calendar className="h-4 w-4 shrink-0" />,
    roles: ALL_ROLES,
  },
  {
    to: "/applications",
    label: "Applications",
    icon: <FileCheck2 className="h-4 w-4 shrink-0" />,
    roles: ALL_ROLES,
  },
  {
    to: "/interviews",
    label: "Interviews",
    icon: <Video className="h-4 w-4 shrink-0" />,
    roles: ALL_ROLES,
  },
  {
    to: "/offers",
    label: "Offers",
    icon: <Award className="h-4 w-4 shrink-0" />,
    roles: ALL_ROLES,
  },
  {
    to: "/reports",
    label: "Reports",
    icon: <BarChart3 className="h-4 w-4 shrink-0" />,
    roles: STAFF_ROLES,
  },
];

export function AppShell() {
  const { user, college, dark, toggleTheme, logout } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const visibleNav = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role)
  );

  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      apiRequest<{
        items: NotificationEntity[];
        unreadCount: number;
      }>("/notifications?limit=15"),
    enabled: Boolean(user && user.collegeId),
    refetchInterval: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () =>
      apiRequest("/notifications/read-all", { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      pushToast("success", "All notifications marked as read.");
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
    onSuccess: async () => {
      setPwModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      pushToast("success", "Password updated. Please sign in again.");
      await logout();
      navigate("/login");
    },
    onError: (err: Error) => {
      pushToast("error", err.message);
    },
  });

  function handleQuickSearch(e: FormEvent) {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    if (user?.role === "STUDENT") {
      navigate(`/jobs?search=${encodeURIComponent(q)}`);
    } else {
      navigate(`/candidates?search=${encodeURIComponent(q)}`);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const notifications = notificationsQuery.data?.items ?? [];

  const renderNavLinks = (onClick?: () => void) => (
    <nav className="flex-1 px-2.5 py-4 space-y-0.5 overflow-y-auto">
      {!collapsed && (
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Workspace
        </p>
      )}
      {visibleNav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
              isActive
                ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium border border-[var(--border-subtle)] rounded-lg"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/60 rounded-lg border border-transparent"
            }`
          }
          title={collapsed ? item.label : undefined}
        >
          {item.icon}
          {!collapsed && <span className="truncate">{item.label}</span>}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] z-20 transition-all duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-lg bg-[#18181B] dark:bg-[#242424] border border-[var(--border-strong)] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="font-semibold tracking-tight text-sm truncate">
                PlacementOS
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavLinks()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2 }}
              className="bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] relative z-10 w-64 h-full flex flex-col"
            >
              <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-subtle)]">
                <span className="font-semibold text-sm">PlacementOS</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1 rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNavLinks(() => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleQuickSearch} className="relative flex-1 hidden sm:block">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={
                  user?.role === "STUDENT"
                    ? "Quick search jobs..."
                    : "Quick search candidates..."
                }
                className="aurora-input w-full py-1.5 text-xs"
                style={{ paddingLeft: "2.25rem", paddingRight: "3rem" }}
              />
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                ⌘K
              </kbd>
            </form>
          </div>

          <div className="flex items-center gap-2">
            {college && (
              <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                {college.code} • {college.name}
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              aria-label="Toggle theme"
              title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {dark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--text-primary)]" />
              )}
            </button>

            {/* Notifications Bell Popover */}
            {user?.collegeId && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] relative cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#3B82F6] text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] absolute right-0 mt-2 w-80 rounded-xl shadow-lg p-3 z-40">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                      <span className="text-xs font-semibold">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          className="text-[11px] text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n._id}
                            onClick={() => {
                              if (!n.isRead) markReadMutation.mutate(n._id);
                            }}
                            className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                              n.isRead
                                ? "border-transparent bg-[var(--bg-elevated)]/60 opacity-75"
                                : "border-[#3B82F6]/30 bg-[#3B82F6]/10"
                            }`}
                          >
                            <div className="font-medium">{n.title}</div>
                            <p className="text-[var(--text-secondary)] mt-0.5">
                              {n.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User Info + Actions */}
            <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
              <div className="hidden sm:block text-right leading-tight">
                <div className="text-xs font-semibold">{user?.name}</div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {user?.role.replaceAll("_", " ")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPwModalOpen(true)}
                className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                title="Change Password"
                aria-label="Change Password"
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="p-2 rounded-lg hover:bg-rose-500/10 text-rose-500 dark:text-rose-400 cursor-pointer"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <Modal
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Change Password"
        subtitle="Updating your password will sign out active sessions."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            changePasswordMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="aurora-input w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              New Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="aurora-input w-full"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwModalOpen(false)}
              className="aurora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="aurora-btn-primary"
            >
              {changePasswordMutation.isPending ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}