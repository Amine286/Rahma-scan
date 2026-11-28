// Supabase Edge Function: admin-workers
// تسمح للأدمن فقط بإنشاء حساب عامل، تغيير كلمة مروره، أو حذفه نهائياً.
// تستعمل مفتاح service_role الذي تضيفه Supabase تلقائياً داخل الدالة (لا يظهر في الموقع أبداً).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const send = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1) التحقق أن المتصل أدمن فعلاً (باستعمال رمز دخوله هو)
    const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: isAdmin } = await caller.rpc("is_admin");
    if (isAdmin !== true) return send(403, { message: "للأدمن فقط" });

    const admin = createClient(url, service, { auth: { persistSession: false } });
    const b = await req.json();
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(400, { message: "بريد غير صالح" });

    const findUser = async () => {
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (error) throw error;
        const u = data.users.find((x) => (x.email ?? "").toLowerCase() === email);
        if (u) return u;
        if (data.users.length < 200) break;
      }
      return null;
    };
    const pwOk = (p: unknown) => typeof p === "string" && p.length >= 8 && p.length <= 72;

    if (b.action === "create") {
      const name = String(b.name ?? "").trim();
      if (!name) return send(400, { message: "اكتب اسم العامل" });
      if (!pwOk(b.password)) return send(400, { message: "كلمة المرور من 8 إلى 72 حرفاً" });
      const ex = await findUser();
      if (ex) {
        const { error } = await admin.auth.admin.updateUserById(ex.id, { password: b.password, email_confirm: true });
        if (error) throw error;
      } else {
        const { error } = await admin.auth.admin.createUser({ email, password: b.password, email_confirm: true });
        if (error) throw error;
      }
      const { error: e2 } = await admin.from("workers").upsert({ email, name, phone: b.phone || null, active: true });
      if (e2) throw e2;
      await admin.from("worker_requests").update({ status: "approved" }).eq("email", email);
      return send(200, { ok: true });
    }

    if (b.action === "set_password") {
      if (!pwOk(b.password)) return send(400, { message: "كلمة المرور من 8 إلى 72 حرفاً" });
      const u = await findUser();
      if (!u) return send(404, { message: "لا يوجد حساب بهذا البريد" });
      const { error } = await admin.auth.admin.updateUserById(u.id, { password: b.password });
      if (error) throw error;
      return send(200, { ok: true });
    }

    if (b.action === "delete") {
      const u = await findUser();
      if (u) {
        // لا نحذف حساب أدمن بالخطأ
        const { data: adm } = await admin.from("admins").select("user_id").eq("user_id", u.id);
        if (adm && adm.length) return send(400, { message: "هذا حساب أدمن، لا يُحذف من هنا" });
        const { error } = await admin.auth.admin.deleteUser(u.id);
        if (error) throw error;
      }
      await admin.from("workers").delete().eq("email", email);
      await admin.from("worker_requests").delete().eq("email", email);
      return send(200, { ok: true });
    }

    return send(400, { message: "إجراء غير معروف" });
  } catch (e) {
    return send(500, { message: (e as Error).message ?? "خطأ" });
  }
});
