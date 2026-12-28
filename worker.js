const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function clean(value, max = 500) {
  return String(value ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/quote") {
      if (request.method !== "POST") {
        return json({ success: false, message: "Method not allowed." }, 405);
      }

      const origin = request.headers.get("Origin");
      if (origin) {
        try {
          const originUrl = new URL(origin);
          if (originUrl.host !== url.host || !["https:", "http:"].includes(originUrl.protocol)) {
            return json({ success: false, message: "Origin not allowed." }, 403);
          }
        } catch {
          return json({ success: false, message: "Invalid origin." }, 403);
        }
      }

      if (!env.RESEND_API_KEY) {
        return json({ success: false, message: "Email service is not configured." }, 503);
      }

      let input;
      try {
        input = await request.json();
      } catch {
        return json({ success: false, message: "Invalid request body." }, 400);
      }

      const name = clean(input.name, 120);
      const phone = clean(input.phone, 40);
      const phoneConfirm = clean(input.phoneConfirm, 40);
      const city = clean(input.city, 100);
      const count = clean(input.count, 20);
      const product = clean(input.product, 120);
      const productPrice = clean(input.productPrice, 50);

      if (!name || !phone || !phoneConfirm || !city) {
        return json({ success: false, message: "Please complete all required fields." }, 400);
      }
      if (phone !== phoneConfirm) {
        return json({ success: false, message: "Phone numbers do not match." }, 400);
      }
      if (!/^[+0-9\s().-]{7,40}$/.test(phone)) {
        return json({ success: false, message: "Invalid phone number." }, 400);
      }
      if (count && (!/^\d{1,4}$/.test(count) || Number(count) < 1)) {
        return json({ success: false, message: "Invalid vehicle count." }, 400);
      }

      const rows = [
        ["Nom / Société", name],
        ["Téléphone", phone],
        ["Ville", city],
        ["Nombre de véhicules", count || "Non précisé"],
        ["Offre", product || "Non précisée"],
        ["Prix", productPrice || "Non précisé"],
      ];
      const html = `
        <div style="font-family:Arial,sans-serif;line-height:1.7;color:#102033">
          <h2>Nouvelle demande ORTTRACK</h2>
          <table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">
            ${rows.map(([label, value]) => `<tr><th align="left" style="border:1px solid #d9e2ec;background:#f4f7fa">${escapeHtml(label)}</th><td style="border:1px solid #d9e2ec">${escapeHtml(value)}</td></tr>`).join("")}
          </table>
          <p style="color:#64748b;font-size:12px">Demande envoyée depuis orttrack.ma</p>
        </div>`;

      let mailResponse;
      try {
        mailResponse = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.RESEND_FROM || "ORTTRACK Website <leads@orttrack.ma>",
            to: ["Orttrack@gmail.com"],
            subject: `Nouvelle demande ORTTRACK — ${name}`,
            html,
          }),
        });
      } catch (error) {
        console.error("Resend network error:", error);
        return json({ success: false, message: "Email provider is temporarily unavailable." }, 502);
      }

      const mailText = await mailResponse.text();
      let mailResult = null;
      try { mailResult = JSON.parse(mailText); } catch { mailResult = null; }

      if (!mailResponse.ok || !mailResult?.id) {
        console.error("Resend rejected email:", mailResponse.status, mailText.slice(0, 1000));
        return json({
          success: false,
          message: "Email provider did not accept the request.",
          providerStatus: mailResponse.status,
        }, 502);
      }

      return json({ success: true, id: mailResult.id });
    }

    return env.ASSETS.fetch(request);
  },
};
