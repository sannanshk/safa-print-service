import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization." }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const secretMap = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const serviceKey = secretMap.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceKey) return json({ error: "Server admin key is not configured." }, 500);

    const adminClient = createClient(url, serviceKey);
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const { data: { user }, error: userError } = await adminClient.auth.getUser(token);
    if (userError || !user) return json({ error: "Invalid login session." }, 401);

    const { data: caller } = await adminClient
      .from("profiles").select("role,is_active").eq("id", user.id).single();
    if (caller?.role !== "admin" || caller?.is_active !== true) {
      return json({ error: "Admin access required." }, 403);
    }

    const body = await req.json();
    const targetId = String(body.user_id || "").trim();
    const action = String(body.action || "");
    if (!targetId || !["activate", "deactivate", "delete"].includes(action)) {
      return json({ error: "Invalid operator or action." }, 400);
    }

    const { data: target, error: targetError } = await adminClient
      .from("profiles").select("id,role").eq("id", targetId).maybeSingle();
    if (targetError || !target) return json({ error: "Operator account not found." }, 404);
    if (target.role !== "operator") return json({ error: "Only operator accounts can be managed here." }, 403);
    if (target.id === user.id) return json({ error: "You cannot manage your own admin account." }, 403);

    if (action === "activate" || action === "deactivate") {
      const { error } = await adminClient.from("profiles")
        .update({ is_active: action === "activate" }).eq("id", targetId).eq("role", "operator");
      if (error) return json({ error: error.message }, 400);
      return json({ success: true, action });
    }

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
    if (deleteError) return json({ error: deleteError.message }, 400);
    await adminClient.from("profiles").delete().eq("id", targetId).eq("role", "operator");
    return json({ success: true, action: "delete" });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error." }, 500);
  }
});
