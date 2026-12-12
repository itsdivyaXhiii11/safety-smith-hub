import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import { RequireAuth } from "@/components/guards";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Onboarding from "./pages/Onboarding";
import WorkerDashboard from "./pages/worker/WorkerDashboard";
import ReportHazard from "./pages/worker/ReportHazard";
import SafetyVideos from "./pages/worker/SafetyVideos";
import ManagerDashboard from "./pages/manager/ManagerDashboard";
import ReportsList from "./pages/manager/ReportsList";
import ReportDetail from "./pages/manager/ReportDetail";
import SOSAlerts from "./pages/manager/SOSAlerts";
import Analytics from "./pages/manager/Analytics";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/worker/dashboard" element={<RequireAuth allow={["worker"]}><WorkerDashboard /></RequireAuth>} />
            <Route path="/worker/report-hazard" element={<RequireAuth allow={["worker"]}><ReportHazard /></RequireAuth>} />
            <Route path="/worker/videos" element={<RequireAuth allow={["worker"]}><SafetyVideos /></RequireAuth>} />
            <Route path="/manager/dashboard" element={<RequireAuth allow={["manager"]}><ManagerDashboard /></RequireAuth>} />
            <Route path="/manager/reports" element={<RequireAuth allow={["manager"]}><ReportsList /></RequireAuth>} />
            <Route path="/manager/reports/:id" element={<RequireAuth allow={["manager"]}><ReportDetail /></RequireAuth>} />
            <Route path="/manager/sos" element={<RequireAuth allow={["manager"]}><SOSAlerts /></RequireAuth>} />
            <Route path="/manager/analytics" element={<RequireAuth allow={["manager"]}><Analytics /></RequireAuth>} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
