import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, Search, Filter, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface HazardReport {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  location_description: string;
  created_at: string;
  profiles: {
    full_name: string;
    employee_id: string;
  };
}

const ReportsList = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState<HazardReport[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data } = await supabase
        .from("hazard_reports")
        .select(`
          *,
          profiles:user_id (full_name, employee_id)
        `)
        .order("created_at", { ascending: false });

      if (data) setReports(data as any);
    } catch (error) {
      toast.error("Failed to load reports");
    } finally {
      setLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical": return "destructive";
      case "high": return "destructive";
      case "medium": return "warning";
      case "low": return "secondary";
      default: return "secondary";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "resolved": return "success" as any;
      case "in_progress": return "warning" as any;
      case "pending": return "secondary" as any;
      default: return "secondary" as any;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "resolved": return <CheckCircle2 className="h-3 w-3 mr-1" />;
      case "in_progress": return <Clock className="h-3 w-3 mr-1" />;
      case "pending": return <AlertTriangle className="h-3 w-3 mr-1" />;
      default: return null;
    }
  };

  const filteredReports = reports.filter(report => {
    const matchesSearch = searchQuery
      ? report.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.profiles?.employee_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.location_description?.toLowerCase().includes(searchQuery.toLowerCase())
      : true;

    const matchesSeverity = severityFilter === "all" || report.severity === severityFilter;

    return matchesSearch && matchesSeverity;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Loading reports...</p>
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
            <h1 className="text-3xl font-bold">All Hazard Reports</h1>
            <p className="text-muted-foreground">
              View and manage all reported hazards
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by title, description, worker name, or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="w-full md:w-48">
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger>
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-2xl font-bold text-destructive">
                  {reports.filter(r => r.status === "pending").length}
                </p>
                <p className="text-sm text-muted-foreground">Pending</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-2xl font-bold text-warning">
                  {reports.filter(r => r.status === "in_progress").length}
                </p>
                <p className="text-sm text-muted-foreground">In Progress</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-2xl font-bold text-success">
                  {reports.filter(r => r.status === "resolved").length}
                </p>
                <p className="text-sm text-muted-foreground">Resolved</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reports List */}
        <Tabs defaultValue="all" className="mb-6">
          <TabsList>
            <TabsTrigger value="all">All ({filteredReports.length})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({reports.filter(r => r.status === "pending").length})</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress ({reports.filter(r => r.status === "in_progress").length})</TabsTrigger>
            <TabsTrigger value="resolved">Resolved ({reports.filter(r => r.status === "resolved").length})</TabsTrigger>
          </TabsList>

          {["all", "pending", "in_progress", "resolved"].map(tab => (
            <TabsContent key={tab} value={tab} className="mt-6">
              <div className="space-y-4">
                {filteredReports
                  .filter(r => tab === "all" || r.status === tab)
                  .map(report => (
                    <div
                      key={report.id}
                      className="p-4 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/manager/reports/${report.id}`)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg">{report.title}</h3>
                          <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                            {report.description}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 ml-4">
                          <Badge variant={getSeverityColor(report.severity) as any}>
                            {report.severity}
                          </Badge>
                          <Badge variant={getStatusColor(report.status)}>
                            <span className="flex items-center">
                              {getStatusIcon(report.status)}
                              {report.status.replace("_", " ")}
                            </span>
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <div className="flex items-center gap-4">
                          <span>{report.profiles?.full_name || "Unknown"}</span>
                          <span>{report.profiles?.employee_id || ""}</span>
                          {report.location_description && (
                            <span className="text-xs">📍 {report.location_description}</span>
                          )}
                        </div>
                        <span>{new Date(report.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}

                {filteredReports.filter(r => tab === "all" || r.status === tab).length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-muted-foreground text-lg">No reports found</p>
                    {searchQuery && (
                      <Button variant="link" onClick={() => setSearchQuery("")}>
                        Clear search
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
};

export default ReportsList;
