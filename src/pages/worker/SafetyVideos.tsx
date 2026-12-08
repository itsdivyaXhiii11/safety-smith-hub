import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, ThumbsUp, Eye, Clock, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SafetyVideo {
  id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  category: string;
  duration: number;
  likes_count: number;
  views_count: number;
  is_active: boolean;
}

interface VideoInteraction {
  liked: boolean;
  viewed: boolean;
}

const SafetyVideos = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState<SafetyVideo[]>([]);
  const [interactions, setInteractions] = useState<Record<string, VideoInteraction>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<SafetyVideo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadVideos();
  }, []);

  const loadVideos = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: videosData } = await supabase
        .from("safety_videos")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (videosData) {
        setVideos(videosData);

        // Load user's interactions
        const { data: interactionData } = await supabase
          .from("video_interactions")
          .select("*")
          .eq("user_id", session.user.id);

        if (interactionData) {
          const interactionMap: Record<string, VideoInteraction> = {};
          interactionData.forEach((interaction: any) => {
            interactionMap[interaction.video_id] = {
              liked: interaction.liked,
              viewed: interaction.viewed,
            };
          });
          setInteractions(interactionMap);
        }
      }
    } catch (error) {
      toast.error("Failed to load videos");
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (videoId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const currentInteraction = interactions[videoId];
    const isLiked = currentInteraction?.liked || false;

    // Optimistic update
    setInteractions(prev => ({
      ...prev,
      [videoId]: { ...prev[videoId], liked: !isLiked },
    }));

    // Update likes count
    setVideos(prev =>
      prev.map(v =>
        v.id === videoId
          ? { ...v, likes_count: v.likes_count + (isLiked ? -1 : 1) }
          : v
      )
    );

    const { error } = await supabase
      .from("video_interactions")
      .upsert({
        user_id: session.user.id,
        video_id: videoId,
        liked: !isLiked,
        viewed: currentInteraction?.viewed || false,
      });

    if (error) {
      // Revert on error
      setInteractions(prev => ({
        ...prev,
        [videoId]: { ...prev[videoId], liked: isLiked },
      }));
      setVideos(prev =>
        prev.map(v =>
          v.id === videoId
            ? { ...v, likes_count: v.likes_count + (isLiked ? 1 : -1) }
            : v
        )
      );
      toast.error("Failed to update like");
    }
  };

  const handleWatch = async (video: SafetyVideo) => {
    setSelectedVideo(video);
    
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const currentInteraction = interactions[video.id];
    if (!currentInteraction?.viewed) {
      // Mark as viewed
      await supabase
        .from("video_interactions")
        .upsert({
          user_id: session.user.id,
          video_id: video.id,
          liked: currentInteraction?.liked || false,
          viewed: true,
        });

      // Increment view count
      await supabase
        .from("safety_videos")
        .update({ views_count: (video.views_count || 0) + 1 })
        .eq("id", video.id);

      setVideos(prev =>
        prev.map(v =>
          v.id === video.id
            ? { ...v, views_count: (v.views_count || 0) + 1 }
            : v
        )
      );

      setInteractions(prev => ({
        ...prev,
        [video.id]: { ...prev[video.id], viewed: true },
      }));
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const categories = [...new Set(videos.map(v => v.category))];

  const filteredVideos = searchQuery
    ? videos.filter(v =>
        v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : videos;

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Loading videos...</p>
      </div>
    );
  }

  if (selectedVideo) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8">
        <div className="max-w-4xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => setSelectedVideo(null)}
            className="mb-4"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Videos
          </Button>

          <div className="aspect-video bg-black rounded-lg mb-6 flex items-center justify-center">
            <iframe
              src={selectedVideo.video_url}
              title={selectedVideo.title}
              className="w-full h-full rounded-lg"
              allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />
          </div>

          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold mb-2">{selectedVideo.title}</h1>
              <p className="text-muted-foreground">{selectedVideo.description}</p>
            </div>
            <Button
              variant={interactions[selectedVideo.id]?.liked ? "default" : "outline"}
              onClick={() => handleLike(selectedVideo.id)}
            >
              <ThumbsUp className={`mr-2 h-4 w-4 ${interactions[selectedVideo.id]?.liked ? "fill-current" : ""}`} />
              {selectedVideo.likes_count}
            </Button>
          </div>

          <div className="flex gap-2 mb-6">
            <Badge variant="secondary">{selectedVideo.category}</Badge>
            <Badge variant="outline">
              <Eye className="mr-1 h-3 w-3" />
              {selectedVideo.views_count} views
            </Badge>
            <Badge variant="outline">
              <Clock className="mr-1 h-3 w-3" />
              {formatDuration(selectedVideo.duration)}
            </Badge>
          </div>
        </div>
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
              onClick={() => navigate("/worker/dashboard")}
              className="mb-2"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
            <h1 className="text-3xl font-bold">Safety Training Videos</h1>
            <p className="text-muted-foreground">
              Watch and learn from our safety training library
            </p>
          </div>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search videos..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <Tabs defaultValue="all" className="mb-6">
          <TabsList>
            <TabsTrigger value="all">All Videos</TabsTrigger>
            {categories.map(category => (
              <TabsTrigger key={category} value={category}>{category}</TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="all" className="mt-6">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map(video => (
                <Card
                  key={video.id}
                  className="cursor-pointer hover:shadow-lg transition-shadow"
                  onClick={() => handleWatch(video)}
                >
                  <CardHeader>
                    <div className="aspect-video bg-muted rounded-md mb-3 flex items-center justify-center">
                      <div className="text-4xl text-muted-foreground">▶</div>
                    </div>
                    <CardTitle className="text-lg">{video.title}</CardTitle>
                    <CardDescription className="line-clamp-2">
                      {video.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {video.views_count}
                        </span>
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="h-3 w-3" />
                          {video.likes_count}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {video.category}
                        </Badge>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(video.duration)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredVideos.length === 0 && (
              <div className="text-center py-12">
                <p className="text-muted-foreground text-lg">No videos found</p>
                {searchQuery && (
                  <Button
                    variant="link"
                    onClick={() => setSearchQuery("")}
                  >
                    Clear search
                  </Button>
                )}
              </div>
            )}
          </TabsContent>

          {categories.map(category => (
            <TabsContent key={category} value={category} className="mt-6">
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredVideos
                  .filter(v => v.category === category)
                  .map(video => (
                    <Card
                      key={video.id}
                      className="cursor-pointer hover:shadow-lg transition-shadow"
                      onClick={() => handleWatch(video)}
                    >
                      <CardHeader>
                        <div className="aspect-video bg-muted rounded-md mb-3 flex items-center justify-center">
                          <div className="text-4xl text-muted-foreground">▶</div>
                        </div>
                        <CardTitle className="text-lg">{video.title}</CardTitle>
                        <CardDescription className="line-clamp-2">
                          {video.description}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1">
                              <Eye className="h-3 w-3" />
                              {video.views_count}
                            </span>
                            <span className="flex items-center gap-1">
                              <ThumbsUp className="h-3 w-3" />
                              {video.likes_count}
                            </span>
                          </div>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDuration(video.duration)}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
};

export default SafetyVideos;
