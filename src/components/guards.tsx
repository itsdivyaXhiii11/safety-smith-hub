import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

type Role = "worker" | "manager";

interface GuardProps {
  children: ReactNode;
  allow: Role[];
}

/** Wraps routes that require an authenticated session with the given role(s). */
export function RequireAuth({ children, allow }: GuardProps) {
  const navigate = useNavigate();
  const [state, setState] = useState<"loading" | "ready">("loading");

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .maybeSingle();

      if (cancelled) return;

      if (!profile) {
        navigate("/onboarding");
        return;
      }

      if (!allow.includes(profile.role as Role)) {
        navigate(profile.role === "manager" ? "/manager/dashboard" : "/worker/dashboard");
        return;
      }

      setState("ready");
    };

    check();
    return () => { cancelled = true; };
  }, [navigate, allow]);

  if (state === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return <>{children}</>;
}
