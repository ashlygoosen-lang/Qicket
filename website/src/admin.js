const $ = (q) => document.querySelector(q),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
const labels={banner:'Top banner',inline:'News feed and articles',sidebar:'Sidebar / after article',feature:'Sponsored business feature',video:'Skippable video before shorts',reward:'Rewarded premium unlock'}
const inventory=Object.keys(labels)
const tick=(k,title,on)=>'<label style="display:flex;align-items:center;gap:8px"><input style="width:auto" type="checkbox" name="'+k+'" '+(on?'checked':'')+'>'+title+'</label>'
const choices=keys=>'<fieldset><legend>Placements</legend>'+inventory.map(k=>tick('slot_'+k,labels[k],keys.includes(k))).join('')+'</fieldset>'
const titles = [
  "Overview",
  "Users",
  "Videos",
  "Company ads",
  "Coin pricing",
  "Earnings","Enquiries","Newsroom",
];
const paths = [
  "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21q0-7 8-7t8 7",
  "M3 4h18v16H3zM10 9l5 3-5 3z",
  "M3 10l16-6v16L3 14zM7 16l2 5h4l-2-4M22 10v4",
  "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M14 8h-4v8h4M9 12h5",
  "M3 3v18h18M7 16l4-5 3 2 7-8",
];
const icon = (i) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[i]}"/></svg>`;
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-do="${action}" data-id="${esc(id)}">${label}</button>`;
const primary = (label, action, id) => btn(label, action, id, "primary"),
  badge = (s) => `<span class="badge ${s}">${s}</span>`;
const day = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10),
  date = (ms) =>
    new Date(ms).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
const box = (title, body, extra = "") =>
  `<article class="box"><div class="row"><h2>${title}</h2>${extra}</div>${body}</article>`;
const empty = (label) => `<div class="empty">${label}</div>`;
const table = (heads, rows) =>
  rows.length
    ? `<div class="scroll"><table><thead><tr>${heads.map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${rows.map((cols) => "<tr>" + cols.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`
    : empty("No matching records");
const metric = (name, v, sub, i) =>
  `<div class="box"><div class="row"><b>${name}</b><div class="icon">${icon(i)}</div></div><div class="metric">${v}</div><div class="muted">${sub}</div></div>`;
const sum = (a, k) => a.reduce((n, r) => n + r[k], 0);
let key = "owner",
  d,
  page = 0,
  filter = "all",
  query = "",
  period = "all",
  blob,
  loading = false,
  timer;

const money = (n) =>
  d.prices.currency +
  " " +
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const dialog = $("dialog");
function notify(msg) {
  const out = $("output");
  out.textContent = msg;
  out.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (out.hidden = true), 4000);
}
async function api(path, body) {
  const r = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: {
      "X-Flicker": "web",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw Error((await r.json()).error);
  return path.startsWith("/preview/") ? r.blob() : r.json();
}
function lock() {
  sessionStorage.removeItem("flickerKey");
  key = "";
  d = null;
  dialog.close();
  $("nav").innerHTML = "";
  $("h1").textContent = "Dashboard locked";
  $("#tools").innerHTML = "";
  $("#content").innerHTML = box(
    "Private access",
    "<p>Sign in with the site owner account.</p>",
  );
}
async function load(body) {
  if (loading) return;
  loading = true;
  try {
    const current = key;
    const next = await api(body ? "/change" : "/state", body);
    if (!key || key !== current) return;
    d = next;
    sessionStorage.setItem("flickerKey", key);
    dialog.close();
    render();
    if (body) notify("Changes saved");
  } catch (e) {
    if (!d) lock();
    if (dialog.open) $("#err").textContent = e.message;
    else notify(e.message);
  } finally {
    loading = false;
  }
}
function chart() {
  const bars = Array.from({ length: 7 }, (_, i) => {
    const t = day(Date.now() - (6 - i) * 86400000);
    return { day: t, count: d.daily.find((v) => v.day === t)?.views || 0 };
  });
  const top = Math.max(1, ...bars.map((v) => v.count));
  return box(
    "Sponsor unlocks",
    '<p>Completed views over the last seven days · UTC</p><div class="chart">' +
      bars
        .map(
          (v) =>
            `<div class="bar"><b>${v.count}</b><div style="height:${(v.count / top) * 72}%"></div>${v.day.slice(5)}</div>`,
        )
        .join("") +
      "</div>",
  );
}
const entry = (l, r) => `<div class="row entry"><div>${l}</div>${r}</div>`;
const label = (a, b) => `<b>${esc(a)}</b><div class="muted">${esc(b)}</div>`;
function render() {
  const waiting = d.videos.filter((c) => c.state === "pending"),
    live = d.videos.filter((c) => c.state === "published"),
    cash = d.payments.filter((x) => !x.void);
  $("nav").innerHTML = titles
    .map((t, i) =>
      btn(
        icon(i>=6?3:i) +
          t +
          (i === 2 && waiting.length ? "<b>" + waiting.length + "</b>" : ""),
        "nav",
        i,
        i === page ? "active" : "",
      ),
    )
    .join("");
  $("h1").textContent = titles[page];
  $("#date").textContent =
    date(Date.now()) +
    "  /  " +
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("#tools").innerHTML =
    btn("↻ Refresh", "refresh") +
    (page === 3
      ? primary("+ New campaign", "ad")
      : page === 5
        ? primary("+ Record payment", "payment")
        : page === 0
          ? primary("Review queue", "queue")
          : "");
  let html = "";
  if (!page) {
    html =
      '<div class="grid">' +
      metric(
        "Cash received",
        money(sum(cash, "amount")),
        "Recorded net receipts",
        5,
      ) +
      metric(
        "Users",
        d.users.length,
        d.users.filter((u) => !u.blocked).length + " active",
        1,
      ) +
      metric(
        "In review",
        waiting.length,
        live.length +
          (live.length === 1 ? " published video" : " published videos"),
        2,
      ) +
      metric(
        "Live campaigns",
        d.ads.filter((a) => a.active).length,
        sum(d.ads, "completed") + " all-time unlocks",
        3,
      ) +
      "</div>";
    html +=
      '<div class="split">' +
      chart() +
      box(
        "Review queue",
        waiting
          .slice(0, 3)
          .map((c) =>
            entry(label(c.title, "@" + c.owner), btn("Review", "video", c.id)),
          )
          .join("") || empty("All caught up. New submissions appear here."),
        btn("View all", "queue", "", "link"),
      ) +
      "</div>";
    html +=
      '<div class="split">' +
      box(
        "Recent changes",
        d.history
          .slice(0, 6)
          .map((h) =>
            entry(
              esc(h.detail),
              '<span class="muted">' + date(h.stamp) + "</span>",
            ),
          )
          .join("") || empty("Admin changes will appear here."),
      ) +
      box(
        "Coin settings",
        entry("Premium unlock", "<b>" + d.prices.cost + " coins</b>") +
          entry("Daily reward", "<b>" + d.prices.reward + " coins</b>") +
          entry(
            "Coins spent since upgrade",
            "<b>" + sum(d.spending, "coins") + "</b>",
          ),
        btn("Edit", "nav", 4, "link"),
      ) +
      "</div>";
  }
  if (page === 1 || page === 2) {
    const filters =
      page === 1
        ? ["all", "active", "suspended"]
        : ["all", "pending", "published", "rejected"];
    html = box(
      page === 1 ? "Accounts" : "Submitted videos",
      '<div id="rows"></div>',
      `<div class="actions"><input id="query" type="search" placeholder="Search ${page === 1 ? "usernames" : "titles or creators"}" value="${esc(query)}"><select id="filter">${filters.map((v) => "<option " + (v === filter ? "selected" : "") + ' value="' + v + '">' + v[0].toUpperCase() + v.slice(1) + "</option>").join("")}</select></div>`,
    );
  }
  if (page === 3)
    html = box(
      "Sponsor campaigns",
      btn('Placements & Google ads','adSettings')+
      '<p>AdSense '+(d.settings?.googleWeb?'on':'off')+' · AdMob '+(d.settings?.googleMobile?'test mode':'off')+' · '+(6-(d.settings?.disabled||[]).length)+' of 6 placements enabled</p><p>Company campaigns take priority. Only completed premium unlocks accrue campaign earnings here. Check Google reports for network revenue.</p>' +
        table(
          [
            "Company",
            "Status",
            "Per unlock",
            "Completed",
            "Estimated",
            "Manage",
          ],
          d.ads.map((a) => [
            label(a.brand, a.headline),
            badge(a.active ? "active" : "paused") + (a.demo ? " · Demo" : ""),
            money(a.rate),
            a.completed,
            money(a.earned),
            btn("Edit", "ad", a.id) +
              btn(a.active ? "Pause" : "Resume", "toggle", a.id),
          ]),
        ),
    );
  if (page === 4)
    html =
      '<div class="split">' +
      box(
        "Default coin prices",
        `<form id="prices">${num("cost", "Coins per premium video", d.prices.cost)}${num("reward", "Daily reward in coins", d.prices.reward)}${field("currency", "Ledger currency · three letters", d.prices.currency, 'maxlength="3" pattern="[A-Za-z]{3}"')}<button class="primary">Save settings</button></form>`,
      ) +
      box(
        "How pricing works",
        '<p>These settings apply to connected accounts. Daily rewards reset at midnight UTC. Existing balances and unlocked videos stay unchanged.</p><div class="lede">Set a different cost for one premium video under Videos → Review. Leave the field blank to use the default.</div><p>Set the ledger currency before entering rates or receipts. Store prices for Plus are managed through your app stores.</p>',
      ) +
      "</div>";
  if (page === 5) {
    const within = (x) =>
      period === "all" ||
      x.day >= day(Date.now() - (Number(period) - 1) * 86400000);
    const receipts = cash.filter(within),
      ads = d.daily.filter(within);
    html = box(
      "Reporting period",
      "<p>Dates use UTC. Cash totals include only payments you record, less refunds. Sponsor estimates are shown separately.</p>",
      '<select id="period">' +
        ["all", "7", "30", "90"]
          .map(
            (v) =>
              '<option value="' +
              v +
              '" ' +
              (period === v ? "selected" : "") +
              ">" +
              (v === "all" ? "All time" : "Last " + v + " days") +
              "</option>",
          )
          .join("") +
        "</select>",
    );
    html +=
      '<div class="grid">' +
      metric(
        "Cash received",
        money(sum(receipts, "amount")),
        "All sources, net",
        5,
      ) +
      metric(
        "Sponsorships",
        money(
          sum(
            receipts.filter((x) => x.source === "Sponsorship"),
            "amount",
          ),
        ),
        "Recorded payments",
        3,
      ) +
      metric(
        "Plus payouts",
        money(
          sum(
            receipts.filter((x) => x.source === "Plus"),
            "amount",
          ),
        ),
        "Recorded payments",
        1,
      ) +
      metric(
        "Ad estimate",
        money(sum(ads, "earned")),
        sum(ads, "views") + " completed since upgrade",
        2,
      ) +
      "</div>";
    html += box(
      "Payment ledger",
      table(
        ["Date", "Source", "Reference", "Net amount", ""],
        d.payments
          .filter(within)
          .map((r) => [
            r.day,
            r.source,
            esc(r.note),
            money(r.amount),
            r.void ? badge("void") : btn("Void", "void", r.id),
          ]),
      ),
    );
  }
if(page===7)html=box('Daily international feed','<p>Last checked · '+(d.dailyNews.lastCheck?esc(new Date(d.dailyNews.lastCheck).toLocaleString()):'Pending')+'</p>'+table(['Section','Latest source date','Cached headlines'],d.dailyNews.sections.map(v=>[esc(v.category),esc(v.latest||'Pending'),v.count]))+'<details><summary>Source checks</summary>'+table(['Publisher','Section','Recent items'],d.dailyNews.sources.map(v=>[esc(v.publisher),esc(v.section),v.results]))+'</details>')+box('Newsroom',table(['Story','Section','Date','Status',''],d.news.map(r=>[esc(r.title),esc(r.category),esc(r.date),badge(r.active?'published':'draft'),r.syndicated?btn(r.active?'Hide':'Restore','visibility',r.id):btn('Edit','story',r.id)])),primary('+ Write article','story'))
if(page===6)html=box("Partner and support inbox",table(["Received","Company","Email","Message",""],d.leads.map(r=>[date(r.stamp),esc(r.company),esc(r.email),esc(r.brief),btn("Close","dismiss",r.id)])));$("#content").innerHTML = html;
  if ($("#rows")) {
    rows();
    $("#query").oninput = (e) => {
      query = e.target.value;
      rows();
    };
    $("#filter").onchange = (e) => {
      filter = e.target.value;
      rows();
    };
  }
  if ($("#prices"))
    $("#prices").onsubmit = (e) => {
      e.preventDefault();
      const v = values(e.target);
      load({
        action: "prices",
        cost: +v.cost,
        reward: +v.reward,
        currency: v.currency,
      });
    };
  if ($("#period"))
    $("#period").onchange = (e) => {
      period = e.target.value;
      render();
    };
}
function rows() {
  const matches = (text, state) =>
    (filter === "all" || filter === state) &&
    text.toLowerCase().includes(query.toLowerCase());
  $("#rows").innerHTML =
    page === 1
      ? table(
          ["User", "Access", "Coins", "Videos", "Manage"],
          d.users
            .filter((u) =>
              matches("@" + u.name, u.blocked ? "suspended" : "active"),
            )
            .map((u) => [
              label(
                "@" + u.name,
                u.plusUntil > Date.now() ? "Plus verified" : "",
              ),
              badge(u.blocked ? "suspended" : "active"),
              u.coins,
              u.clips,
              btn("Adjust coins", "balance", u.name) +
                btn(u.blocked ? "Restore" : "Suspend", "user", u.name),
            ]),
        )
      : table(
          ["Video", "Creator", "Status", "Access", "Updated", ""],
          d.videos
            .filter((c) => matches(c.title + " @" + c.owner, c.state))
            .map((c) => [
              label(c.title, c.ai ? "AI generated" : "Upload"),
              "@" + esc(c.owner),
              badge(c.state),
              c.premium ? (c.cost ?? d.prices.cost) + " coins" : "Free",
              date(c.created),
              btn("Review", "video", c.id),
            ]),
        );
}
const values = (f) => Object.fromEntries(new FormData(f));
function field(name, title, value = "", attrs = "required") {
  return `<label>${title}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
}
function num(n, t, v) {
  return field(n, t, v, 'type="number" min="1" max="100000" required');
}
function modal(title, body, submit, build) {
  $("#modal").innerHTML =
    '<div class="row"><h2>' +
    esc(title) +
    "</h2>" +
    btn("Close", "close") +
    "</div><form>" +
    body +
    '<p class="error" id="err" role="alert"></p><button class="primary">' +
    submit +
    "</button></form>";
  $("#modal form").onsubmit = (e) => {
    e.preventDefault();
    load(build(values(e.target)));
  };
  dialog.showModal();
}
dialog.onclose = () => {
  if (blob) URL.revokeObjectURL(blob);
  blob = null;
  $("#modal").replaceChildren();
};
document.onclick = async (e) => {
  const b = e.target.closest("button[data-do]");
  if (!b) return;
  const { do: act, id } = b.dataset;
  if(act==='visibility'){const r=d.news.find(v=>v.id===id);return load({action:'visibility',id,active:!r.active})}if(act==='story'){
const r=d.news.find(v=>v.id===id)||{}
const choices=(choices,value)=>choices.map(([k,t])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+t+'</option>').join('')
modal(id?'Edit article':'Write article',field('title','Headline',r.title,'required maxlength="150"')+
'<label>Section<select name="category">'+choices(['Politics','Business','General News'].map(x=>[x,x]),r.category)+'</select></label>'+
field('date','Report date',r.date||day(),'type="date" required max="'+day()+'"')+
'<label>Summary<textarea name="summary" rows="3" required maxlength="300">'+esc(r.summary)+'</textarea></label><label>Article<textarea name="body" rows="10" required maxlength="5000">'+esc(r.body)+'</textarea></label>'+
field('source','Source link · HTTPS',r.source,'type="url" required maxlength="700"')+
'<label>Illustration<select name="art">'+choices([[0,'Global trade'],[1,'International flags'],[2,'Island landscape'],[3,'Mobile technology']],r.art??1)+'</select></label><label style="display:block"><input type="checkbox" name="active" '+(r.active?'checked':'')+'> Publish on website and app</label><p>Uncheck to take this story offline and keep it as a draft.</p>',
'Save article',v=>({...v,action:'story',id,active:!!v.active,art:+v.art}))
return}
if(act==="lock"){location.href="/signout-with-chatgpt?return_to=%2F";return} if(act==="dismiss"&&confirm("Delete this enquiry?"))return load({action:"dismiss",id});
  if (act === "close") return dialog.close();
  if (act === "refresh") return load();
  if (!d) return;
  if (act === "nav" || act === "queue") {
    page = act === "queue" ? 2 : +id;
    filter = act === "queue" ? "pending" : "all";
    query = "";
    render();
    return;
  }
  if (act === "user") {
    const block = !d.users.find((u) => u.name === id).blocked;
    if (
      confirm(
        block
          ? "Suspend @" + id + "? This signs them out and hides their posts."
          : "Restore access and published videos for @" + id + "?",
      )
    )
      load({ action: "user", id, block });
  }
  if (act === "balance")
    modal(
      "Adjust @" + id,
      field(
        "delta",
        "Coin change · use minus to deduct",
        "",
        'type="number" required',
      ) + field("note", "Reason"),
      "Apply adjustment",
      (v) => ({ action: "balance", id, delta: +v.delta, note: v.note }),
    );
  if (act === "video") {
    const c = d.videos.find((v) => v.id === id);
    modal(
      c.title,
      "<p>@" +
        esc(c.owner) +
        " · " +
        c.state +
        '</p><div id="player">Loading video…</div>' +
        (c.premium
          ? field(
              "cost",
              "Coin price · blank uses " + d.prices.cost,
              c.cost ?? "",
              'type="number" min="1" max="100000"',
            )
          : "") +
        '<label>Decision<select name="state" required><option value="">Select a decision</option><option value="published">' +
        (c.state === "published" ? "Keep published" : "Approve and publish") +
        '</option><option value="rejected">' +
        (c.state === "published" ? "Take down" : "Reject") +
        "</option></select></label>" +
        field(
          "feedback",
          "Feedback · required for rejection",
          c.feedback,
          'maxlength="300"',
        ),
      "Save decision",
      (v) => ({
        action: "review",
        id,
        previous: c.state,
        state: v.state,
        feedback: v.feedback,
        cost: v.cost ? +v.cost : null,
      }),
    );
    const player = $("#player");
    try {
      const media = await api("/preview/" + id);
      if (!player.isConnected) return;
      blob = URL.createObjectURL(media);
      player.innerHTML = "<video controls playsinline></video>";
      player.firstChild.src = blob;
      player.firstChild.onerror = () =>
        (player.textContent =
          "This browser cannot play the file. Request an H.264 MP4.");
    } catch (e) {
      player.textContent = e.message;
    }
  }
  if (act === "toggle") {
    const a = d.ads.find((v) => v.id === id);
    load({ ...a, action: "campaign", active: !a.active });
  }
  if(act==='adSettings'){
 const s=d.settings||{}
 modal('Placements & Google ads',
 choices(inventory.filter(k=>!s.disabled?.includes(k)))+
 '<h3>Website · Google AdSense</h3><p>Enable after site approval and required consent setup. Blank units stay off.</p>'+
 tick('googleWeb','Enable AdSense',s.googleWeb)+field('client','Publisher ID',s.client,'placeholder="ca-pub-…"')+
 inventory.slice(0,3).map(k=>field(k,labels[k]+' · unit ID',s.units?.[k],'inputmode="numeric"')).join('')+
 '<h3>Mobile · AdMob</h3><p>Enter test for each test platform. Qicket 2.0 serves test banners only. Production needs a new build with your app IDs.</p>'+
 tick('googleMobile','Enable mobile banners',s.googleMobile)+field('android','Android unit',s.android,'placeholder="test"')+field('ios','iPhone unit',s.ios,'placeholder="test"'),
 'Save settings',v=>({action:'adSettings',disabled:inventory.filter(k=>!v['slot_'+k]),googleWeb:!!v.googleWeb,googleMobile:!!v.googleMobile,client:v.client,units:{banner:v.banner,inline:v.inline,sidebar:v.sidebar},android:v.android,ios:v.ios}))
 }
 if (act === "ad") {
    const a = d.ads.find((v) => v.id === id) || {};
    modal(
      id ? "Edit campaign" : "New campaign",
      field("brand", "Company", a.brand, 'required maxlength="70"') +
        field("headline", "Headline", a.headline, 'required maxlength="100"') +
        field("detail", "Message", a.detail, 'maxlength="240"') +
        field("image", "Image URL · HTTPS, optional", a.image, 'type="url"') +
        field("video","Pre-roll video · HTTPS MP4",a.video,'type="url"')+
        choices(a.placements||['reward'])+
        field("url", "Company website · HTTPS, optional", a.url, 'type="url"') +
        field(
          "rate",
          "Rate per completed unlock · " + d.prices.currency,
          ((a.rate || 0) / 100).toFixed(2),
          'type="number" min="0" step="0.01" required',
        ) +
        '<label style="display:block"><input type="checkbox" name="active" ' +
        (a.active ? "checked" : "") +
        '> Run this campaign</label><label style="display:block"><input type="checkbox" name="demo" ' +
        (a.demo ? "checked" : "") +
        "> Sample ad · zero earnings</label>",
      "Save campaign",
      (v) => ({
        ...v,
        id,
        action: "campaign",
        placements:inventory.filter(k=>v['slot_'+k]),
        rate: Math.round(+v.rate * 100),
        active: !!v.active,
        demo: !!v.demo,
      }),
    );
  }
  if (act === "payment")
    modal(
      "Record payment",
      field(
        "day",
        "Received on",
        day(),
        'type="date" required max="' + day() + '"',
      ) +
        '<label>Source<select name="source"><option>Sponsorship</option><option>Plus</option><option>Other</option></select></label>' +
        field("note", "Unique reference or invoice number") +
        field(
          "amount",
          "Net amount · " + d.prices.currency + " · negative for a refund",
          "",
          'type="number" step="0.01" required',
        ),
      "Record payment",
      (v) => ({ ...v, action: "payment", amount: Math.round(+v.amount * 100) }),
    );
  if (
    act === "void" &&
    confirm(
      "Void this entry? It will remain visible but will no longer count toward your total.",
    )
  )
    load({ action: "void", id });
};
if (key) load();
else lock();
