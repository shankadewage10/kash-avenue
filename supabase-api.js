/* Kash Avenue: Supabase connector.
   Replaces the old Google Apps Script link. The shop and admin pages call kaFetch()
   exactly the way they used to call the Google script, so their design is unchanged. */
(function () {
  var SB_URL = "https://spcwowkkmyqkwrhfykhl.supabase.co";
  var SB_KEY = "sb_publishable_NSJkM6romoXID9WKMoiZIA_tX1C02Gl";   // public key: safe in the browser
  var BIZ = { name: "KASH Avenue", whatsapp: "+94 74 169 8089", instagram: "@kash.avenue", site: "www.kashavenue.lk", siteUrl: "https://www.kashavenue.lk/", address: "", cur: "Rs." };  // shown on invoices
  var BUCKET = "product-images";
  var sb = window.supabase.createClient(SB_URL, SB_KEY);

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(t) { return parseInt(String(t || "0").replace(/[^0-9]/g, ""), 10) || 0; }
  function money(n) { var p = (Number(n) || 0).toFixed(2).split("."); return BIZ.cur + " " + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + p[1]; }
  function phone(p) { var d = String(p || "").replace(/\D/g, ""); if (d.indexOf("94") === 0 && d.length === 11) return d; if (d.charAt(0) === "0" && d.length === 10) return "94" + d.slice(1); if (d.length === 9) return "94" + d; return d; }
  function stObj(t) { var m = {}, has = false; String(t || "").split(";").forEach(function (x) { var i = x.lastIndexOf("="); if (i > 0) { m[x.slice(0, i).trim()] = Math.max(0, parseInt(x.slice(i + 1), 10) || 0); has = true; } }); return has ? m : null; }
  function stStr(m) { return m && typeof m === "object" ? Object.keys(m).map(function (k) { return k + "=" + m[k]; }).join(";") : ""; }
  function fail(e) { return { ok: false, error: (e && e.message) ? e.message : String(e) }; }

  function ordOld(o) {
    return { ref: o.ref, created: o.created, status: o.status, name: o.name || "", phone: o.phone || "", address: o.address || "",
      items: o.items || [], total: String(o.total || 0), paid: o.paid ? "yes" : "", note: o.note || "", deducted: o.deducted ? "yes" : "",
      email: o.email || "", cid: o.customer_id || "", shipping: o.shipping > 0 ? String(o.shipping) : "", invoiceNo: o.invoice_no || "", invoiceSent: o.invoice_sent || "", discType: o.discount_type || "", discValue: o.discount_value || 0, deleted: !!o.deleted_at, deletedAt: o.deleted_at || "" };
  }
  // Same maths as the database: line discounts, then order discount, then delivery.
  function calcOrder(o) {
    var lines = (o.items || []).map(function (i) {
      var gross = i.qty * i.price, t = i.dtype || "", v = Math.max(0, Number(i.dval) || 0), d = 0;
      if (t === "pct") d = Math.round(gross * Math.min(v, 100) / 100); else if (t === "amt") d = Math.min(Math.floor(v), gross); else t = "";
      return { gross: gross, disc: d, net: gross - d, type: t, val: v };
    });
    var sub = lines.reduce(function (a, l) { return a + l.net; }, 0), t = o.discType || "", v = Math.max(0, Number(o.discValue) || 0), od = 0;
    if (t === "pct") od = Math.round(sub * Math.min(v, 100) / 100); else if (t === "amt") od = Math.min(Math.floor(v), sub);
    var ship = Math.max(0, num(o.shipping));
    return { lines: lines, sub: sub, orderDisc: od, ship: ship, total: sub - od + ship };
  }
  function invoiceHtml(o) {
    var c = calcOrder(o), anyLine = c.lines.some(function (l) { return l.disc > 0; }), paid = o.paid === "yes";
    var d = new Date(o.created), ds = isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });
    var origin = (typeof location !== "undefined" && /^https?:/.test(location.origin)) ? location.origin : "https://kash-avenue.shankadewage10.workers.dev";
    var logo = origin + "/images/invoice-logo.png", wmk = origin + "/images/invoice-watermark.png";
    var rows = o.items.map(function (i, n) {
      var l = c.lines[n];
      return "<tr><td class='nmc'><div class='iname'>" + esc(i.name) + "</div><div class='isub'>" + (i.code ? esc(i.code) + " &nbsp;|&nbsp; " : "") + "Size " + esc(i.size) + "</div></td>" +
        "<td class='c'>" + i.qty + "</td><td>" + money(i.price) + "</td>" +
        (anyLine ? "<td class='dsc'>" + (l.disc > 0 ? "&minus;" + money(l.disc) + (l.type === "pct" ? "<br><span style='font-size:8pt'>(" + l.val + "%)</span>" : "") : "") + "</td>" : "") +
        "<td class='amt'>" + money(l.net) + "</td></tr>";
    }).join("");
    var bill = [o.phone, o.email, o.address].filter(Boolean).map(esc).join("<br>");
    var odLabel = "Order discount" + (o.discType === "pct" ? " (" + Math.min(o.discValue, 100) + "%)" : "");
    var css = "@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#e9e4d8;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
      "body{font-family:Helvetica,Arial,sans-serif;color:#1a1a1a}a{color:inherit;text-decoration:none}" +
      ".noprint{text-align:center;padding:12px}.noprint button{padding:10px 22px;font-size:15px;cursor:pointer}" +
      ".sheet{position:relative;width:210mm;min-height:297mm;margin:0 auto;background:#fff;padding:17mm 17mm 22mm;display:flex;flex-direction:column;box-shadow:0 0 8px rgba(0,0,0,.25);overflow:hidden}" +
      ".bar{position:absolute;left:0;top:0;right:0;height:2.8mm;background:#c9a24d}" +
      ".hd{display:flex;justify-content:space-between;align-items:flex-start}.logo{width:37mm;height:auto;display:block}.rt{text-align:right}.hd .rt{margin-top:-3mm}" +
      ".inv{color:#c9a24d;font-weight:700;font-size:12pt;letter-spacing:.02em}.no{font-weight:700;font-size:11pt;margin-top:1.5mm}.mt{color:#666;font-size:9pt;margin-top:1.4mm}" +
      ".pill{display:inline-block;margin-top:4mm;background:#f7f3ea;color:#9a7420;font-weight:700;font-size:8pt;letter-spacing:.04em;padding:2.6mm 9mm;border-radius:999px}" +
      ".parties{display:flex;justify-content:space-between;margin-top:11mm}.lab{color:#c9a24d;font-weight:700;font-size:7.5pt;letter-spacing:.05em}" +
      ".nm{font-weight:700;font-size:11pt;margin:1.6mm 0 1.2mm}.ln{color:#555;font-size:9pt;line-height:1.6}.rule{height:.3mm;background:#c9a24d;margin:8mm 0 8mm}" +
      "table.it{width:100%;border-collapse:collapse}.it th{background:#f7f3ea;font-size:8pt;font-weight:700;padding:3.4mm 3mm;text-align:right}" +
      ".it th:first-child{text-align:left;border-radius:2mm 0 0 2mm}.it th:last-child{border-radius:0 2mm 2mm 0}.it th.c,.it td.c{text-align:center}" +
      ".it td{padding:5mm 3mm;border-bottom:.2mm solid #eadfc2;font-size:9pt;text-align:right;vertical-align:top;white-space:nowrap}.it td.nmc{text-align:left;white-space:normal;width:44%}" +
      ".iname{font-weight:700;font-size:9.5pt}.isub{color:#777;font-size:8.5pt;margin-top:1.2mm}.dsc{color:#9a7420}.amt{font-weight:700}" +
      ".tot{margin:7mm 0 0 auto;width:52mm;font-size:9.5pt}.tot .r{display:flex;justify-content:space-between;padding:1.6mm 0;color:#555}.tot .r span:last-child{color:#1a1a1a}.tot .r.od span{color:#9a7420}" +
      ".tot .g{border-top:.3mm solid #c9a24d;margin-top:2mm;padding-top:3mm;display:flex;justify-content:space-between;align-items:baseline}.tot .g b{font-size:11pt}.tot .g .v{font-size:13pt;color:#9a7420;font-weight:700}" +
      ".wm{position:absolute;left:50%;top:187mm;width:40mm;margin-left:-20mm;pointer-events:none}.grow{flex:1}" +
      ".close{text-align:right;margin-top:14mm}.close .a{color:#c9a24d;font-weight:700;font-size:7.5pt;letter-spacing:.05em}.close .b{font-weight:700;font-size:10pt;margin:2.4mm 0 1.6mm}.close .c{color:#666;font-size:8.5pt;line-height:1.6}" +
      ".ft{border-top:.3mm solid #cdb87a;margin-top:8mm;padding-top:4mm;text-align:center;color:#777;font-size:8pt}" +
      "@media print{html,body{background:#fff}.sheet{margin:0;box-shadow:none}.noprint{display:none}}" +
      "@media screen and (max-width:820px){.sheet{width:100%;min-height:0;padding:16px 16px 20px}.logo{width:110px}.wm{display:none}.it td,.it th{padding-left:4px;padding-right:4px}.it td{white-space:normal;font-size:8.5pt}.it td.nmc{width:34%}.tot{width:100%}}";
    return "<!DOCTYPE html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Invoice " + esc(o.invoiceNo) + "</title><style>" + css + "</style></head><body>" +
      "<div class='noprint'><button onclick='window.print()'>Print or save as PDF (A4)</button></div>" +
      "<div class='sheet'><div class='bar'></div>" +
      "<div class='hd'><img class='logo' src='" + logo + "' alt='" + esc(BIZ.name) + "'><div class='rt'><div class='inv'>INVOICE</div><div class='no'>" + esc(o.invoiceNo) + "</div><div class='mt'>Order " + esc(o.ref) + "</div><div class='mt'>" + esc(ds) + "</div><div class='pill'>" + (paid ? "PAID" : "PAYMENT PENDING") + "</div></div></div>" +
      "<div class='parties'><div><div class='lab'>BILL TO</div><div class='nm'>" + esc(o.name) + "</div><div class='ln'>" + bill + "</div></div>" +
      "<div class='rt'><div class='lab'>FROM</div><div class='nm'>" + esc(BIZ.name) + "</div><div class='ln'>WhatsApp &nbsp;" + esc(BIZ.whatsapp) + "<br>Instagram &nbsp;" + esc(BIZ.instagram) + "<br>Website &nbsp;<a href='" + esc(BIZ.siteUrl) + "'>" + esc(BIZ.site) + "</a>" + (BIZ.address ? "<br>" + esc(BIZ.address) : "") + "</div></div></div>" +
      "<div class='rule'></div>" +
      "<table class='it'><thead><tr><th>ITEM</th><th class='c'>QTY</th><th>PRICE</th>" + (anyLine ? "<th>DISCOUNT</th>" : "") + "<th>AMOUNT</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      "<div class='tot'><div class='r'><span>Subtotal</span><span>" + money(c.sub) + "</span></div>" +
      (c.orderDisc > 0 ? "<div class='r od'><span>" + esc(odLabel) + "</span><span>&minus;" + money(c.orderDisc) + "</span></div>" : "") +
      "<div class='r'><span>Delivery</span><span>" + (c.ship ? money(c.ship) : "As confirmed") + "</span></div>" +
      "<div class='g'><b>TOTAL</b><span class='v'>" + money(c.total) + "</span></div></div>" +
      "<img class='wm' src='" + wmk + "' alt=''><div class='grow'></div>" +
      "<div class='close'><div class='a'>WEAR YOUR STORY</div><div class='b'>Thank you for shopping with " + esc(BIZ.name) + "</div><div class='c'>Questions? Message us on WhatsApp<br>" + esc(BIZ.whatsapp) + " &nbsp;|&nbsp; " + esc(BIZ.instagram) + " &nbsp;|&nbsp; <a href='" + esc(BIZ.siteUrl) + "'>" + esc(BIZ.site) + "</a></div></div>" +
      "<div class='ft'>" + esc(BIZ.name) + " &nbsp;&bull;&nbsp; Wear Your Story &nbsp;&bull;&nbsp; <a href='" + esc(BIZ.siteUrl) + "'>" + esc(BIZ.site) + "</a></div></div></body></html>";
  }

  var HOLDS = ["Confirmed", "Packed", "Shipped", "Delivered"];
  async function sendInvoice(ref, force) {
    try {
      var r = await sb.functions.invoke("send-invoice", { body: { ref: ref, force: !!force } });
      if (r.error) {
        var msg = r.error.message || "Could not send";
        if (r.error.name === "FunctionsFetchError") msg = "The email function could not be reached. In Supabase, check that an Edge Function named exactly send-invoice is deployed and active.";
        try { var j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (e) {}
        return { ok: false, error: msg };
      }
      return r.data && r.data.ok ? { ok: true } : { ok: false, error: (r.data && r.data.error) || "Could not send" };
    } catch (e) { return fail(e); }
  }
  async function session() { var r = await sb.auth.getSession(); return r.data && r.data.session; }
  async function isRemoved(uid) {
    var r = await sb.from("customers").select("deleted_at").eq("id", uid).maybeSingle();
    return !!(r.data && r.data.deleted_at);
  }
  async function profile() {
    var s = await session(); if (!s) return null;
    var r = await sb.from("customers").select("id,name,phone,email,verified").eq("id", s.user.id).maybeSingle();
    return r.data ? { id: r.data.id, name: r.data.name, phone: r.data.phone, email: r.data.email } : null;
  }

  // ---------- public shop data ----------
  async function get() {
    var res = await Promise.all([sb.from("products").select("*").order("sort_order"), sb.from("settings").select("*")]);
    if (res[0].error) throw res[0].error;
    var st = {}; (res[1].data || []).forEach(function (r) { st[r.key] = r.value; });
    return { v: 3, settings: st, products: res[0].data.map(function (p) {
      return { id: p.id, name: p.name, code: p.code || "", category: p.category, price: String(p.price), sizes: p.sizes, colour: p.colour, image: p.image, status: p.status, badge: p.badge, stock: stStr(p.stock) };
    }) };
  }

  // ---------- everything else ----------
  async function post(b) {
    var a = b.action, r;
    try {
      // customers
      if (a === "register") {
        var name = String(b.name || "").trim().slice(0, 80), email = String(b.email || "").trim().toLowerCase(), ph = phone(b.phone), pw = String(b.password || "");
        if (name.length < 2) return { ok: false, error: "Please enter your name." };
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Please enter a valid email address." };
        if (!/^\d{9,15}$/.test(ph)) return { ok: false, error: "Please enter a valid phone number." };
        if (pw.length < 8) return { ok: false, error: "Your password must be at least 8 characters." };
        r = await sb.auth.signUp({ email: email, password: pw, options: { data: { name: name, phone: ph } } });
        if (r.error) return { ok: false, error: r.error.message };
        if (r.data.user && r.data.user.identities && !r.data.user.identities.length) return { ok: false, error: "This email is already registered. Please sign in." };
        return { ok: true, verify: true };
      }
      if (a === "verify") {
        r = await sb.auth.verifyOtp({ email: String(b.email || "").trim().toLowerCase(), token: String(b.code || "").trim(), type: "signup" });
        if (r.error) return { ok: false, error: "That code is wrong or has expired." };
        return { ok: true, token: "session", profile: await profile() };
      }
      if (a === "resend") {
        r = await sb.auth.resend({ type: "signup", email: String(b.email || "").trim().toLowerCase() });
        return r.error ? { ok: false, error: "We could not send the email. Please wait a minute and try again." } : { ok: true };
      }
      if (a === "forgot") {
        await sb.auth.signInWithOtp({ email: String(b.email || "").trim().toLowerCase(), options: { shouldCreateUser: false } });
        return { ok: true };
      }
      if (a === "reset") {
        var pw2 = String(b.password || "");
        if (pw2.length < 8) return { ok: false, error: "Your password must be at least 8 characters." };
        r = await sb.auth.verifyOtp({ email: String(b.email || "").trim().toLowerCase(), token: String(b.code || "").trim(), type: "email" });
        if (r.error) return { ok: false, error: "That code is wrong or has expired." };
        var u = await sb.auth.updateUser({ password: pw2 }); await sb.auth.signOut();
        return u.error ? { ok: false, error: u.error.message } : { ok: true };
      }
      if (a === "login") {
        var id = String(b.ident || "").trim().toLowerCase();
        if (id.indexOf("@") < 1) return { ok: false, error: "Please sign in with your email address." };
        r = await sb.auth.signInWithPassword({ email: id, password: String(b.password || "") });
        if (r.error) {
          if (/not confirmed/i.test(r.error.message)) { await sb.auth.resend({ type: "signup", email: id }); return { ok: false, error: "verify", email: id }; }
          return { ok: false, error: "Wrong email or password." };
        }
        if (await isRemoved(r.data.user.id)) { await sb.auth.signOut(); return { ok: false, error: "This account has been removed. Please contact us on WhatsApp." }; }
        return { ok: true, token: "session", profile: await profile() };
      }
      if (a === "order") {
        if (b.account) { var ss = await session(); if (!ss || await isRemoved(ss.user.id)) return { ok: false, error: "auth" }; }
        r = await sb.rpc("place_order", { p_ref: b.ref || null, p_name: b.name || "", p_phone: phone(b.phone), p_email: String(b.email || "").trim(), p_address: b.address || "", p_items: b.items || [] });
        return r.error ? fail(r.error) : r.data;
      }
      if (a === "profile") {
        r = await sb.rpc("update_my_profile", { p_name: String(b.name || ""), p_phone: phone(b.phone) });
        return r.error ? fail(r.error) : r.data;
      }
      if (a === "me") {
        var s = await session(), p = s && await profile(); if (!p || await isRemoved(s.user.id)) return { ok: false, error: "auth" };
        var q = await sb.from("orders").select("*").eq("customer_id", s.user.id).is("deleted_at", null).order("created", { ascending: false });
        return { ok: true, profile: p, orders: (q.data || []).map(function (o) {
          var x = ordOld(o); return { ref: x.ref, created: x.created, status: x.status, items: x.items, total: x.total, shipping: x.shipping, paid: x.paid, discType: x.discType, discValue: x.discValue, invoiceNo: x.invoiceNo, invoice: x.invoiceNo ? invoiceHtml(x) : "" };
        }) };
      }

      // admin (must be signed in as an admin: the database enforces this)
      if (a === "ping") { r = await sb.rpc("is_admin"); return r.data === true ? { ok: true } : { ok: false, error: "This account is not an admin." }; }
      if (a === "save") {
        r = await sb.rpc("admin_save_products", { p_products: (b.products || []).map(function (p) {
          return { id: p.id || null, name: p.name, code: p.code, category: p.category, price: p.price, sizes: p.sizes, colour: p.colour, image: p.image, status: p.status, badge: p.badge, stock: stObj(p.stock) };
        }) });
        return r.error ? fail(r.error) : { ok: true };
      }
      if (a === "stockSet") {
        r = await sb.rpc("admin_set_stock", { p_updates: (b.updates || []).map(function (x) { return { code: x.code || "", name: x.name, stock: stObj(x.stock) }; }) });
        return r.error ? fail(r.error) : r.data;
      }
      if (a === "saveSettings") {
        r = await sb.rpc("admin_save_settings", { p_settings: b.settings || {} });
        return r.error ? fail(r.error) : { ok: true };
      }
      if (a === "orders") {
        r = await sb.from("orders").select("*").order("created", { ascending: false }).limit(1000);
        return r.error ? fail(r.error) : { ok: true, orders: r.data.slice().reverse().map(ordOld) };
      }
      if (a === "customers") {
        var cs = await sb.from("customers").select("*").order("created", { ascending: true }), os = await sb.from("orders").select("customer_id");
        if (cs.error) return fail(cs.error);
        var cnt = {}; (os.data || []).forEach(function (o) { if (o.customer_id) cnt[o.customer_id] = (cnt[o.customer_id] || 0) + 1; });
        return { ok: true, customers: cs.data.map(function (c) { return { id: c.id, created: c.created, name: c.name, phone: c.phone, email: c.email, verified: !!c.verified, orders: cnt[c.id] || 0, deleted: !!c.deleted_at, deletedAt: c.deleted_at || "" }; }) };
      }
      if (a === "customerDelete" || a === "customerRestore") {
        r = await sb.rpc("admin_set_customer_deleted", { p_id: b.id, p_deleted: a === "customerDelete" });
        return r.error ? fail(r.error) : r.data;
      }
      if (a === "orderDelete" || a === "orderRestore") {
        r = await sb.rpc("admin_set_order_deleted", { p_ref: b.ref, p_deleted: a === "orderDelete" });
        if (r.error) return fail(r.error);
        if (!r.data.ok) return r.data;
        var st2 = {}; Object.keys(r.data.stock || {}).forEach(function (k) { st2[k] = stStr(r.data.stock[k]); });
        return { ok: true, stock: st2, deletedAt: r.data.deletedAt || "" };
      }
      if (a === "orderUpdate") {
        r = await sb.rpc("admin_update_order", { p_ref: b.ref, p_status: b.status, p_paid: !!b.paid, p_note: b.note || "", p_shipping: b.shipping === "" || b.shipping == null ? 0 : num(b.shipping), p_line_disc: b.lineDisc || null, p_disc_type: b.discType == null ? null : b.discType, p_disc_value: b.discType == null ? null : Math.max(0, parseInt(b.discValue, 10) || 0) });
        if (r.error) return fail(r.error);
        if (!r.data.ok) return r.data;
        var stock = {}; Object.keys(r.data.stock || {}).forEach(function (k) { stock[k] = stStr(r.data.stock[k]); });
        var ord = ordOld(r.data.order), mail = "";
        if (ord.invoiceNo && !ord.invoiceSent && HOLDS.indexOf(ord.status) > -1) {
          if (!ord.email) mail = "No email on this order. Use View invoice and send it on WhatsApp.";
          else { var em = await sendInvoice(ord.ref, false); if (em.ok) { mail = "sent"; ord.invoiceSent = new Date().toISOString(); } else mail = "Invoice email failed: " + em.error; }
        }
        return { ok: true, order: ord, stock: stock, mail: mail };
      }
      if (a === "invoice" || a === "invoiceResend") {
        if (a === "invoiceResend") return await sendInvoice(b.ref, true);
        r = await sb.from("orders").select("*").eq("ref", b.ref).maybeSingle();
        if (!r.data) return { ok: false, error: "Order not found" };
        var o = ordOld(r.data); if (!o.invoiceNo) return { ok: false, error: "Approve the order first to create an invoice." };
        return { ok: true, html: invoiceHtml(o) };
      }
      if (a === "upload") {
        var bin = atob(String(b.data || "").replace(/^data:[^,]*,/, "")), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        var path = Date.now() + "-" + String(b.name || "photo.jpg").replace(/[^\w.-]+/g, "-");
        var up = await sb.storage.from(BUCKET).upload(path, new Blob([bytes], { type: b.mime || "image/jpeg" }), { contentType: b.mime || "image/jpeg" });
        if (up.error) return fail(up.error);
        return { ok: true, url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
      }
      return { ok: false, error: "Unknown action" };
    } catch (e) { return fail(e); }
  }

  function reply(o) { return new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } }); }
  window.kaFetch = function (url, opts) {
    if (opts && opts.body) return post(JSON.parse(opts.body)).then(reply);
    return get().then(reply);                    // a failed read rejects, so pages fall back safely
  };
  window.kaAdminLogin = async function (email, password) {
    var r = await sb.auth.signInWithPassword({ email: String(email || "").trim(), password: String(password || "") });
    if (r.error) return { ok: false, error: "Wrong email or password." };
    var p = await post({ action: "ping" }); if (!p.ok) await sb.auth.signOut(); return p;
  };
  window.kaAdminResume = async function () { return (await session()) ? post({ action: "ping" }) : { ok: false }; };
  window.kaUploadFile = async function (file) {      // videos and other big files go straight to storage
    try {
      var path = Date.now() + "-" + String(file.name || "video.mp4").replace(/[^\w.-]+/g, "-");
      var up = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || "video/mp4", cacheControl: "31536000" });
      if (up.error) return fail(up.error);
      return { ok: true, url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
    } catch (e) { return fail(e); }
  };
  window.kaSignOut = function () { return sb.auth.signOut(); };
})();
