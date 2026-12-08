import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, AlertTriangle, CheckCircle2, Clock, User, MapPin, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface HazardReport {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  location_description: string;
  photo_urls: string[];
  voice_note_url: string;
  resolution_notes: string;
  resolved_at: string;
  created_at: string;
  profiles: {
    full_name: string;
    employee_id: string;
    department: string;
    phone_number: string;
  };
  resolved_by_profile?: {
    full_name: string;
  };
}

const ReportDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [report, setReport] = useState<HazardReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    loadReport();
  }, [id]);

  const loadReport = async () => {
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
          profiles:user_id (full_name, employee_id, department, phone_number),
          resolved_by_profile:resolved_by (full_name)
        `)
        .eq("id", id)
        .single();

      if (data) {
        setReport(data as any);
        setNewStatus(data.status);
        setResolutionNotes(data.resolution_notes || "");
      }
    } catch (error) {
      toast.error("Failed to load report");
      navigate("/manager/reports");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!report) return;
    setUpdating(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("No session");

      const updateData: any = {
        status: newStatus,
        resolution_notes: resolutionNotes,
      };

      if (newStatus === "resolved" && report.status !== "resolved") {
        updateData.resolved_at = new Date().toISOString();
        updateData.resolved_by = session.user.id;
      }

      const { error } = await supabase
        .from("hazard_reports")
        .update(updateData)
        .eq("id", report.id);

      if (error) throw error;

      toast.success("Report updated successfully");
      loadReport();
    } catch (error: any) {
      toast.error(error.message || "Failed to update report");
    } finally {
      setUpdating(false);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Loading report...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Report not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <Button
          variant="ghost"
          onClick={() => navigate("/manager/reports")}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Reports
        </Button>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="md:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-2xl">{report.title}</CardTitle>
                    <CardDescription>
                      Reported on {new Date(report.created_at).toLocaleString()}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant={getSeverityColor(report.severity) as any}>
                      {report.severity}
                    </Badge>
                    <Badge variant={getStatusColor(report.status)}>
                      {report.status.replace("_", " ")}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2">Description</h3>
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {report.description}
                  </p>
                </div>

                {report.location_description && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      Location
                    </h3>
                    <p className="text-muted-foreground">{report.location_description}</p>
                  </div>
                )}

                {report.photo_urls && report.photo_urls.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2">Photos</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {report.photo_urls.map((url, index) => (
                        <img
                          key={index}
                          src={url}
                          alt={`Evidence photo ${index + 1}`}
                          className="rounded-lg border object-cover h-48 w-full"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {report.resolved_at && (
                  <div>
                    <h3 className="font-semibold mb-2">Resolution</h3>
                    <p className="text-muted-foreground whitespace-pre-wrap">
                      {report.resolution_notes}
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Resolved on {new Date(report.resolved_at).toLocaleString()}
                      {report.resolved_by_profile && (
                        <> by {report.resolved_by_profile.full_name}</>
                      )}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Update Section */}
            <Card>
              <CardHeader>
                <CardTitle>Update Report</CardTitle>
                <CardDescription>Change status and add resolution notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={newStatus} onValueChange={setNewStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Resolution Notes</Label>
                  <Textarea
                    placeholder="Add notes about how this hazard was resolved..."
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    rows={4}
                  />
                </div>

                <Button
                  onClick={handleUpdate}
                  disabled={updating || newStatus === report.status && resolutionNotes === (report.resolution_notes || "")}
                >
                  {updating ? "Updating..." : "Update Report"}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Reported By</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{report.profiles?.full_name}</span>
                </div>
                <div className="text-sm text-muted-foreground">
                  <p>ID: {report.profiles?.employee_id}</p>
                  <p>Dept: {report.profiles?.department}</p>
                  {report.profiles?.phone_number && (
                    <p>Phone: {report.profiles?.phone_number}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Timeline</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="mt-1">
                    <div className="h-3 w-3 rounded-full bg-destructive" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Reported</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(report.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {report.status === "in_progress" && (
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      <div className="h-3 w-3 rounded-full bg-warning" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">In Progress</p>
                      <p className="text-xs text-muted-foreground">Being addressed</p>
                    </div>
                  </div>
                )}
                {report.status === "resolved" && (
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      <div className="h-3 w-3 rounded-full bg-success" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Resolved</p>
                      <p className="text-xs text-muted-foreground">
                        {report.resolved_at
                          ? new Date(report.resolved_at).toLocaleString()
                          : "Recently"}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportDetail;
