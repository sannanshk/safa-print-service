import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization." }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(url, serviceKey);

    const token = authHeader.replace(/^Bearer\s+/i, "");
    const { data: { user }, error: userError } =
      await adminClient.auth.getUser(token);

    if (userError || !user) {
      return json({ error: "Invalid login session." }, 401);
    }

    const { data: caller } = await adminClient
      .from("profiles")
      .select("role,is_active")
      .eq("id", user.id)
      .single();

    if (caller?.role !== "admin" || caller?.is_active !== true) {
      return json({ error: "Admin access required." }, 403);
    }

    const body = await req.json();
    const full_name = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!full_name || !email || password.length < 8) {
      return json({ error: "Enter valid details. Password must be 8 characters." }, 400);
    }

    const { data: created, error } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name },
      });

    if (error || !created.user) {
      return json({ error: error?.message || "Account creation failed." }, 400);
    }

    const { error: insertError } = await adminClient
      .from("profiles")
      .insert({
        id: created.user.id,
        email,
        full_name,
        role: "operator",
        is_active: true,
      });

    if (insertError) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json({ error: insertError.message }, 400);
    }

    return json({ success: true });

  } catch (err) {
    return json({
      error: err instanceof Error ? err.message : "Unexpected error.",
    }, 500);
  }
});
