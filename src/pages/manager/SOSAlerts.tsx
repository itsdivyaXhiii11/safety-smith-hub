import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, AlertCircle, Phone, MapPin, Clock, CheckCircle2, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface SOSAlert {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  location_description: string;
  is_active: boolean;
  responded_at: string;
  response_notes: string;
  created_at: string;
  profiles: {
    full_name: string;
    employee_id: string;
    department: string;
    phone_number: string;
  };
}

const SOSAlerts = () => {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<SOSAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [responseNotes, setResponseNotes] = useState("");

  const loadAlerts = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data } = await supabase
        .from("emergency_sos")
        .select(`
          *,
          profiles:user_id (full_name, employee_id, department, phone_number)
        `)
        .order("created_at", { ascending: false });

      if (data) setAlerts(data as any);
    } catch (error) {
      toast.error("Failed to load SOS alerts");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadAlerts();

    // Set up real-time subscription for new SOS alerts
    const channel = supabase
      .channel("sos-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "emergency_sos" },
        (payload) => {
          toast.error("🚨 NEW SOS ALERT RECEIVED!", { duration: 10000 });
          loadAlerts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAlerts]);

  const handleRespond = async (alertId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("No session");

      const { error } = await supabase
        .from("emergency_sos")
        .update({
          is_active: false,
          responded_at: new Date().toISOString(),
          responded_by: session.user.id,
          response_notes: responseNotes,
        })
        .eq("id", alertId);

      if (error) throw error;

      toast.success("SOS alert responded successfully");
      setRespondingTo(null);
      setResponseNotes("");
      loadAlerts();
    } catch (error: any) {
      toast.error(error.message || "Failed to respond to alert");
    }
  };

  const activeAlerts = alerts.filter(a => a.is_active);
  const resolvedAlerts = alerts.filter(a => !a.is_active);

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Loading alerts...</p>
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
            <h1 className="text-3xl font-bold">Emergency SOS Alerts</h1>
            <p className="text-muted-foreground">
              Monitor and respond to worker emergency alerts
            </p>
          </div>
        </div>

        {/* Active Alerts */}
        {activeAlerts.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="h-5 w-5 text-destructive animate-pulse" />
              <h2 className="text-xl font-bold text-destructive">
                {activeAlerts.length} Active Alert{activeAlerts.length > 1 ? "s" : ""}
              </h2>
            </div>

            <div className="space-y-4">
              {activeAlerts.map(alert => (
                <Card key={alert.id} className="border-destructive/50 bg-destructive/5">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-3 w-3 rounded-full bg-destructive animate-pulse" />
                        <div>
                          <CardTitle className="text-destructive">
                            SOS Alert from {alert.profiles?.full_name}
                          </CardTitle>
                          <CardDescription>
                            {alert.profiles?.employee_id} • {alert.profiles?.department}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge variant="destructive">ACTIVE</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <span>{alert.profiles?.full_name}</span>
                      </div>
                      {alert.profiles?.phone_number && (
                        <div className="flex items-center gap-2 text-sm">
                          <Phone className="h-4 w-4 text-muted-foreground" />
                          <span>{alert.profiles?.phone_number}</span>
                        </div>
                      )}
                      {alert.location_description && (
                        <div className="flex items-center gap-2 text-sm">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span>{alert.location_description}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span>{new Date(alert.created_at).toLocaleString()}</span>
                      </div>
                    </div>

                    {alert.latitude && alert.longitude && (
                      <div className="text-sm text-muted-foreground">
                        Coordinates: {alert.latitude}, {alert.longitude}
                      </div>
                    )}

                    {respondingTo === alert.id ? (
                      <div className="space-y-3 p-4 bg-background rounded-lg border">
                        <div className="space-y-2">
                          <Label>Response Notes</Label>
                          <Textarea
                            placeholder="Describe the response actions taken..."
                            value={responseNotes}
                            onChange={(e) => setResponseNotes(e.target.value)}
                            rows={3}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="default"
                            onClick={() => handleRespond(alert.id)}
                          >
                            <CheckCircle2 className="mr-2 h-4 w-4" />
                            Mark as Responded
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setRespondingTo(null);
                              setResponseNotes("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="destructive"
                        onClick={() => setRespondingTo(alert.id)}
                      >
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Respond to Alert
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Resolved Alerts */}
        <div>
          <h2 className="text-xl font-bold mb-4">
            Resolved Alerts ({resolvedAlerts.length})
          </h2>

          {resolvedAlerts.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No resolved alerts
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {resolvedAlerts.map(alert => (
                <Card key={alert.id} className="opacity-75">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle2 className="h-4 w-4 text-success" />
                          <span className="font-medium">
                            {alert.profiles?.full_name}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {alert.profiles?.employee_id}
                          </span>
                        </div>
                        {alert.location_description && (
                          <p className="text-sm text-muted-foreground">
                            📍 {alert.location_description}
                          </p>
                        )}
                        {alert.response_notes && (
                          <p className="text-sm text-muted-foreground mt-1">
                            Response: {alert.response_notes}
                          </p>
                        )}
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <p>Alert: {new Date(alert.created_at).toLocaleString()}</p>
                        {alert.responded_at && (
                          <p>Responded: {new Date(alert.responded_at).toLocaleString()}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SOSAlerts;
