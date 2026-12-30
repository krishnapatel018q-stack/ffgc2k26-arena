(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));

  const routes = [
    ["home", "⌂", "Home", []],
    ["ranks", "♛", "Rankings", ["leaderboard", "teams"]],
    ["events", "⚔", "Events", [
      "tasks",
      "polls",
      "eliminationArena",
      "decisionChamber"
    ]],
    ["arcade", "♟", "Arcade", ["arcadeHall"]],
    ["confession", "☏", "Confession Room", ["confessionRoom"]],
    ["spotlight", "✦", "Hall", ["spotlightSection"]],
    ["vip", "♛", "VIP Lounge", ["vipLounge"]],
    ["news", "▤", "News", ["announcements"]],
    ["profile", "◉", "Profile", ["myProfile", "supportMember"]]
  ];

  let member = null;
  let currentRoute = "home";
  let syncing = false;
  let vipProfilesCache = [];

  function create(tag, className = "", html = "") {
    const element = document.createElement(tag);
    element.className = className;
    element.innerHTML = html;
    return element;
  }


  function installVipLoungeStyles() {
    if ($("vipLoungeStyles")) return;
    const style = document.createElement("style");
    style.id = "vipLoungeStyles";
    style.textContent = [
      ".vip-lounge-panel{background:linear-gradient(145deg,#151515,#0b0b0b)!important;border:1px solid #6b5732!important;color:#f4efe5!important}",
      ".vip-lounge-intro{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:22px}",
      ".vip-headline-ticker{display:flex;align-items:center;gap:12px;min-height:42px;margin:0 0 20px;padding:0 12px;overflow:hidden;border:1px solid #735b2d;border-radius:9px;background:linear-gradient(90deg,#090909,#17130b 48%,#090909);box-shadow:inset 0 0 18px #c59a3b12}",
      ".home-headline-ticker{margin-top:18px;margin-bottom:24px}",
      ".vip-headline-ticker[hidden]{display:none!important}",
      ".vip-headline-live{flex:0 0 auto;display:flex;align-items:center;gap:6px;color:#e5c477;font-size:9px;font-weight:950;letter-spacing:1.5px}",
      ".vip-headline-live i{width:6px;height:6px;border-radius:50%;background:#63d68a;box-shadow:0 0 9px #63d68a;animation:vipHeadlinePulse 1.4s ease-in-out infinite}",
      ".vip-headline-window{flex:1;min-width:0;overflow:hidden;mask-image:linear-gradient(90deg,transparent,#000 3%,#000 97%,transparent)}",
      ".vip-headline-track{display:flex;width:max-content;align-items:center;animation:vipHeadlineScroll var(--vip-headline-duration,90s) linear infinite;will-change:transform}",
      ".vip-headline-copy{display:flex;flex:0 0 auto;align-items:center;gap:30px;padding-right:30px;white-space:nowrap;color:#f1d58f;font-size:13px;font-weight:800;letter-spacing:.45px;text-shadow:0 0 10px #d3a64b33}",
      ".vip-headline-copy b{color:#9f7a39;font-size:10px}",
      ".vip-headline-ticker:hover .vip-headline-track{animation-play-state:paused}",
      "@keyframes vipHeadlineScroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}",
      "@keyframes vipHeadlinePulse{50%{opacity:.35;box-shadow:0 0 2px #63d68a}}",
      "@media(prefers-reduced-motion:reduce){.vip-headline-track,.vip-headline-live i{animation:none!important}}",
      ".vip-lounge-intro small,.vip-lounge-kicker{color:#d7b875;letter-spacing:2px;font-size:10px;font-weight:800}",
      ".vip-lounge-intro h2{font-size:clamp(27px,4vw,42px);margin:8px 0;color:#ead6a8}",
      ".vip-lounge-intro p{color:#bcb3a2;margin:0;font-size:13px}",
      ".vip-lounge-search{display:block;width:100%;max-width:480px;margin:18px 0 24px}",
      ".vip-lounge-search input{width:100%;padding:13px 15px;border:1px solid #705c38!important;border-radius:12px;background:#111!important;color:#fff!important}",
      ".vip-featured-wrap{margin-bottom:26px;padding:15px;border:1px solid #8b6be0;border-radius:20px;background:radial-gradient(ellipse at 90% 0%,#7045c955,transparent 48%),linear-gradient(135deg,#1b1230,#100d19 72%);box-shadow:0 12px 38px #5b35a322,inset 0 0 26px #9d73ff0d}",
      ".vip-featured-wrap>small{display:flex;align-items:center;gap:8px;margin:0 0 12px;color:#e5caff;letter-spacing:2px;font-weight:950;font-size:10px}",
      ".vip-featured-wrap>small:before{content:'♛';font-size:17px;color:#d7b5ff;text-shadow:0 0 12px #b68aff}",
      ".vip-directory-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}",
      ".vip-profile-card{display:block;width:100%;text-align:left!important;padding:18px!important;border:1px solid #54452d!important;border-radius:16px!important;background:linear-gradient(145deg,#202020,#111)!important;color:#f7f1e7!important;cursor:default;transition:border-color .2s,transform .2s}",
      ".vip-profile-card:hover{border-color:#54452d!important;transform:none}",
      ".vip-profile-card.is-featured{position:relative;isolation:isolate;overflow:hidden;border:1px solid #b58cff!important;background:radial-gradient(ellipse at 88% 0%,#9b6aff55,transparent 48%),linear-gradient(120deg,#30204c,#171021 72%)!important;box-shadow:0 0 0 1px #8b62c944,0 10px 30px #0008,inset 0 0 30px #a879ff12}",
      ".vip-profile-card.is-featured:after{content:'♛ FEATURED • EXCLUSIVE';display:block;margin-top:14px;padding:8px 11px;border:1px solid #9e78d7;border-radius:9px;background:linear-gradient(90deg,#4b2d70,#251a38);color:#ead8ff;font-size:9px;font-weight:950;letter-spacing:1.8px;text-align:center}",
      ".vip-profile-card.is-featured .vip-card-top{color:#e0c8ff}",
      ".vip-profile-card.is-featured .vip-card-avatar{width:76px;height:76px;flex-basis:76px;border:2px solid #c4a0ff;box-shadow:0 0 18px #a77aff66}",
      ".vip-profile-card.is-featured .vip-card-copy h3{font-size:21px;color:#f3eaff}",
      ".vip-profile-card.is-featured .vip-card-copy p{color:#d8c9eb}",
      ".vip-profile-card.is-featured .vip-card-since{color:#c4a8e8}",
      ".vip-card-top{display:flex;justify-content:space-between;gap:8px;color:#d8b875;font-size:9px;letter-spacing:1.2px;font-weight:900;margin-bottom:14px}",
      ".vip-card-identity{display:flex;align-items:center;gap:13px}",
      ".vip-card-avatar{width:58px;height:58px;flex:0 0 58px;border-radius:50%;object-fit:cover;border:1px solid #b89554;background:#282319}",
      ".vip-card-avatar-empty{display:grid;place-items:center;color:#e4c47e;font-weight:900;font-size:23px}",
      ".vip-card-copy{min-width:0;flex:1}",
      ".vip-card-copy h3{font-size:17px;margin:0 0 5px;overflow-wrap:anywhere}",
      ".vip-card-copy p{font-size:12px;line-height:1.55;color:#c5bba8;margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}",
      ".vip-card-since{display:block;margin-top:14px;color:#a99a7d;font-size:9px;letter-spacing:1.1px}",
      ".vip-empty{padding:24px;border:1px dashed #655333;border-radius:14px;color:#bfb39c;text-align:center}",
      ".ffgc-vip-badge{display:inline-flex;vertical-align:middle;align-items:center;gap:4px;margin-left:9px;padding:4px 8px;border:1px solid #b99555;border-radius:999px;background:#2a2113;color:#e8c77d;font-size:10px;letter-spacing:1px;font-weight:900;white-space:nowrap}",
      "@media(max-width:650px){.vip-directory-grid{grid-template-columns:1fr}.vip-profile-card{padding:15px!important}.vip-card-copy h3{font-size:16px}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function vipCardMarkup(profile, featured) {
    const photo = profile.photo
      ? '<img class="vip-card-avatar" src="' + escapeHTML(profile.photo) + '" alt="">'
      : '<div class="vip-card-avatar vip-card-avatar-empty">' + escapeHTML((profile.name || "V").trim().charAt(0).toUpperCase()) + '</div>';
    const since = profile.vipSince
      ? new Date(profile.vipSince + "T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})
      : "Date unavailable";
    return '<div class="vip-profile-card' + (featured ? ' is-featured' : '') + '">' +
      '<div class="vip-card-top"><span>' + (featured ? '♛ EXCLUSIVE VIP' : '✦ VIP MEMBER') + '</span><span>' + (featured ? 'SPOTLIGHT' : 'VERIFIED') + '</span></div>' +
      '<div class="vip-card-identity">' + photo + '<div class="vip-card-copy"><h3>' + escapeHTML(profile.name) + '</h3><p>' + (profile.bio ? escapeHTML(profile.bio) : 'No bio added yet.') + '</p></div></div>' +
      '<small class="vip-card-since">VIP SINCE · ' + escapeHTML(since) + '</small></div>';
  }

  function renderVipHeadlines(headlines, tickerId = "vipHeadlineTicker", trackId = "vipHeadlineTrack") {
    const ticker = $(tickerId);
    const track = $(trackId);
    if (!ticker || !track) return;
    const active = (Array.isArray(headlines) ? headlines : []).filter(x => x && typeof x.text === 'string' && x.text.trim());
    if (!active.length) { ticker.hidden = true; track.innerHTML = ''; return; }
    const content = active.map(x => '<span>' + escapeHTML(x.text) + '</span><b>✦</b>').join('');
    track.innerHTML = '<div class="vip-headline-copy">' + content + '</div>';
    const firstCopy = track.firstElementChild;
    const viewportWidth = track.parentElement?.clientWidth || 320;
    let fillPasses = 0;
    while (firstCopy.scrollWidth < viewportWidth * 1.15 && fillPasses < 16) {
      firstCopy.insertAdjacentHTML('beforeend', content);
      fillPasses++;
    }
    const secondCopy = firstCopy.cloneNode(true);
    secondCopy.setAttribute('aria-hidden', 'true');
    track.appendChild(secondCopy);
    const length = active.reduce((sum,x) => sum + x.text.length, 0);
    track.style.setProperty('--vip-headline-duration', Math.max(150, Math.min(360, firstCopy.scrollWidth / 7.5)) + 's');
    ticker.hidden = false;
  }

  function renderVipDirectory() {
    const grid = $("vipDirectoryGrid");
    const featuredHost = $("vipFeatured");
    const count = $("vipDirectoryCount");
    if (!grid || !featuredHost) return;
    const query = ($("vipDirectorySearch")?.value || "").trim().toLowerCase();
    const visible = vipProfilesCache.filter(p => (p.name || "").toLowerCase().includes(query));
    const featured = visible.filter(p => p.featured);
    const others = visible.filter(p => !p.featured);
    if (count) count.textContent = visible.length + " VIP MEMBER" + (visible.length === 1 ? "" : "S");
    featuredHost.innerHTML = featured.length
      ? '<div class="vip-featured-wrap"><small>♛ FEATURED VIP · PREMIUM MEMBERS</small><div class="vip-directory-grid">' + featured.map(p => vipCardMarkup(p, true)).join("") + '</div></div>'
      : "";
    grid.innerHTML = others.map(p => vipCardMarkup(p, false)).join("") ||
      (!featured.length ? '<div class="vip-empty">No VIP members have been added yet.</div>' :
      (query ? '<div class="vip-empty">No other VIP members match this search.</div>' : ""));
  }

  async function loadEveryoneHeadlines() {
    const ticker = $("homeHeadlineTicker");
    if (!ticker) return;
    try {
      const response = await fetch("/api/vip/headlines", {credentials:"same-origin",cache:"no-store"});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Headlines unavailable");
      renderVipHeadlines((data.headlines || []).filter(x => (x.audience || "vip") === "everyone"), "homeHeadlineTicker", "homeHeadlineTrack");
    } catch (error) {
      console.warn("Home headlines unavailable:", error);
    }
  }

  async function loadVipLounge() {
    const grid = $("vipDirectoryGrid");
    const featuredHost = $("vipFeatured");
    if (!grid || !featuredHost) return;
    if (!member) {
      featuredHost.innerHTML = "";
      grid.innerHTML = '<div class="vip-empty">Log in with your FFGC Private ID to view the VIP directory.<br><button type="button" data-v5-route="profile">OPEN MEMBER PROFILE</button></div>';
      if ($("vipDirectoryCount")) $("vipDirectoryCount").textContent = "MEMBER ACCESS REQUIRED";
      return;
    }
    grid.innerHTML = '<div class="vip-empty">Loading VIP members…</div>';
    try {
      const response = await fetch("/api/vip/lounge", {credentials:"same-origin",cache:"no-store"});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "VIP Lounge could not be loaded");
      vipProfilesCache = Array.isArray(data.profiles) ? data.profiles : [];
      renderVipHeadlines(data.headlines || []);
      renderVipDirectory();
    } catch (error) {
      grid.innerHTML = '<div class="vip-empty">' + escapeHTML(error.message || "VIP Lounge is temporarily unavailable.") + '</div>';
    }
  }

  function installStyles() {
    if ($("royale6DynamicStyles")) return;

    const style = document.createElement("style");
    style.id = "royale6DynamicStyles";

    style.textContent = `
      body.v5-body {
        background: #060917 !important;
        color: #fdfbf6;
      }

      .v5-shell {
        display: grid;
        grid-template-columns: 250px minmax(0, 1fr);
        min-height: 100vh;
      }

      .v5-sidebar {
        background:
          linear-gradient(180deg, #141c39, #080d1d) !important;
        border-right: 1px solid #b29c6955;
        padding: 28px 16px;
        position: sticky;
        top: 0;
        height: 100vh;
        overflow-y: auto;
        z-index: 50;
      }

      .v5-brand {
        font-size: 24px;
        font-weight: 950;
        color: white;
        padding: 12px 8px;
      }

      .v5-brand span {
        color: #78f7e9;
      }

      .v5-brand small {
        display: block;
        margin-top: 8px;
        font-size: 10px;
        color: #d0c19e;
        letter-spacing: 2px;
      }

      .v5-side-label {
        font-size: 10px;
        letter-spacing: 2px;
        color: #d0c19e;
        margin: 30px 8px 14px;
      }

      .v5-side-nav {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .v5-nav-btn {
        display: flex;
        align-items: center;
        gap: 15px;
        width: 100%;
        padding: 16px;
        background: transparent;
        color: #e1d6bd;
        border: 1px solid transparent;
        border-radius: 14px;
        text-align: left;
        cursor: pointer;
        transition: .25s;
      }

      .v5-nav-btn span {
        font-size: 22px;
        width: 28px;
        text-align: center;
      }

      .v5-nav-btn b {
        font-size: 14px;
      }

      .v5-nav-btn:hover {
        background: #26355b;
        color: white;
        transform: translateX(4px);
      }

      .v5-nav-btn.active {
        background: linear-gradient(110deg, #cfad5d, #293b70);
        color: white;
        border-color: #efd59a;
        box-shadow: 0 8px 30px #d5b26044;
      }

      .v5-work {
        min-width: 0;
        padding: 0 32px 80px;
      }

      .v5-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        min-height: 85px;
        border-bottom: 1px solid #ffffff19;
        margin-bottom: 25px;
      }

      .v5-top small {
        display: block;
        color: #83f5e7;
        font-size: 10px;
        letter-spacing: 2px;
      }

      .v5-top strong {
        display: block;
        margin-top: 7px;
        font-size: 25px;
      }

      .v5-live {
        padding: 11px 15px;
        background: #10382e;
        color: #8bffcf;
        border: 1px solid #397d67;
        border-radius: 30px;
        font-size: 11px;
        font-weight: 800;
      }

      .v5-live i {
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-right: 6px;
        border-radius: 50%;
        background: #5effb2;
        box-shadow: 0 0 14px #5effb2;
        animation: royalePulse 1.5s infinite;
      }

      .v5-area {
        min-width: 0;
      }

      .v5-hero {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 430px;
        padding: 45px;
        overflow: hidden;
        border-radius: 30px;
        border: 1px solid #d9c086;
        background:
          radial-gradient(circle at 80% 40%, #8855d999, transparent 43%),
          linear-gradient(120deg, #1d2850, #11162d 70%, #271a43);
        box-shadow: 0 20px 70px #0008;
      }

      .v5-hero::before {
        content: "";
        position: absolute;
        width: 360px;
        height: 360px;
        right: -90px;
        top: 25px;
        border: 2px dashed #f5e6c366;
        border-radius: 50%;
        animation: royaleRotate 30s linear infinite;
      }

      .v5-hero-text {
        position: relative;
        z-index: 2;
        max-width: 650px;
      }

      .v5-kicker {
        display: inline-block;
        padding: 10px 14px;
        background: #ad945944;
        border: 1px solid #dfc89377;
        border-radius: 30px;
        color: #a4fff0;
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 1px;
      }

      .v5-hero h1 {
        margin: 25px 0;
        font-size: clamp(45px, 6vw, 95px);
        line-height: 1.03;
        font-weight: 950;
        letter-spacing: -3px;
        color: white;
      }

      .v5-hero h1 em {
        font-style: normal;
        background: linear-gradient(90deg, #7cfff0, #bda5ff);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }

      .v5-hero p {
        color: #e2d9c3;
        font-size: 14px;
        letter-spacing: 1px;
      }

      .v5-hero-actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 30px;
      }

      .v5-hero-actions button {
        padding: 15px 20px;
        border-radius: 12px;
        border: 1px solid #7ef6e9;
        background: linear-gradient(90deg, #70f6e9, #f1dcaa);
        color: #10152d;
        font-weight: 900;
        cursor: pointer;
      }

      .v5-hero-actions button + button {
        background: #ffffff12;
        color: white;
        border-color: #ffffff55;
      }

      .v5-crest {
        position: relative;
        z-index: 1;
        width: 240px;
        height: 240px;
        flex-shrink: 0;
        border: 2px solid #f1d18d;
        border-radius: 50%;
        display: grid;
        place-items: center;
        box-shadow:
          0 0 70px #f0ce8d44,
          inset 0 0 50px #b69aff44;
        animation: royaleFloat 6s ease-in-out infinite;
      }

      .v5-crest-inner {
        width: 80%;
        height: 80%;
        border: 1px solid #e4c88b;
        border-radius: 50%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        color: #ffe0a4;
        font-size: 28px;
        text-align: center;
      }

      .v5-crest-inner strong {
        font-size: 35px;
        line-height: 1;
        margin: 8px 0;
      }

      .v5-crest-inner small {
        font-size: 8px;
        letter-spacing: 1px;
      }

      .v5-player {
        display: flex;
        align-items: center;
        gap: 20px;
        flex-wrap: wrap;
        padding: 24px;
        margin: 25px 0;
        background: linear-gradient(110deg, #302652, #182944);
        border: 1px solid #e5ca8c;
        border-radius: 22px;
      }

      .v5-player[hidden] {
        display: none !important;
      }

      .v5-avatar {
        width: 65px;
        height: 65px;
        display: grid;
        place-items: center;
        background: #7658c8;
        border: 3px solid #f4d28e;
        border-radius: 50%;
        font-size: 28px;
        font-weight: 900;
      }

      .v5-player-info {
        flex: 1;
        min-width: 150px;
      }

      .v5-player-info small,
      .v5-player-stat small {
        display: block;
        color: #90f7e9;
        font-size: 10px;
        letter-spacing: 1px;
      }

      .v5-player-info h2 {
        margin: 7px 0;
        font-size: 26px;
      }

      .v5-player-info span {
        font-size: 11px;
        color: #d1c6ac;
      }

      .v5-player-stat strong {
        display: block;
        font-size: 25px;
        margin-top: 5px;
        color: #ffdc99;
      }

      .v5-player button,
      .v5-login-note button {
        padding: 13px 17px;
        border-radius: 10px;
        border: none;
        background: #83f6e9;
        color: #10192c;
        font-weight: 900;
        cursor: pointer;
      }

      .v5-login-note {
        display: flex;
        align-items: center;
        gap: 20px;
        margin: 25px 0;
        padding: 24px;
        background: #17243f;
        border: 1px solid #927f54;
        border-radius: 20px;
      }

      .v5-login-note[hidden] {
        display: none !important;
      }

      .v5-login-note > span {
        font-size: 35px;
        color: #8ff8ed;
      }

      .v5-login-note > div {
        flex: 1;
      }

      .v5-login-note b {
        font-size: 14px;
      }

      .v5-login-note p {
        color: #d2c7ac;
        font-size: 12px;
      }

      .v5-feature-heading {
        margin: 40px 0 25px;
      }

      .v5-feature-heading small {
        color: #8cf7e9;
        letter-spacing: 2px;
        font-size: 10px;
      }

      .v5-feature-heading h2 {
        font-size: clamp(25px, 4vw, 42px);
        font-weight: 950;
        margin-top: 10px;
      }

      .v5-quick {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 18px;
      }

      .v5-tile {
        min-height: 170px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: space-between;
        padding: 23px;
        border: 1px solid #a29168;
        border-radius: 20px;
        background:
          radial-gradient(circle at 100% 0%, #7c61bf55, transparent 55%),
          linear-gradient(135deg, #223254, #111b32);
        color: white;
        text-align: left;
        cursor: pointer;
        transition: .3s;
      }

      .v5-tile:hover {
        transform: translateY(-6px);
        border-color: #b59bff;
        box-shadow: 0 15px 40px #0008;
      }

      .v5-tile span {
        font-size: 37px;
        color: #8af7eb;
      }

      .v5-tile strong {
        font-size: 21px;
      }

      .v5-tile small {
        color: #d1b9ff;
      }

      .v5-endcard {
        display: flex;
        align-items: center;
        gap: 20px;
        margin-top: 35px;
        padding: 28px;
        border: 1px solid #a68c5f;
        border-radius: 20px;
        background: linear-gradient(110deg, #393046, #18233c);
      }

      .v5-endcard > span {
        font-size: 45px;
        color: #f6d48f;
      }

      .v5-endcard strong {
        display: block;
        font-size: 22px;
        color: #ffe0a2;
      }

      .v5-endcard small {
        color: #c1b6cd;
      }

      .v5-page-heading {
        padding: 35px;
        margin-bottom: 25px;
        background: radial-gradient(ellipse at 85% 0%, #b18a3622, transparent 42%), linear-gradient(135deg, #211a10, #100d09 68%, #090806) !important;
        border: 1px solid #a3926a;
        border-radius: 25px;
      }

      .v5-page-heading[hidden],
      .v5-home[hidden] {
        display: none !important;
      }

      .v5-page-heading small {
        color: #e7ca86 !important;
        letter-spacing: 2px;
      }

      .v5-page-heading h1 {
        font-size: clamp(32px, 5vw, 60px);
        margin: 15px 0;
        font-weight: 950;
      }

      .v5-page-heading p {
        color: #d2c6ab;
      }

      .v5-route-hidden {
        display: none !important;
      }

      .v5-original-hero {
        display: none !important;
      }

      .v5-auction-stage {
        position: relative;
        overflow: hidden;
        padding: 35px;
        min-height: 300px;
        margin: 20px 0;
        border-radius: 25px;
        border: 1px solid #e5bd7e;
        background:
          radial-gradient(circle at 80% 50%, #b78b5888, transparent 45%),
          linear-gradient(120deg, #392e42, #181c32);
        box-shadow: 0 15px 50px #0007;
      }

      .v5-auction-eyebrow {
        font-size: 11px;
        color: #ffdb9d;
        letter-spacing: 2px;
      }

      .v5-auction-stage h2 {
        position: relative;
        z-index: 2;
        font-size: clamp(38px, 5vw, 70px);
        line-height: 1.1;
        margin: 25px 0;
        font-weight: 950;
        color: white;
      }

      .v5-auction-stage h2 em {
        font-style: normal;
        color: #f5d18c;
      }

      .v5-auction-stage p {
        position: relative;
        z-index: 2;
        color: #dfd2bd;
        max-width: 500px;
      }

      .v5-auction-emblem {
        position: absolute;
        right: 10%;
        top: 10%;
        font-size: 190px;
        color: #f5d28b77;
        text-shadow: 0 0 50px #ffd996;
        animation: royaleFloat 6s infinite;
      }

      .v5-auction-grid .auctionCard {
        border: 1px solid #b59162 !important;
        border-radius: 22px !important;
        background: linear-gradient(
          140deg, #332a41, #161f34
        ) !important;
      }

      .v5-auction-wallet {
        border: 1px solid #b8996e !important;
        border-radius: 15px !important;
        background: #2c293d !important;
      }

      .v5-welcome {
        position: fixed;
        inset: 0;
        z-index: 999999;
        display: grid;
        place-items: center;
        padding: 20px;
        background:
          radial-gradient(circle at 50% 35%, #47316e, #060918 75%);
        animation: royaleAppear .5s ease both;
      }

      .v5-welcome-box {
        width: min(100%, 550px);
        padding: 45px 25px;
        text-align: center;
        border: 1px solid #e8c587;
        border-radius: 28px;
        background:
          linear-gradient(145deg, #28234c, #10172d);
        box-shadow:
          0 0 100px #7455cf77,
          0 0 35px #e5bc7c33;
      }

      .v5-star {
        font-size: 70px;
        color: #ffe0a0;
        animation: royaleFloat 4s infinite;
      }

      .v5-welcome-box small {
        display: block;
        margin: 15px 0;
        color: #8df8eb;
        letter-spacing: 2px;
      }

      .v5-welcome-box h2 {
        color: white;
        font-size: clamp(37px, 8vw, 65px);
        line-height: 1.05;
        margin: 20px 0;
      }

      .v5-welcome-box h2 em {
        font-style: normal;
        color: #f5d08b;
      }

      .v5-welcome-box h3 {
        color: #91fff0;
        font-size: 30px;
        margin: 15px 0;
        overflow-wrap: anywhere;
      }

      .v5-welcome-box p {
        color: #d5cab0;
        font-size: 12px;
        letter-spacing: 1px;
      }

      .v5-welcome-box button {
        margin-top: 25px;
        padding: 16px 28px;
        border: 0;
        border-radius: 12px;
        background: linear-gradient(90deg, #f4d28f, #8cf8e9);
        color: #101729;
        font-weight: 950;
        cursor: pointer;
      }

      .v5-exit {
        animation: royaleDisappear .45s ease forwards;
      }

      .v5-bottom {
        display: none;
      }

      @keyframes royalePulse {
        50% { opacity: .35; transform: scale(.8); }
      }

      @keyframes royaleRotate {
        to { transform: rotate(360deg); }
      }

      @keyframes royaleFloat {
        50% { transform: translateY(-13px); }
      }

      @keyframes royaleAppear {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @keyframes royaleDisappear {
        to { opacity: 0; }
      }

      @media (max-width: 900px) {
        .v5-shell {
          grid-template-columns: 75px minmax(0, 1fr);
        }

        .v5-sidebar {
          padding: 18px 7px;
        }

        .v5-brand {
          font-size: 13px;
          padding: 8px 0;
        }

        .v5-brand small,
        .v5-side-label,
        .v5-nav-btn b {
          display: none;
        }

        .v5-nav-btn {
          justify-content: center;
          padding: 14px 5px;
        }

        .v5-work {
          padding: 0 18px 70px;
        }

        .v5-crest {
          opacity: .4;
          position: absolute;
          right: 15px;
        }
      }

      @media (max-width: 700px) {
        .v5-shell {
          display: block;
        }

        .v5-sidebar {
          display: none;
        }

        .v5-work {
          padding: 0 13px 100px;
        }

        .v5-top {
          min-height: 70px;
        }

        .v5-hero {
          min-height: 390px;
          padding: 25px;
        }

        .v5-hero h1 {
          font-size: clamp(42px, 11vw, 65px);
        }

        .v5-crest {
          width: 170px;
          height: 170px;
          right: -45px;
          top: 45px;
          opacity: .23;
        }

        .v5-quick {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .v5-tile {
          min-height: 145px;
          padding: 17px;
        }

        .v5-tile strong {
          font-size: 17px;
        }

        .v5-player {
          gap: 13px;
        }

        .v5-bottom {
          display: flex;
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          z-index: 500;
          justify-content: space-around;
          padding: 9px 5px max(9px, env(safe-area-inset-bottom));
          background: #0d1429f5;
          border-top: 1px solid #bda77566;
          backdrop-filter: blur(18px);
        }

        .v5-bottom-btn {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          padding: 7px 12px;
          border: 0;
          background: transparent;
          color: #ddd3bc;
          font-size: 11px;
          cursor: pointer;
        }

        .v5-bottom-btn span {
          font-size: 23px;
        }

        .v5-bottom-btn.active {
          color: #85f9ed;
        }

        .v5-auction-emblem {
          font-size: 120px;
          opacity: .35;
        }

        .v5-auction-stage {
          padding: 24px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .v5-body *,
        .v5-body *::before,
        .v5-body *::after {
          animation-duration: .01ms !important;
          transition-duration: .01ms !important;
        }
      }
    `;

    style.textContent += `
      .home6-welcome{display:flex;align-items:center;gap:9px;margin:12px 0 18px;padding:0 2px}
      .home6-welcome>span{color:#d6b46a;font-size:15px;line-height:1}
      .home6-welcome h1{margin:0;color:#f7f4ec;font-size:clamp(17px,3.8vw,21px);font-weight:800;letter-spacing:-.35px;line-height:1.3}
    `;
    document.head.appendChild(style);
  }

  function showWelcome(name) {
    document.querySelector(".v5-welcome")?.remove();
    document.querySelector("#arenaWelcomeV2Style")?.remove();
    const style=document.createElement("style");
    style.id="arenaWelcomeV2Style";
    style.textContent=`
      .v5-welcome{position:fixed!important;inset:0!important;z-index:2147483000!important;display:grid!important;place-items:center!important;padding:18px!important;overflow:hidden!important;background:radial-gradient(ellipse at 50% 0%,#263c67 0%,#0b1020 42%,#050711 100%)!important;backdrop-filter:blur(12px)!important}
      .v5-welcome:before{content:"";position:absolute;width:min(90vw,620px);aspect-ratio:1;border:1px solid #c7a86b44;border-radius:50%;box-shadow:0 0 0 34px #c7a86b0a,0 0 0 88px #c7a86b08,0 0 90px #dfc27f22;animation:arenaWelcomeOrbit 18s linear infinite}
      .v5-welcome:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,#f5e6c30c 50%,transparent 65%);transform:translateX(-100%);animation:arenaWelcomeSweep 3.8s ease-in-out infinite}
      .v5-welcome-box{position:relative;z-index:1;width:min(100%,560px)!important;padding:clamp(26px,6vw,54px)!important;text-align:left!important;border:1px solid #d4b97988!important;border-radius:26px!important;background:linear-gradient(145deg,#151f35f5,#0a1020f5)!important;box-shadow:0 30px 100px #000b,0 0 55px #b0985f33!important;overflow:hidden!important;animation:arenaWelcomeIn .85s cubic-bezier(.16,.8,.2,1) both}
      .v5-welcome-box:before{content:"FFGC / MEMBER ACCESS";display:block;color:#e2d7bc;font-size:9px;letter-spacing:3px;margin-bottom:25px}
      .v5-welcome-box .v5-star{width:64px;height:64px;display:grid;place-items:center;border:1px solid #d7bb7a88;border-radius:18px;background:linear-gradient(145deg,#d4b36b22,#ead19511);font-size:32px;color:#f4d99d;animation:arenaWelcomePulse 3s ease-in-out infinite}
      .v5-welcome-box>small{display:block;color:#ddc896!important;font-size:9px!important;letter-spacing:2px!important;margin:20px 0 10px!important}
      .v5-welcome-box h2{font-size:clamp(34px,8vw,58px)!important;line-height:.98!important;letter-spacing:-1.8px!important;margin:8px 0 18px!important;color:#fdfbf6!important}
      .v5-welcome-box h2 em{display:inline-block;margin-top:7px;color:#e5c783!important;font-style:normal!important}
      .v5-welcome-box h3{font-size:clamp(23px,5vw,32px)!important;line-height:1.1!important;color:#fff!important;margin:18px 0 8px!important;overflow-wrap:anywhere}
      .v5-welcome-box p{font-size:10px!important;line-height:1.7!important;color:#cec4ac!important;letter-spacing:1.2px!important}
      .v5-welcome-box .v5-profile20-tag{display:block;padding:11px 13px;border:1px solid #b4a58144;border-radius:10px;background:#ffffff08;color:#e6ddc7!important;letter-spacing:1.4px!important}
      .v5-welcome-actions{display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important;margin-top:23px!important}
      .v5-welcome-box button{margin:0!important;min-height:48px;padding:13px 12px!important;border-radius:12px!important;font-size:10px!important;letter-spacing:.8px!important;font-weight:900!important}
      .v5-welcome-box #v5Enter{background:linear-gradient(110deg,#d8bb7c,#f0dba8)!important;color:#111827!important}
      .v5-welcome-box #v5OpenProfile{border:1px solid #c4b082!important;background:#172b43!important;color:#faf1dd!important}
      @keyframes arenaWelcomeIn{from{opacity:0;transform:translateY(26px) scale(.96);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}
      @keyframes arenaWelcomeOrbit{to{transform:rotate(360deg)}}
      @keyframes arenaWelcomeSweep{0%,35%{transform:translateX(-100%)}75%,100%{transform:translateX(100%)}}
      @keyframes arenaWelcomePulse{50%{box-shadow:0 0 28px #d4b36b44;transform:translateY(-3px)}}
      @media(max-width:440px){.v5-welcome-actions{grid-template-columns:1fr!important}.v5-welcome-box{padding:25px 20px!important}.v5-welcome-box h2{font-size:37px!important}}
      @media(prefers-reduced-motion:reduce){.v5-welcome:before,.v5-welcome:after,.v5-welcome-box,.v5-star{animation:none!important}}
    `;
    document.head.appendChild(style);
    const overlay=create("div","v5-welcome",`
      <div class="v5-welcome-box">
        <div class="v5-star">✦</div>
        <small>ACCESS GRANTED · MEMBER VERIFIED</small>
        <h2>YOUR LEGACY<br><em>STARTS HERE.</em></h2>
        <h3 id="v5WelcomeName"></h3>
        <p>THE ARENA REMEMBERS EVERY TASK, EVERY VICTORY AND EVERY MILESTONE.</p>
        <small class="v5-profile20-tag">FFGC ARENA · YOUR IDENTITY · YOUR JOURNEY</small>
        <div class="v5-welcome-actions">
          <button id="v5Enter" type="button">ENTER ARENA ↗</button>
          <button id="v5OpenProfile" type="button">OPEN MY PROFILE</button>
        </div>
      </div>`);
    document.body.appendChild(overlay);
    $("v5WelcomeName").textContent=name;
    function close(){if(!overlay.isConnected)return;overlay.classList.add("v5-exit");setTimeout(()=>{overlay.remove();style.remove()},450);}
    $("v5Enter").addEventListener("click",close);
    $("v5OpenProfile")?.addEventListener("click",()=>{close();openRoute("profile")});
    setTimeout(close,16000);
  }

  async function syncMember(welcome = false) {
    if (syncing) return;
    syncing = true;

    try {
      const response = await fetch("/api/member/me", {
        credentials: "same-origin",
        cache: "no-store"
      });

      if (!response.ok) return;

      const data = await response.json();

      const profile =
        data.profile ||
        data.member ||
        data.data?.profile ||
           data.data?.member;

      if (!profile?.name) return;

      const previousName = member?.name;
      member = profile;

      const playerName = $("v5PlayerName");
      const playerAvatar = $("v5PlayerAvatar");
      const playerPoints = $("v5PlayerPoints");
      const playerRank = $("v5PlayerRank");
      if (playerName) {
        playerName.textContent = profile.name;
      }

      if (playerAvatar) {
        playerAvatar.textContent =
          profile.name.trim().charAt(0).toUpperCase();
      }

      if (playerPoints) {
        playerPoints.textContent =
          Number(profile.points || 0).toLocaleString("en-IN");
      }

      if (playerRank) {
        playerRank.textContent =
          profile.rank ? "#" + profile.rank : "PLAYER";
      }

      if ($("home6Greeting")) {
        $("home6Greeting").textContent = "Welcome back, " + profile.name.trim() + ".";
      }

      if ($("v5Player")) {
        $("v5Player").hidden = false;
      }

      if ($("v5LoginNotice")) {
        $("v5LoginNotice").hidden = true;
      }

      loadEveryoneHeadlines();

      if (welcome && (!previousName || previousName !== profile.name)) {
        showWelcome(profile.name);
        openRoute("home");
      }
      if (currentRoute === "vip") loadVipLounge();

    } catch (error) {
      console.warn("Member profile sync unavailable:", error);
    } finally {
      syncing = false;
    }
  }

  function openRoute(key) {
    if (key === "empire") {
      $("openEventverse")?.click();
      return;
    }

    if (!routes.some(route => route[0] === key)) {
      key = "home";
    }

    const scrollToHall = key === "spotlight";
    if (scrollToHall) key = "home";
    currentRoute = key;

    for (const [routeKey, , , ids] of routes) {
      for (const id of ids) {
        const section = $(id);

        // Hall of Spotlight belongs to the homepage, always visible there.
        if (id === "spotlightSection") continue;

        if (section) {
          section.classList.toggle(
            "v5-route-hidden",
            routeKey !== key
          );
        }
      }
    }

    const home = $("v5Home");
    const heading = $("v5PageHeading");

    if (home) home.hidden = key !== "home";
    if (heading) heading.hidden = key === "home";
    if (key === "vip") loadVipLounge();
    if (key === "home") loadEveryoneHeadlines();

    const route = routes.find(item => item[0] === key);
    const label = route?.[2] || "Home";

    if ($("v5Current")) {
      $("v5Current").textContent = label;
    }

    const titles = {
      ranks: "THE LEADERBOARD",
      events: "THE COMPETITION",
      arcade: "FFGC ARCADE",
      spotlight: "HALL OF LEGENDS",
      news: "OFFICIAL BULLETIN",
      profile: "PLAYER IDENTITY",
      vip: "THE FFGC VIP CIRCLE"
    };

    const title = heading?.querySelector("h1");

    if (title) {
      title.textContent =
        titles[key] || label.toUpperCase();
    }

    document.querySelectorAll("[data-v5-route]").forEach(button => {
      const active = button.dataset.v5Route === key;

      button.classList.toggle("active", active);
      button.setAttribute(
        "aria-current",
        active ? "page" : "false"
      );
    });

    try {
      history.replaceState(
        null,
        "",
        key === "home" ? location.pathname : "#" + key
      );
    } catch {}

    if (scrollToHall) {
      $("spotlightSection")?.scrollIntoView({behavior:"smooth",block:"start"});
    } else {
      window.scrollTo({top:0,behavior:"smooth"});
    }
  }

  function buildLayout() {
    const main = document.querySelector("main");

    if (!main || $("v5Shell")) return;

    document.body.classList.add("v5-body");

    installStyles();
    installVipLoungeStyles();

    const shell = create("div", "v5-shell");
    shell.id = "v5Shell";

    const sidebar = create(
      "aside",
      "v5-sidebar",
      `
      <div class="v5-brand">
        ✦ FFGC<span>2K26</span>
        <small>ROYALE ARENA / SEASON 2026</small>
      </div>

      <p class="v5-side-label">NAVIGATION</p>
      `
    );

    const sideNav = create("nav", "v5-side-nav");

    const work = create("div", "v5-work");

    const top = create(
      "div",
      "v5-top",
      `
      <div>
        <small>✦ THE OFFICIAL ARENA</small>
        <strong id="v5Current">Home</strong>
      </div>

      <div class="v5-live">
        <i></i> ARENA ONLINE
      </div>
      `
    );

    const area = create("div", "v5-area");

    const bottom = create("nav", "v5-bottom");
    bottom.setAttribute("aria-label", "Mobile navigation");

    const home = create("div", "v5-home home4-home");
    home.id = "v5Home";

    home.innerHTML = `
      <div class="home4-identity">
        <div class="home4-identity-kicker"><i></i> FFGC MEMBER IDENTITY <span>SEASON 2026</span></div>
      </div>
      <div id="v5Player" class="v5-player home4-player" hidden>
        <div class="v5-avatar home4-avatar" id="v5PlayerAvatar">✦</div>
        <div class="v5-player-info home4-player-info">
          <small>VERIFIED ARENA MEMBER</small>
          <h2 id="v5PlayerName"></h2>
          <span>OFFICIAL PLAYER CARD</span>
        </div>
        <div class="v5-player-stat home4-stat"><small>POINTS</small><strong id="v5PlayerPoints">0</strong></div>
        <div class="v5-player-stat home4-stat"><small>RANK</small><strong id="v5PlayerRank">PLAYER</strong></div>
        <button type="button" data-v5-route="profile">VIEW PROFILE ↗</button>
      </div>
      <div id="v5LoginNotice" class="v5-login-note home4-login">
        <span>◉</span><div><b>UNLOCK YOUR ARENA IDENTITY</b><p>Log in using your private member ID to activate your personalized dashboard.</p></div>
        <button type="button" data-v5-route="profile">LOGIN →</button>
      </div>
      <div class="home6-welcome" aria-label="Member welcome">
        <span aria-hidden="true">✦</span>
        <h1 id="home6Greeting">Welcome back.</h1>
      </div>
      <div id="homeHeadlineTicker" class="vip-headline-ticker home-headline-ticker" aria-label="FFGC live headlines for everyone" hidden><span class="vip-headline-live"><i></i> LIVE</span><div class="vip-headline-window"><div id="homeHeadlineTrack" class="vip-headline-track"></div></div></div>
      <div class="v5-feature-heading home5-feature-heading">
        <small>✦ QUICK ACCESS / MEMBER DESTINATIONS</small>
        <h2>ENTER THE ARENA</h2>
      </div>
      <div id="v5Quick" class="v5-quick home4-quick"></div>
    `;

    const heading = create(
      "div",
      "v5-page-heading",
      `
      <small>✦ FFGC2K26 / MEMBER EXPERIENCE</small>
      <h1></h1>
      <p>YOUR ARENA · YOUR IDENTITY · YOUR LEGACY</p>
      `
    );

    heading.id = "v5PageHeading";
    heading.hidden = true;

    for (const [key, icon, label] of routes) {
      const button = create(
        "button",
        "v5-nav-btn",
        `<span>${icon}</span><b>${label}</b>`
      );

      button.type = "button";
      button.dataset.v5Route = key;
      sideNav.appendChild(button);

      if (key !== "home") {
        const tile = create(
          "button",
          "v5-tile home4-tile home4-tile-" + key,
          `
          <span>${icon}</span>
          <strong>${label}</strong>
          <small>EXPLORE ↗</small>
          `
        );

        tile.type = "button";
        tile.dataset.v5Route = key;

        home.querySelector("#v5Quick").appendChild(tile);
      }

      if (["home", "ranks", "events", "auction", "profile", "vip"].includes(key)) {
        const mobileButton = create(
          "button",
          "v5-bottom-btn",
          `<span>${icon}</span><small>${label}</small>`
        );

        mobileButton.type = "button";
        mobileButton.dataset.v5Route = key;
        bottom.appendChild(mobileButton);
      }
    }

    const voiceButton = create("button", "v5-nav-btn", "<span>◉</span><b>Voice Center</b>");
    voiceButton.type = "button";
    voiceButton.dataset.v5Voice = "true";
    sideNav.appendChild(voiceButton);

    const voiceMobileButton = create("button", "v5-bottom-btn", "<span>◉</span><small>Voice</small>");
    voiceMobileButton.type = "button";
    voiceMobileButton.dataset.v5Voice = "true";
    bottom.appendChild(voiceMobileButton);

    const voiceTile = create("button", "v5-tile home4-tile home4-tile-voice", "<span>◉</span><strong>Voice Center</strong><small>LISTEN ↗</small>");
    voiceTile.type = "button";
    voiceTile.dataset.v5Voice = "true";
    home.querySelector("#v5Quick").appendChild(voiceTile);

    sidebar.appendChild(sideNav);

    main.parentNode.insertBefore(shell, main);

    shell.append(sidebar, work);
    work.append(top, area);
    area.append(home, heading, main);
    const vipSection = create("section", "panel v5-section vip-lounge-panel", '<div id="vipHeadlineTicker" class="vip-headline-ticker" aria-label="VIP Lounge live headlines" hidden><span class="vip-headline-live"><i></i> LIVE</span><div class="vip-headline-window"><div id="vipHeadlineTrack" class="vip-headline-track"></div></div></div><div class="vip-lounge-intro"><div><small>FFGC / EXCLUSIVE MEMBERSHIP</small><h2>VIP LOUNGE</h2><p>The prestige circle of FFGC.</p></div><strong id="vipDirectoryCount" class="vip-lounge-kicker">MEMBER DIRECTORY</strong></div><label class="vip-lounge-search"><input id="vipDirectorySearch" type="search" placeholder="Search VIP members..." aria-label="Search VIP members"></label><div id="vipFeatured"></div><div id="vipDirectoryGrid" class="vip-directory-grid"><div class="vip-empty">Open the VIP Lounge to load members.</div></div>');
    vipSection.id = "vipLounge";
    area.appendChild(vipSection);
    vipSection.querySelector("#vipDirectorySearch")?.addEventListener("input", renderVipDirectory);

    document.body.appendChild(bottom);

    // Preserve existing functional DOM and handlers.
    const originalHero = main.querySelector(":scope > .hero");

    if (originalHero) {
      const stats = $("stats");

      if (stats) {
        const homeHero = home.querySelector(".home4-hero");
        if (homeHero) homeHero.after(stats);
      }

      originalHero.classList.add("v5-original-hero");
    }

    // Show published Spotlight achievements immediately on website load.
    // Move the existing element (do not clone it) so app.js keeps its data and handlers.
    const spotlightHome = $("spotlightSection");
    if (spotlightHome) {
      spotlightHome.classList.remove("v5-route-hidden");
      spotlightHome.classList.add("ffgc-home-spotlight");
      home.insertBefore(spotlightHome, home.firstChild);
      // Keep the Everyone headline ticker directly above Hall of Spotlight.
      const homeTicker = $("homeHeadlineTicker");
      if (homeTicker) home.insertBefore(homeTicker, spotlightHome);
    }

    const sections = [
      "leaderboard",
      "teams",
      "tasks",
      "polls",
      "announcements",
      "decisionChamber",
      "auctionHouse",
      "eliminationArena",
      "myProfile",
      "supportMember",
      "spotlightSection"
    ];

    for (const id of sections) {
      $(id)?.classList.add("v5-section");
    }

    // Auction House visual stage.
    const auction = $("auctionHouse");

    if (auction) {
      const auctionHeading = auction.querySelector(".sectionHeading");

      const stage = create(
        "div",
        "v5-auction-stage",
        `
        <div class="v5-auction-eyebrow">
          ◆ THE ROYAL AUCTION / LIVE BIDDING
        </div>

        <h2>
          RARE REWARDS.<br>
          <em>LEGENDARY WINS.</em>
        </h2>

        <p>
          Exclusive lots. Real competition.
          One winning bid. The stage is yours.
        </p>

        <div class="v5-auction-emblem">◆</div>
        `
      );

      auctionHeading?.after(stage);

      $("auctionCards")?.classList.add("v5-auction-grid");
      $("auctionWallet")?.classList.add("v5-auction-wallet");
      $("auctionMyRewards")?.classList.add("v5-rewards");
    }

    // Profile-only management shortcuts; keep the mobile nav unchanged.
    const profileSection = $("myProfile");
    const adminSection = $("admin");
    if (profileSection) {
      if (!$('ffgcProfileActions')) {
        const actions = create('div', 'ffgc-profile-actions', `
          <div class="ffgc-profile-actions-heading">✦ PRIVATE ACCESS PORTAL</div>
          <button type="button" id="ffgcProfileEventverse" class="ffgc-obsidian-btn">
            <span class="ffgc-obsidian-icon">◈</span>
            <span><strong>FFGC EVENTVERSE</strong><small>Open events and challenges ↗</small></span>
          </button>
          <button type="button" id="ffgcProfileAdmin" class="ffgc-obsidian-btn">
            <span class="ffgc-obsidian-icon">♛</span>
            <span><strong>GOD ADMIN</strong><small>Authorized control center ↗</small></span>
          </button>
        `);
        actions.id = 'ffgcProfileActions';
        profileSection.appendChild(actions);
      }
      // Admin stays under Profile, not as a separate floating page.
      if (adminSection) profileSection.appendChild(adminSection);
    }

    // Member navigation.
    document.addEventListener("click", event => {
      const voiceButton = event.target.closest("[data-v5-voice]");
      if (voiceButton) { event.preventDefault(); location.href = "/voice-center.html"; return; }
      const routeButton = event.target.closest("[data-v5-route]");

      if (routeButton) {
        event.preventDefault();
        openRoute(routeButton.dataset.v5Route);
        return;
      }

      const anchor = event.target.closest('a[href^="#"]');

      if (!anchor) return;

      const id = anchor.getAttribute("href").slice(1);

      const map = {
        leaderboard: "ranks",
        teams: "ranks",
        tasks: "events",
        polls: "events",
        eliminationArena: "events",
        decisionChamber: "events",
        announcements: "news",
        myProfile: "profile",
        auctionHouse: "auction",
        spotlightSection: "spotlight"
      };

      if (!map[id]) return;

      event.preventDefault();

      openRoute(map[id]);

      $(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });

    // Existing app.js should dispatch this after successful login.
    window.addEventListener("arena:login-success", () => {
      syncMember(true);
    });

    // Additional login detection for existing member form.
    const loginForm = $("memberLoginForm");

    if (loginForm) {
      loginForm.addEventListener("submit", () => {
        // Allow existing app.js to finish authentication.
        setTimeout(() => syncMember(true), 1200);
      });
    }

    document.addEventListener("click", event => {
      if (event.target.closest("#memberLogout")) {
        member = null;

        if ($("v5Player")) {
          $("v5Player").hidden = true;
        }

        if ($("v5LoginNotice")) {
          $("v5LoginNotice").hidden = false;
        }

        if ($("v5HeroTitle")) {
          $("v5HeroTitle").innerHTML =
            "THE ARENA<br><em>IS YOURS.</em>";
        }
      }
    });

    const hash = (location.hash || "").slice(1);

    const legacy = {
      leaderboard: "ranks",
      tasks: "events",
      polls: "events",
      announcements: "news",
      myProfile: "profile",
      auctionHouse: "auction",
      spotlightSection: "spotlight"
    };

    openRoute(legacy[hash] || hash || "home");

    syncMember(false);
    loadEveryoneHeadlines();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildLayout);
  } else {
    buildLayout();
  }

})();
