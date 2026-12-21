import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import {
  NotFoundPage,
  ProtectedRoute,
  RoleGuard,
} from "./components/RouteGuards";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ToastProvider } from "./components/ui/Toast";
import { AppShell } from "./layouts/AppShell";
import { ApplicationsPage } from "./pages/ApplicationsPage";
import { CandidateDetailPage } from "./pages/CandidateDetailPage";
import { CandidatesPage } from "./pages/CandidatesPage";
import { CatalogsPage } from "./pages/CatalogsPage";
import { CollegesPage } from "./pages/CollegesPage";
import { CompaniesPage } from "./pages/CompaniesPage";
import { CompanyDetailPage } from "./pages/CompanyDetailPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DrivesPage } from "./pages/DrivesPage";
import { InterviewsPage } from "./pages/InterviewsPage";
import { JobDetailPage } from "./pages/JobDetailPage";
import { JobsPage } from "./pages/JobsPage";
import { OffersPage } from "./pages/OffersPage";
import { ReportsPage } from "./pages/ReportsPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { VerifyOtpPage } from "./pages/auth/VerifyOtpPage";
import { AuthProvider } from "./store/auth";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <Routes>
                  {/* Public Auth Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/verify-otp" element={<VerifyOtpPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />

                  {/* Protected Workspace Routes */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                      <Route path="/dashboard" element={<DashboardPage />} />

                      <Route element={<RoleGuard allowedRoles={["SUPER_ADMIN"]} />}>
                        <Route path="/colleges" element={<CollegesPage />} />
                      </Route>

                      <Route
                        element={
                          <RoleGuard
                            allowedRoles={["COLLEGE_ADMIN", "PLACEMENT_OFFICER"]}
                          />
                        }
                      >
                        <Route path="/settings/college" element={<CollegesPage />} />
                      </Route>

                      <Route
                        element={
                          <RoleGuard
                            allowedRoles={[
                              "SUPER_ADMIN",
                              "COLLEGE_ADMIN",
                              "PLACEMENT_OFFICER",
                              "DEPARTMENT_STAFF",
                              "RECRUITER",
                            ]}
                          />
                        }
                      >
                        <Route path="/catalogs" element={<CatalogsPage />} />
                        <Route path="/candidates" element={<CandidatesPage />} />
                        <Route
                          path="/candidates/:id"
                          element={<CandidateDetailPage />}
                        />
                        <Route path="/reports" element={<ReportsPage />} />
                      </Route>

                      <Route
                        element={
                          <RoleGuard
                            allowedRoles={[
                              "SUPER_ADMIN",
                              "COLLEGE_ADMIN",
                              "PLACEMENT_OFFICER",
                              "RECRUITER",
                            ]}
                          />
                        }
                      >
                        <Route path="/companies" element={<CompaniesPage />} />
                        <Route
                          path="/companies/:id"
                          element={<CompanyDetailPage />}
                        />
                        <Route path="/jobs/:id" element={<JobDetailPage />} />
                      </Route>

                      <Route path="/jobs" element={<JobsPage />} />
                      <Route path="/drives" element={<DrivesPage />} />
                      <Route path="/applications" element={<ApplicationsPage />} />
                      <Route path="/interviews" element={<InterviewsPage />} />
                      <Route path="/offers" element={<OffersPage />} />

                      <Route path="*" element={<NotFoundPage />} />
                    </Route>
                  </Route>
                </Routes>
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
