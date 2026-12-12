import { useState, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, Camera, MapPin, Mic, MicOff, X, Loader2, Sparkles, Wand2 } from "lucide-react";
import { triageHazard } from "@/lib/ai-triage";
import { Badge } from "@/components/ui/badge";

const ReportHazard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    severity: "medium" as "low" | "medium" | "high" | "critical",
    location_description: "",
  });

  const triage = useMemo(
    () => triageHazard(formData.title, formData.description),
    [formData.title, formData.description]
  );

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + photos.length > 5) {
      toast.error("Maximum 5 photos allowed");
      return;
    }

    const newPhotos = [...photos, ...files];
    setPhotos(newPhotos);

    const newUrls = files.map(file => URL.createObjectURL(file));
    setPhotoPreviewUrls(prev => [...prev, ...newUrls]);
  };

  const removePhoto = (index: number) => {
    URL.revokeObjectURL(photoPreviewUrls[index]);
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoPreviewUrls(prev => prev.filter((_, i) => i !== index));
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const audioUrl = URL.createObjectURL(audioBlob);
        setAudioBlob(audioBlob);
        setAudioUrl(audioUrl);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);

      recordingTimerRef.current = window.setInterval(() => {
        setRecordingDuration(prev => {
          if (prev >= 30) {
            stopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (error) {
      toast.error("Microphone access denied. Please allow microphone permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const uploadPhotos = async (): Promise<string[]> => {
    if (photos.length === 0) return [];

    setUploadingPhotos(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("No session");

    const urls: string[] = [];

    for (const photo of photos) {
      const fileExt = photo.name.split(".").pop();
      const fileName = `${session.user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("hazard-photos")
        .upload(fileName, photo);

      if (uploadError) {
        console.error("Upload error:", uploadError);
        continue;
      }

      const { data: { publicUrl } } = supabase.storage
        .from("hazard-photos")
        .getPublicUrl(fileName);

      urls.push(publicUrl);
    }

    setUploadingPhotos(false);
    return urls;
  };

  const uploadAudio = async (): Promise<string | null> => {
    if (!audioBlob) return null;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const fileName = `${session.user.id}/voice_${Date.now()}.webm`;

    const { error: uploadError } = await supabase.storage
      .from("hazard-voice-notes")
      .upload(fileName, audioBlob);

    if (uploadError) {
      console.error("Audio upload error:", uploadError);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("hazard-voice-notes")
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("No session found");

      // Get current position
      let latitude = null;
      let longitude = null;
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 5000,
            enableHighAccuracy: true,
          });
        });
        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
      } catch (geoError) {
        // Geolocation failed, continue without coordinates
        console.log("Geolocation not available");
      }

      // Upload photos
      const photoUrls = await uploadPhotos();

      // Upload voice note
      const voiceNoteUrl = await uploadAudio();

      const { error } = await supabase.from("hazard_reports").insert({
        user_id: session.user.id,
        ...formData,
        photo_urls: photoUrls.length > 0 ? photoUrls : null,
        voice_note_url: voiceNoteUrl,
        latitude,
        longitude,
      });

      if (error) throw error;

      toast.success("Hazard report submitted successfully!");
      navigate("/worker/dashboard");
    } catch (error: any) {
      toast.error(error.message || "Failed to submit report");
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <Button
          variant="ghost"
          onClick={() => navigate("/worker/dashboard")}
          className="mb-4"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Report a Hazard</CardTitle>
            <CardDescription>
              Help keep everyone safe by reporting unsafe conditions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Hazard Title *</Label>
                <Input
                  id="title"
                  placeholder="Brief description of the hazard"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="severity">Severity Level *</Label>
                <Select
                  value={formData.severity}
                  onValueChange={(value: any) => setFormData({ ...formData, severity: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low - Minor concern</SelectItem>
                    <SelectItem value="medium">Medium - Needs attention</SelectItem>
                    <SelectItem value="high">High - Urgent</SelectItem>
                    <SelectItem value="critical">Critical - Immediate danger</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Detailed Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Describe the hazard, what you observed, and any immediate risks..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  rows={5}
                />
              </div>

              {triage && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <span className="text-sm font-semibold">AI Hazard Triage</span>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {triage.confidence}% confidence
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">Category: {triage.category}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Suggested severity:</span>
                    <Badge
                      className="uppercase"
                      variant={triage.suggestedSeverity === "critical" ? "destructive" : "secondary"}
                    >
                      {triage.suggestedSeverity}
                    </Badge>
                    {triage.suggestedSeverity !== formData.severity && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setFormData({ ...formData, severity: triage.suggestedSeverity })}
                      >
                        <Wand2 className="mr-1 h-3 w-3" /> Apply suggestion
                      </Button>
                    )}
                  </div>
                  <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                    {triage.signals.map((sig, i) => (
                      <li key={i}>{sig}</li>
                    ))}
                  </ul>
                  <div className="text-xs">
                    <span className="font-medium">Recommended actions:</span>
                    <ul className="list-disc list-inside text-muted-foreground mt-1">
                      {triage.recommendedActions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="location">
                  <MapPin className="inline mr-1 h-4 w-4" />
                  Location Description *
                </Label>
                <Input
                  id="location"
                  placeholder="e.g., Level 3, Section B, near conveyor belt"
                  value={formData.location_description}
                  onChange={(e) =>
                    setFormData({ ...formData, location_description: e.target.value })
                  }
                  required
                />
              </div>

              {/* Photo Upload */}
              <div className="space-y-2">
                <Label>
                  <Camera className="inline mr-1 h-4 w-4" />
                  Photo Evidence
                </Label>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  multiple
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                
                {photoPreviewUrls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {photoPreviewUrls.map((url, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={url}
                          alt={`Preview ${index + 1}`}
                          className="h-24 w-full object-cover rounded-lg border"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="absolute -top-2 -right-2 bg-destructive text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photos.length >= 5}
                >
                  <Camera className="mr-2 h-4 w-4" />
                  {photos.length > 0 ? `Add More Photos (${photos.length}/5)` : "Take or Upload Photos"}
                </Button>
              </div>

              {/* Voice Note Recording */}
              <div className="space-y-2">
                <Label>
                  <Mic className="inline mr-1 h-4 w-4" />
                  Voice Note (Optional)
                </Label>
                <div className="border-2 border-dashed rounded-lg p-4">
                  {isRecording ? (
                    <div className="flex items-center justify-center gap-4">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full bg-destructive animate-pulse" />
                        <span className="text-sm font-medium text-destructive">
                          Recording... {formatDuration(recordingDuration)}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={stopRecording}
                      >
                        <MicOff className="mr-2 h-4 w-4" />
                        Stop
                      </Button>
                    </div>
                  ) : audioUrl ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="secondary" className="text-xs">
                          Voice note recorded
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setAudioBlob(null);
                            setAudioUrl(null);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <audio controls className="w-full h-10">
                        <source src={audioUrl} type="audio/webm" />
                      </audio>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={startRecording}
                    >
                      <Mic className="mr-2 h-4 w-4" />
                      Record Voice Note (max 30s)
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex gap-4">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate("/worker/dashboard")}
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={loading || uploadingPhotos}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Report"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ReportHazard;
