import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, TrendingUp, TrendingDown, Users, AlertTriangle, CheckCircle2, AlertCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AnalyticsData {
  totalWorkers: number;
  totalReports: number;
  resolvedReports: number;
  pendingReports: number;
  activeSOS: number;
  checklistComplianceRate: number;
  reportsBySeverity: { name: string; value: number; color: string }[];
  reportsByStatus: { name: string; value: number; color: string }[];
  reportsOverTime: { date: string; reports: number; resolved: number }[];
  topReporters: { name: string; count: number }[];
}

const COLORS = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#6b7280",
  pending: "#6b7280",
  in_progress: "#eab308",
  resolved: "#22c55e",
};

const Analytics = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      // Get worker count
      const { count: totalWorkers } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "worker");

      // Get all hazard reports
      const { data: reports } = await supabase
        .from("hazard_reports")
        .select("severity, status, created_at, user_id, profiles!inner(full_name)")
        .order("created_at", { ascending: true });

      // Get active SOS count
      const { count: activeSOS } = await supabase
        .from("emergency_sos")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Get today's checklist completions
      const today = new Date().toISOString().split("T")[0];
      const { count: completedChecklists } = await supabase
        .from("checklist_completions")
        .select("*", { count: "exact", head: true })
        .eq("checklist_date", today)
        .eq("is_complete", true);

      if (reports) {
        // Reports by severity
        const severityCount: Record<string, number> = {};
        const statusCount: Record<string, number> = {};
        const reportsByDate: Record<string, { reports: number; resolved: number }> = {};
        const reporterCount: Record<string, { name: string; count: number }> = {};

        reports.forEach((r: any) => {
          // Severity
          severityCount[r.severity] = (severityCount[r.severity] || 0) + 1;

          // Status
          statusCount[r.status] = (statusCount[r.status] || 0) + 1;

          // Over time
          const date = new Date(r.created_at).toLocaleDateString();
          if (!reportsByDate[date]) {
            reportsByDate[date] = { reports: 0, resolved: 0 };
          }
          reportsByDate[date].reports += 1;
          if (r.status === "resolved") {
            reportsByDate[date].resolved += 1;
          }

          // Top reporters
          const reporterName = r.profiles?.full_name || "Unknown";
          if (!reporterCount[reporterName]) {
            reporterCount[reporterName] = { name: reporterName, count: 0 };
          }
          reporterCount[reporterName].count += 1;
        });

        const totalReports = reports.length;
        const resolvedReports = statusCount["resolved"] || 0;
        const pendingReports = statusCount["pending"] || 0;

        setData({
          totalWorkers: totalWorkers || 0,
          totalReports,
          resolvedReports,
          pendingReports,
          activeSOS: activeSOS || 0,
          checklistComplianceRate: totalWorkers
            ? Math.round(((completedChecklists || 0) / totalWorkers) * 100)
            : 0,
          reportsBySeverity: [
            { name: "Critical", value: severityCount["critical"] || 0, color: COLORS.critical },
            { name: "High", value: severityCount["high"] || 0, color: COLORS.high },
            { name: "Medium", value: severityCount["medium"] || 0, color: COLORS.medium },
            { name: "Low", value: severityCount["low"] || 0, color: COLORS.low },
          ],
          reportsByStatus: [
            { name: "Pending", value: statusCount["pending"] || 0, color: COLORS.pending },
            { name: "In Progress", value: statusCount["in_progress"] || 0, color: COLORS.in_progress },
            { name: "Resolved", value: statusCount["resolved"] || 0, color: COLORS.resolved },
          ],
          reportsOverTime: Object.entries(reportsByDate).map(([date, counts]) => ({
            date,
            reports: counts.reports,
            resolved: counts.resolved,
          })),
          topReporters: Object.values(reporterCount)
            .sort((a, b) => b.count - a.count)
            .slice(0, 10),
        });
      }
    } catch (error) {
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Loading analytics...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">No data available</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <Button
              variant="ghost"
              onClick={() => navigate("/manager/dashboard")}
              className="mb-2"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
            <h1 className="text-3xl font-bold">Safety Analytics</h1>
            <p className="text-muted-foreground">
              Overview of safety metrics and trends
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid md:grid-cols-5 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Workers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span className="text-2xl font-bold">{data.totalWorkers}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Reports
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span className="text-2xl font-bold">{data.totalReports}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Resolved
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                <span className="text-2xl font-bold">{data.resolvedReports}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Checklist Compliance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                {data.checklistComplianceRate >= 80 ? (
                  <TrendingUp className="h-4 w-4 text-success" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-destructive" />
                )}
                <span className="text-2xl font-bold">{data.checklistComplianceRate}%</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active SOS
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-destructive" />
                <span className="text-2xl font-bold">{data.activeSOS}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="overview" className="mb-6">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="reporters">Top Reporters</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Reports by Severity */}
              <Card>
                <CardHeader>
                  <CardTitle>Reports by Severity</CardTitle>
                  <CardDescription>Distribution of hazard severity levels</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.reportsBySeverity.filter(d => d.value > 0)}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {data.reportsBySeverity.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Reports by Status */}
              <Card>
                <CardHeader>
                  <CardTitle>Reports by Status</CardTitle>
                  <CardDescription>Current status distribution</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.reportsByStatus.filter(d => d.value > 0)}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {data.reportsByStatus.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="trends" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Reports Over Time</CardTitle>
                <CardDescription>Daily report and resolution trends</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.reportsOverTime}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 12 }}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                      />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="reports" fill="#eab308" name="Reports" />
                      <Bar dataKey="resolved" fill="#22c55e" name="Resolved" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reporters" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Top Reporters</CardTitle>
                <CardDescription>Workers who report the most hazards</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.topReporters}
                      layout="vertical"
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={{ fontSize: 12 }}
                        width={150}
                      />
                      <Tooltip />
                      <Bar dataKey="count" fill="#3b82f6" name="Reports" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Analytics;
