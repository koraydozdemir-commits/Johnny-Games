/* Johnny Games avatars: a blocky avatar you dress up with free items and items
   bought with Johnny Bucks. Saved with the rest of your progress (and your account). */
(function () {
  'use strict';
  var doc = document, SRC = (doc.currentScript && doc.currentScript.src) || location.href;
  function L() { return window.JGL; }
  function S() { return L().state; }

  // ---------- the rig (viewBox 0 0 120 170) ----------
  var SKINS = ['#f5c542', '#ffd9b3', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e', '#a3c9f0', '#9be37a', '#ff9eb5', '#c9c9c9', '#7c5cff', '#111111', '#e01010'];
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var f = function (v) { return Math.max(0, Math.min(255, Math.round(v + amt))); };
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  // faces are drawn in near-black, so on very dark skin they switch to white to stay visible
  function dark(hex) { var n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 45; }
  function faceFor(svg, skin) { return dark(skin) ? svg.split('#1d1d1d').join('#f2f2f2') : svg; }
  // body parts, coloured by the shirt / pants / skin
  function torso(c, extra) { return '<rect x="32" y="50" width="56" height="52" rx="4" fill="' + c + '"/><rect x="32" y="50" width="56" height="8" rx="4" fill="#fff" opacity=".12"/>' + (extra || ''); }
  function arms(c) { return '<rect x="11" y="51" width="19" height="49" rx="5" fill="' + c + '"/><rect x="90" y="51" width="19" height="49" rx="5" fill="' + c + '"/>'; }
  function legs(c, extra) { return '<rect x="33" y="104" width="26" height="56" rx="4" fill="' + c + '"/><rect x="61" y="104" width="26" height="56" rx="4" fill="' + c + '"/>' + (extra || ''); }
  function sleeves(c, len) { return '<rect x="11" y="51" width="19" height="' + len + '" rx="5" fill="' + c + '"/><rect x="90" y="51" width="19" height="' + len + '" rx="5" fill="' + c + '"/>'; }
  // details only printed on the front of a shirt (the 3D back uses the same art without them)
  var BACK = false;
  function front(s, back) { return BACK ? (back || '') : s; }
  function ls(c) { return '<path d="M30 148L98 28" stroke="' + c + '" stroke-width="9" stroke-linecap="round" opacity=".35"/><path d="M30 148L98 28" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M30 148L98 28" stroke="' + c + '" stroke-width="2" stroke-linecap="round" opacity=".8"/><path d="M22 162l9-15" stroke="#9aa3ad" stroke-width="6" stroke-linecap="round"/>'; }
  var E = '<circle cx="51" cy="25" r="3.4" fill="#1d1d1d"/><circle cx="69" cy="25" r="3.4" fill="#1d1d1d"/>';

  // ---------- catalog ----------
  // [id, category, name, price (0 = free), svg(skin)]
  var ITEMS = [
    // faces
    ['f_smile', 'face', 'Smile', 0, function () { return E + '<path d="M50 34q10 8 20 0" stroke="#1d1d1d" stroke-width="3" fill="none" stroke-linecap="round"/>'; }],
    ['f_grin', 'face', 'Big Grin', 0, function () { return E + '<path d="M48 32h24q-2 10-12 10t-12-10z" fill="#1d1d1d"/><path d="M50 33h20v3H50z" fill="#fff"/>'; }],
    ['f_chill', 'face', 'Chill', 60, function () { return '<path d="M47 25h8M65 25h8" stroke="#1d1d1d" stroke-width="3" stroke-linecap="round"/><path d="M53 35q7 3 14-1" stroke="#1d1d1d" stroke-width="3" fill="none" stroke-linecap="round"/>'; }],
    ['f_wink', 'face', 'Wink', 80, function () { return '<circle cx="51" cy="25" r="3.4" fill="#1d1d1d"/><path d="M65 25q4-3 8 0" stroke="#1d1d1d" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M50 34q10 8 20 0" stroke="#1d1d1d" stroke-width="3" fill="none" stroke-linecap="round"/>'; }],
    ['f_shock', 'face', 'Shocked', 75, function () { return '<circle cx="51" cy="24" r="4.5" fill="#fff" stroke="#1d1d1d" stroke-width="2"/><circle cx="69" cy="24" r="4.5" fill="#fff" stroke="#1d1d1d" stroke-width="2"/><circle cx="51" cy="24" r="1.8" fill="#1d1d1d"/><circle cx="69" cy="24" r="1.8" fill="#1d1d1d"/><ellipse cx="60" cy="37" rx="4" ry="5" fill="#1d1d1d"/>'; }],
    ['f_heart', 'face', 'Heart Eyes', 250, function () { return '<path d="M51 29l-5-5a3 3 0 0 1 5-3 3 3 0 0 1 5 3z" fill="#ff3b6b"/><path d="M69 29l-5-5a3 3 0 0 1 5-3 3 3 0 0 1 5 3z" fill="#ff3b6b"/><path d="M50 34q10 9 20 0" stroke="#1d1d1d" stroke-width="3" fill="none" stroke-linecap="round"/>'; }],
    ['f_evil', 'face', 'Evil Grin', 300, function () { return '<path d="M46 22l9 4M74 22l-9 4" stroke="#1d1d1d" stroke-width="3" stroke-linecap="round"/><circle cx="52" cy="28" r="2.6" fill="#c00"/><circle cx="68" cy="28" r="2.6" fill="#c00"/><path d="M47 34q13 12 26 0z" fill="#1d1d1d"/><path d="M50 35l3 3 3-3 3 3 3-3 3 3 3-3 3 3" stroke="#fff" stroke-width="1.6" fill="none"/>'; }],
    ['f_johnny', 'face', 'The Johnny', 500, function () { return E + '<path d="M47 33q6-5 13 0q7-5 13 0q-6 4-13 1q-7 3-13-1z" fill="#3b2a1a"/><path d="M53 39q7 4 14 0" stroke="#1d1d1d" stroke-width="2.4" fill="none" stroke-linecap="round"/>'; }],
    // hair
    ['h_none', 'hair', 'Bald', 0, function () { return ''; }],
    ['h_short', 'hair', 'Short Brown', 0, function () { return '<path d="M37 20q0-15 23-15t23 15v-4H37z" fill="#5a3a1e"/><rect x="37" y="7" width="46" height="9" rx="5" fill="#5a3a1e"/>'; }],
    ['h_spiky', 'hair', 'Spiky Black', 0, function () { return '<path d="M36 18l4-12 6 7 5-10 5 9 5-10 5 9 5-9 4 9 6-7 4 14z" fill="#1f1f24"/>'; }],
    ['h_long', 'hair', 'Long Blonde', 75, function () { return '<path d="M35 46V16q0-12 25-12t25 12v30h-8V18H43v28z" fill="#f2d06b"/><rect x="37" y="6" width="46" height="11" rx="5" fill="#f2d06b"/>'; }],
    ['h_afro', 'hair', 'Afro', 120, function () { return '<circle cx="60" cy="12" r="24" fill="#2b1a10"/><circle cx="40" cy="20" r="12" fill="#2b1a10"/><circle cx="80" cy="20" r="12" fill="#2b1a10"/>'; }],
    ['h_pink', 'hair', 'Pink Bob', 150, function () { return '<path d="M34 34V15q0-11 26-11t26 11v19h-6V17H40v17z" fill="#ff6fb5"/><rect x="37" y="6" width="46" height="12" rx="5" fill="#ff6fb5"/>'; }],
    ['h_mohawk', 'hair', 'Green Mohawk', 200, function () { return '<path d="M54 10l2-14 4 10 3-12 3 12 4-10 2 14z" fill="#3ee06b"/><rect x="53" y="6" width="14" height="6" fill="#3ee06b"/>'; }],
    // hats
    ['t_none', 'hat', 'No Hat', 0, function () { return ''; }],
    ['t_cap', 'hat', 'Red Cap', 0, function () { return '<path d="M37 16q0-14 23-14t23 14z" fill="#e2312f"/><rect x="34" y="14" width="52" height="5" rx="2" fill="#b3201e"/><path d="M76 16h16q2 0 0 3H76z" fill="#b3201e"/>'; }],
    ['t_beanie', 'hat', 'Cozy Beanie', 60, function () { return '<path d="M36 17q0-15 24-15t24 15z" fill="#2e7dd7"/><rect x="35" y="13" width="50" height="7" rx="3" fill="#1f5fae"/><circle cx="60" cy="1" r="5" fill="#fff"/>'; }],
    ['t_cone', 'hat', 'Traffic Cone', 150, function () { return '<path d="M48 10l12-30 12 30z" fill="#ff7a1a"/><path d="M52 0h16l-2-6H54z" fill="#fff"/><rect x="42" y="8" width="36" height="5" rx="2" fill="#e86100"/>'; }],
    ['t_phones', 'hat', 'Johnny Headphones', 250, function () { return '<path d="M36 26q0-26 24-26t24 26" stroke="#222" stroke-width="5" fill="none"/><rect x="29" y="18" width="11" height="18" rx="5" fill="#7c5cff"/><rect x="80" y="18" width="11" height="18" rx="5" fill="#7c5cff"/>'; }],
    ['t_top', 'hat', 'Top Hat', 300, function () { return '<rect x="44" y="-18" width="32" height="28" rx="2" fill="#1b1b1f"/><rect x="44" y="0" width="32" height="5" fill="#b3201e"/><rect x="36" y="8" width="48" height="5" rx="2" fill="#1b1b1f"/>'; }],
    ['t_viking', 'hat', 'Viking Helmet', 400, function () { return '<path d="M36 17q0-17 24-17t24 17z" fill="#9aa3ad"/><rect x="35" y="13" width="50" height="6" rx="2" fill="#7b838c"/><path d="M36 12q-12-4-12-18q6 10 14 10zM84 12q12-4 12-18q-6 10-14 10z" fill="#f3ead2"/>'; }],
    ['t_halo', 'hat', 'Golden Halo', 800, function () { return '<ellipse cx="60" cy="-4" rx="20" ry="5" fill="none" stroke="#ffd84d" stroke-width="4"/><ellipse cx="60" cy="-4" rx="20" ry="5" fill="none" stroke="#fff6b8" stroke-width="1.2"/>'; }],
    ['t_crown', 'hat', 'Royal Crown', 1000, function () { return '<path d="M40 14l-2-20 11 10 11-14 11 14 11-10-2 20z" fill="#ffc928" stroke="#a36a00" stroke-width="1.5"/><circle cx="60" cy="4" r="3" fill="#e2312f"/><circle cx="47" cy="8" r="2.2" fill="#2e7dd7"/><circle cx="73" cy="8" r="2.2" fill="#2e7dd7"/>'; }],
    ['t_cheese', 'hat', 'Block of Cheese', 500, function () { return '<path d="M38 -10l10-9h34l-10 9z" fill="#ffe27a"/><path d="M72 -10l10-9v22l-10 9z" fill="#d99a12"/><rect x="38" y="-10" width="34" height="22" fill="#ffc62e"/><g fill="#d99a12"><circle cx="46" cy="-2" r="3.4"/><circle cx="62" cy="4" r="4.2"/><circle cx="64" cy="-5" r="2"/><circle cx="49" cy="7" r="2"/><ellipse cx="60" cy="-15" rx="4" ry="1.8"/></g>'; }],
    // shirts
    ['s_white', 'shirt', 'White Tee', 0, function () { return torso('#f2f2f2') + sleeves('#f2f2f2', 16); }],
    ['s_red', 'shirt', 'Red Tee', 0, function () { return torso('#d93b3b') + sleeves('#d93b3b', 16); }],
    ['s_blue', 'shirt', 'Blue Tee', 0, function () { return torso('#2e6fd7') + sleeves('#2e6fd7', 16); }],
    ['s_green', 'shirt', 'Green Tee', 0, function () { return torso('#2f9e4f') + sleeves('#2f9e4f', 16); }],
    ['s_jg', 'shirt', 'Johnny Games Tee', 100, function () { return torso('#1b1b2b', front('<rect x="47" y="62" width="26" height="22" rx="4" fill="#7c5cff"/><text x="60" y="78" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="12" fill="#fff">JG</text>')) + sleeves('#1b1b2b', 16); }],
    ['s_hoodie', 'shirt', 'Purple Hoodie', 150, function () { return torso('#6a3fd1', front('<path d="M45 50q15 14 30 0" fill="#5631b0"/><path d="M54 58v12M66 58v12" stroke="#ddd" stroke-width="2"/><rect x="42" y="82" width="36" height="12" rx="3" fill="#5631b0"/>', '<path d="M42 50q18 22 36 0z" fill="#5631b0"/>')) + sleeves('#6a3fd1', 49); }],
    ['s_flannel', 'shirt', 'Flannel', 200, function () { return torso('#b3261e', '<path d="M32 62h56M32 74h56M32 86h56M46 50v52M60 50v52M74 50v52" stroke="#2a1a14" stroke-width="3" opacity=".55"/>') + sleeves('#b3261e', 49); }],
    ['s_hazard', 'shirt', 'Hazard Vest', 200, function () { return torso('#ff9f1a', '<path d="M32 70h56M32 84h56" stroke="#e8e8e8" stroke-width="4"/>') + sleeves('#2b2b2b', 16); }],
    ['s_galaxy', 'shirt', 'Galaxy Shirt', 300, function () { return '<defs><radialGradient id="jgav-gal" cx=".3" cy=".3"><stop offset="0" stop-color="#ff4fd8"/><stop offset=".5" stop-color="#5b2bd6"/><stop offset="1" stop-color="#0b0630"/></radialGradient></defs>' + torso('url(#jgav-gal)', '<circle cx="45" cy="62" r="1" fill="#fff"/><circle cx="72" cy="70" r="1.2" fill="#fff"/><circle cx="58" cy="90" r="1" fill="#fff"/><circle cx="80" cy="58" r=".8" fill="#fff"/>') + sleeves('#2a1466', 16); }],
    ['s_suit', 'shirt', 'Sharp Suit', 400, function () { return torso('#22242c', front('<path d="M50 50l10 24 10-24z" fill="#fff"/><path d="M58 56h4l1 4-3 12-3-12z" fill="#c21f2b"/>')) + sleeves('#22242c', 49); }],
    // pants
    ['p_jeans', 'pants', 'Blue Jeans', 0, function () { return legs('#3a5f9e'); }],
    ['p_black', 'pants', 'Black Pants', 0, function () { return legs('#24242a'); }],
    ['p_cargo', 'pants', 'Cargo Pants', 80, function () { return legs('#6b6a45', '<rect x="35" y="124" width="10" height="12" rx="2" fill="#57562f"/><rect x="75" y="124" width="10" height="12" rx="2" fill="#57562f"/>'); }],
    ['p_camo', 'pants', 'Camo Pants', 250, function () { return legs('#5b6b3a', '<circle cx="40" cy="115" r="5" fill="#3d4a24"/><circle cx="52" cy="138" r="6" fill="#8a7d4f"/><circle cx="70" cy="120" r="6" fill="#3d4a24"/><circle cx="80" cy="146" r="5" fill="#8a7d4f"/><circle cx="44" cy="152" r="4" fill="#3d4a24"/>'); }],
    ['p_gold', 'pants', 'Gold Pants', 600, function () { return legs('#e0a915', '<path d="M38 106v52M66 106v52" stroke="#fff3b0" stroke-width="3" opacity=".7"/>'); }],
    // accessories (slot decides where they draw)
    ['a_shades', 'acc', 'Cool Shades', 100, function () { return '<rect x="43" y="20" width="15" height="9" rx="3" fill="#111"/><rect x="62" y="20" width="15" height="9" rx="3" fill="#111"/><path d="M58 23h4" stroke="#111" stroke-width="2"/><path d="M46 22h5" stroke="#fff" stroke-width="1.4" opacity=".7"/>'; }, 'face'],
    ['a_scarf', 'acc', 'Cozy Scarf', 120, function () { return '<rect x="36" y="45" width="48" height="10" rx="5" fill="#2f9e4f"/><rect x="66" y="50" width="10" height="26" rx="3" fill="#2f9e4f"/><path d="M66 70h10" stroke="#1f7a39" stroke-width="2"/>'; }, 'neck'],
    ['a_pack', 'acc', 'Backpack', 150, function () { return '<rect x="20" y="54" width="80" height="46" rx="8" fill="#e8a23a"/><rect x="24" y="80" width="14" height="16" rx="3" fill="#c98322"/><rect x="82" y="80" width="14" height="16" rx="3" fill="#c98322"/>'; }, 'back'],
    ['a_cape', 'acc', 'Hero Cape', 350, function () { return '<path d="M30 52h60l10 108H20z" fill="#c21f2b"/><path d="M30 52h60l2 10H28z" fill="#9e1822"/>'; }, 'back'],
    ['a_chain', 'acc', 'Gold Chain', 500, function () { return '<path d="M44 52q16 26 32 0" fill="none" stroke="#ffc928" stroke-width="3"/><circle cx="60" cy="72" r="6" fill="#ffc928" stroke="#a36a00" stroke-width="1.5"/><text x="60" y="75" text-anchor="middle" font-family="Arial Black,Arial" font-size="7" fill="#7a4a00">J</text>'; }, 'neck'],
    ['a_wings', 'acc', 'Angel Wings', 900, function () { return '<path d="M34 60q-30-24-32 14q8-6 14 2q-10 2-8 12q14-8 26-10z" fill="#fff" stroke="#d9e4f2" stroke-width="1.5"/><path d="M86 60q30-24 32 14q-8-6-14 2q10 2 8 12q-14-8-26-10z" fill="#fff" stroke="#d9e4f2" stroke-width="1.5"/>'; }, 'back'],
    // ---------- pop culture (inspired-by) ----------
    ['h_quiff', 'hair', 'Rockstar Quiff', 500, function () { return '<path d="M36 24V14q0-12 20-13q22-1 28 9q3 5-4 7H41v7z" fill="#121212"/><path d="M41 10q8-20 36-12q-8 2-13 9z" fill="#1c1c1c"/><path d="M48 2q10-6 22-3" stroke="#555" stroke-width="1.5" fill="none"/><rect x="37" y="16" width="4" height="17" fill="#121212"/><rect x="79" y="16" width="4" height="17" fill="#121212"/>'; }],
    ['h_kingpop', 'hair', 'King of Pop Curls', 500, function () { return '<path d="M36 22q-2-20 24-20t24 20v28q-4 5-8 1V17H44v34q-4 4-8-1z" fill="#0e0e0e"/><path d="M37 18q0-15 23-15t23 15q-11-7-23-5t-23 5z" fill="#141414"/><path d="M60 4q-2 5 0 10" stroke="#2e2e2e" stroke-width="1.2" fill="none"/><g fill="#0e0e0e"><circle cx="37" cy="50" r="3.6"/><circle cx="42" cy="53" r="3.4"/><circle cx="78" cy="53" r="3.4"/><circle cx="83" cy="50" r="3.6"/></g><path d="M38 26q3 4 0 8t0 8M82 26q-3 4 0 8t0 8M48 7q-6 3-9 9M72 7q6 3 9 9" stroke="#3a3a3a" stroke-width="1.2" fill="none"/><path d="M59 12q-5 4-2 8q3 3-1 6" stroke="#0e0e0e" stroke-width="2.4" stroke-linecap="round" fill="none"/>'; }],
    ['h_bacon', 'hair', 'Bacon Hair', 300, function () { return '<path d="M37 21V12q0-10 23-10t23 10v9l-3-4-3 5-3-6z" fill="#6b3a17"/><path d="M83 13q-10-3-22 1t-22 10q-1-4 1-7q12-9 24-9t19 5z" fill="#7a4520"/><path d="M41 6q5 3 10 0t10 0 10 0 10 1M39 12q6 3 12 0t12 0 12 0 7 0M44 19q5-4 10-3t10-3 10-1" stroke="#b8763f" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="37" y="15" width="4" height="13" fill="#6b3a17"/><rect x="79" y="15" width="4" height="13" fill="#6b3a17"/>'; }],
    ['s_bike', 'shirt', 'Blue Bike Shirt & Jacket', 250, function () { return torso('#1c1c20', front('<rect x="49" y="50" width="22" height="52" fill="#2f7fe0"/><path d="M49 50l-6 14 6 4zM71 50l6 14-6 4z" fill="#2a2a30"/><path d="M49 50v52M71 50v52" stroke="#0c0c0e" stroke-width="1.6"/><path d="M53 60h14" stroke="#5aa2ff" stroke-width="2"/><rect x="36" y="84" width="9" height="2" fill="#9aa0a8"/><rect x="75" y="84" width="9" height="2" fill="#9aa0a8"/>', '<path d="M32 62h56" stroke="#2a2a30" stroke-width="3"/>')) + sleeves('#1c1c20', 49) + '<rect x="11" y="94" width="19" height="6" fill="#2a2a30"/><rect x="90" y="94" width="19" height="6" fill="#2a2a30"/>'; }],
    ['p_greenjeans', 'pants', 'Green Jeans', 120, function () { return legs('#2e5b2b', '<path d="M46 106v52M74 106v52" stroke="#24481f" stroke-width="1.5"/><rect x="33" y="104" width="54" height="5" fill="#24481f"/>'); }],
    ['s_slasher', 'shirt', 'Camp Slasher Jacket', 450, function () { return torso('#4a4f33', front('<path d="M53 50l7 11 7-11z" fill="#2c2f1e"/><path d="M60 61v41" stroke="#2c2f1e" stroke-width="2"/><rect x="38" y="66" width="13" height="11" fill="#3e432a" stroke="#2c2f1e"/><rect x="69" y="66" width="13" height="11" fill="#3e432a" stroke="#2c2f1e"/><path d="M73 84l6 6M41 56l4 5" stroke="#2c2f1e" stroke-width="1.6"/><circle cx="47" cy="90" r="4" fill="#5c5f40" opacity=".7"/>', '<path d="M40 62l8 10M72 78l6-6" stroke="#2c2f1e" stroke-width="1.6"/>') + '<path d="M32 102v-5l4 5 4-6 5 6 4-4 5 4 5-6 4 6 5-5 4 5 5-6 4 6 3-3v3z" fill="#2c2f1e"/>') + sleeves('#4a4f33', 49) + '<path d="M11 100l3-5 3 5 3-4 4 4 3-5 3 5M90 100l3-5 3 5 3-4 4 4 3-5 3 5" fill="#2c2f1e"/>'; }],
    ['a_machete', 'acc', 'Camp Machete', 400, function () { return '<rect x="17" y="90" width="7" height="14" rx="2" fill="#3a2414"/><rect x="15" y="103" width="11" height="3" rx="1" fill="#555"/><path d="M17 106h7v38q0 9-8 12z" fill="#b8c0c8" stroke="#7d868f"/><path d="M22 108v36" stroke="#e6ebf0" stroke-width="1.2"/>'; }, 'hand'],
    ['h_moptop', 'hair', 'Mop Top', 400, function () { return '<path d="M34 30V16q0-14 26-14t26 14v14q-3-7-6-8V22H40v0q-3 1-6 8z" fill="#5e3b1c"/><path d="M38 14h44v8q-22 4-44 0z" fill="#5e3b1c"/><path d="M44 20v4M52 21v4M60 21v4M68 21v4M76 20v4" stroke="#3e2610" stroke-width="1.5"/>'; }],
    ['h_frost', 'hair', 'Bleach Spikes', 300, function () { return '<path d="M37 18l3-10 5 5 4-9 5 8 6-10 5 9 5-8 4 9 5-5 3 11z" fill="#6b4a2a"/><path d="M40 8l2-6 3 4zM49 4l2-7 3 6zM60 3l1-8 4 7zM70 4l2-7 3 7zM78 8l2-5 2 6z" fill="#f5e08a"/><rect x="37" y="12" width="46" height="6" fill="#6b4a2a"/>'; }],
    ['h_mullet', 'hair', 'Mullet Legend', 350, function () { return '<rect x="37" y="5" width="46" height="11" rx="5" fill="#8a5a2b"/><path d="M36 14h6v38l-6-4zM78 14h6v34l-6 4z" fill="#8a5a2b"/><path d="M38 50q22 6 44 0v6q-22 6-44 0z" fill="#7a4e24"/>'; }],
    ['a_chemspecs', 'acc', 'Chemistry Teacher Glasses', 150, function () { return '<rect x="43" y="20" width="15" height="9" rx="1" fill="#ffffff22" stroke="#1b1b1b" stroke-width="1.6"/><rect x="62" y="20" width="15" height="9" rx="1" fill="#ffffff22" stroke="#1b1b1b" stroke-width="1.6"/><path d="M58 23.5h4M38 22h5M77 22h5" stroke="#1b1b1b" stroke-width="1.6"/>'; }, 'face'],
    ['a_goatee', 'acc', 'Chemistry Teacher Goatee', 150, function () { return '<path d="M50 32q10-4 20 0v2q-10-3-20 0z" fill="#5a4630"/><path d="M50 33q-1 6 4 7M70 33q1 6-4 7" stroke="#5a4630" stroke-width="2.5" fill="none"/><path d="M54 39h12v6q-6 4-12 0z" fill="#5a4630"/>'; }, 'beard'],
    ['a_roundspecs', 'acc', 'Round Wizard Specs', 150, function () { return '<circle cx="51" cy="25" r="6.5" fill="#ffffff1a" stroke="#2a1a10" stroke-width="1.6"/><circle cx="69" cy="25" r="6.5" fill="#ffffff1a" stroke="#2a1a10" stroke-width="1.6"/><path d="M57.5 25q2.5-2 5 0M38 23h6.5M75.5 23h6.5" stroke="#2a1a10" stroke-width="1.6" fill="none"/>'; }, 'face'],
    ['a_wrapshades', 'acc', 'Wraparound Shades', 200, function () { return '<path d="M37 20h46v5q-3 6-13 6-6 0-10-4-4 4-10 4-10 0-13-6z" fill="#0b0b0b"/><path d="M42 22h12M66 22h12" stroke="#4fe06b" stroke-width="1" opacity=".55"/>'; }, 'face'],
    ['a_hockey', 'acc', 'Hockey Mask', 450, function () { return '<rect x="40" y="8" width="40" height="37" rx="13" fill="#efeadb" stroke="#c9c2ad"/><path d="M45 22q6-4 12 0l-2 6h-8zM63 22q6-4 12 0l-2 6h-8z" fill="#1b1b1b"/><path d="M46 13l3 4 3-4M68 13l3 4 3-4M52 34l2 3 2-3M64 34l2 3 2-3" stroke="#c21f2b" stroke-width="2" fill="none"/><g fill="#555"><circle cx="56" cy="38" r="1.1"/><circle cx="60" cy="40" r="1.1"/><circle cx="64" cy="38" r="1.1"/><circle cx="60" cy="33" r="1.1"/><circle cx="48" cy="33" r="1"/><circle cx="72" cy="33" r="1"/></g>'; }, 'face'],
    ['t_porkpie', 'hat', 'Pork Pie Hat', 250, function () { return '<ellipse cx="60" cy="9" rx="28" ry="4" fill="#111"/><rect x="44" y="-7" width="32" height="15" rx="2" fill="#161616"/><rect x="44" y="1" width="32" height="4" fill="#2c2c2c"/>'; }],
    ['t_explorer', 'hat', 'Explorer Fedora', 400, function () { return '<g transform="rotate(-5 60 6)"><ellipse cx="60" cy="10" rx="33" ry="5" fill="#5b3d22"/><path d="M41 10q0-19 19-19t19 19z" fill="#7a5532"/><path d="M53 -8q7 5 14 0" stroke="#5b3d22" stroke-width="2" fill="none"/><rect x="41" y="3" width="38" height="5" fill="#2e1d10"/></g>'; }],
    ['t_plumber', 'hat', 'Plumber Cap', 200, function () { return '<path d="M37 16q0-15 23-15t23 15z" fill="#d81e1e"/><rect x="34" y="14" width="52" height="5" rx="2" fill="#a81212"/><circle cx="60" cy="9" r="5.5" fill="#fff"/>'; }],
    ['t_wizard', 'hat', 'Wizard Hat', 450, function () { return '<path d="M40 12q6-20 14-30q6-8 16-6q-8 4-8 10l10 26z" fill="#4b23b5"/><ellipse cx="60" cy="12" rx="30" ry="5" fill="#3a1a90"/><path d="M52 -2l1.5 3 3 .4-2.2 2 .6 3-2.9-1.5-2.9 1.5.6-3-2.2-2 3-.4zM66 4l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z" fill="#ffe14d"/>'; }],
    ['t_bucket', 'hat', 'Wavy Bucket Hat', 250, function () { return '<path d="M42 13l3-16h30l3 16z" fill="#ff4fd8"/><path d="M43 4q8-4 17 0t17 0M44 -2q8-4 16 0t16 0" stroke="#3ee0ff" stroke-width="3" fill="none"/><path d="M33 12h54l-6 9H39z" fill="#ffd23a"/><path d="M36 16q6-3 12 0t12 0 12 0 12 0" stroke="#7c5cff" stroke-width="2" fill="none"/>'; }],
    ['s_thriller', 'shirt', 'Zombie Dance Jacket', 600, function () { return torso('#c8102e', '<path d="M33 58l27 13 27-13M33 70l27 13 27-13" stroke="#111" stroke-width="4" fill="none"/><path d="M60 50v52" stroke="#111" stroke-width="1.5"/><path d="M46 50l-4 12M74 50l4 12" stroke="#8a0a1e" stroke-width="3"/>') + sleeves('#c8102e', 49) + '<path d="M11 66h19M90 66h19M11 76h19M90 76h19" stroke="#111" stroke-width="3"/>'; }],
    ['s_hazmat', 'shirt', 'Hazmat Suit', 450, function () { return torso('#f0cf1c', '<path d="M60 52v50" stroke="#8a7608" stroke-width="2"/><rect x="66" y="60" width="14" height="10" fill="#e0bd10" stroke="#8a7608"/><path d="M32 52q28 10 56 0" stroke="#d1b20e" stroke-width="5" fill="none"/>') + sleeves('#f0cf1c', 49) + '<rect x="11" y="90" width="19" height="10" rx="4" fill="#2b2b2b"/><rect x="90" y="90" width="19" height="10" rx="4" fill="#2b2b2b"/>'; }],
    ['s_ghost', 'shirt', 'Ghost Hunter Jumpsuit', 500, function () { return torso('#c8b88e', '<rect x="66" y="58" width="16" height="7" fill="#fff"/><path d="M68 61.5h12" stroke="#c21f2b" stroke-width="1.4"/><rect x="38" y="58" width="12" height="12" fill="#b3a37a"/><circle cx="44" cy="76" r="5" fill="#fff" stroke="#c21f2b" stroke-width="1.5"/><path d="M60 50v40" stroke="#8a7d55" stroke-width="2"/><rect x="32" y="90" width="56" height="5" fill="#4a4030"/>') + sleeves('#c8b88e', 49) + '<rect x="11" y="92" width="19" height="8" fill="#4a4030"/><rect x="90" y="92" width="19" height="8" fill="#4a4030"/>'; }],
    ['s_dream', 'shirt', 'Striped Dream Sweater', 400, function () { var st = ''; for (var y = 56; y < 102; y += 10) st += '<rect x="32" y="' + y + '" width="56" height="5" fill="#1f6b2a"/><rect x="11" y="' + y + '" width="19" height="5" fill="#1f6b2a"/><rect x="90" y="' + y + '" width="19" height="5" fill="#1f6b2a"/>'; return torso('#a8201a') + sleeves('#a8201a', 49) + st; }],
    ['s_robe', 'shirt', 'Space Monk Robe', 450, function () { return torso('#6b4a2e', '<path d="M47 50l13 26 13-26z" fill="#e8dcc0"/><path d="M47 50l13 26M73 50L60 76" stroke="#d6c8a4" stroke-width="3"/><rect x="32" y="82" width="56" height="6" fill="#3a2614"/><rect x="57" y="81" width="6" height="8" fill="#8a8a8a"/>') + sleeves('#6b4a2e', 49) + '<rect x="9" y="86" width="23" height="14" rx="3" fill="#5a3d24"/><rect x="88" y="86" width="23" height="14" rx="3" fill="#5a3d24"/>'; }],
    ['p_flares', 'pants', 'Disco Flares', 300, function () { return legs('#f4f4f4', '<path d="M33 136l-5 24h32l-1-24zM61 136l-1 24h32l-5-24z" fill="#f4f4f4"/><path d="M46 106v54M74 106v54" stroke="#d8d8d8" stroke-width="1.5"/><rect x="33" y="104" width="54" height="5" fill="#c9a227"/>'); }],
    ['p_moonwalk', 'pants', 'Moonwalk Trousers', 300, function () { return legs('#111', '<rect x="33" y="144" width="26" height="9" fill="#fff"/><rect x="61" y="144" width="26" height="9" fill="#fff"/><rect x="31" y="153" width="29" height="7" rx="2" fill="#0b0b0b"/><rect x="60" y="153" width="29" height="7" rx="2" fill="#0b0b0b"/>'); }],
    ['a_glove', 'acc', 'Sparkle Glove', 400, function () { return '<rect x="10" y="84" width="21" height="17" rx="5" fill="#f4f4f8" stroke="#c9c9d8"/><g fill="#9fd0ff"><circle cx="15" cy="89" r="1.2"/><circle cx="22" cy="92" r="1.2"/><circle cx="27" cy="87" r="1.2"/><circle cx="18" cy="96" r="1.2"/><circle cx="26" cy="97" r="1.2"/></g>'; }, 'hand'],
    ['a_gauntlet', 'acc', 'Cosmic Gauntlet', 1200, function () { return '<rect x="89" y="80" width="21" height="21" rx="5" fill="#e0a915" stroke="#a36a00" stroke-width="1.5"/><circle cx="93" cy="86" r="2" fill="#ff3b3b"/><circle cx="98" cy="85" r="2" fill="#3b7bff"/><circle cx="103" cy="85" r="2" fill="#a24bff"/><circle cx="107" cy="87" r="2" fill="#ffe14d"/><circle cx="99" cy="93" r="2.6" fill="#3ee06b"/><circle cx="105" cy="95" r="2" fill="#ff8a1a"/>'; }, 'hand'],
    ['a_lsblue', 'acc', 'Lightsword (Blue)', 1000, function () { return ls('#3fb4ff'); }, 'back'],
    ['a_lsgreen', 'acc', 'Lightsword (Green)', 1000, function () { return ls('#4fff6b'); }, 'back'],
    ['a_lsred', 'acc', 'Lightsword (Red)', 1000, function () { return ls('#ff3b3b'); }, 'back'],
    ['a_protonpack', 'acc', 'Ghost Catcher Pack', 800, function () { return '<rect x="20" y="52" width="80" height="54" rx="5" fill="#5c6168"/><rect x="24" y="58" width="14" height="40" rx="3" fill="#3b3f45"/><rect x="82" y="58" width="14" height="40" rx="3" fill="#3b3f45"/><circle cx="31" cy="64" r="3" fill="#ff3b2f"/><path d="M96 100q10 10 4 30" stroke="#222" stroke-width="4" fill="none"/>'; }, 'back'],
    ['a_hoverboard', 'acc', 'Hoverboard', 1200, function () { return '<ellipse cx="60" cy="164" rx="44" ry="3" fill="#ff5fa8" opacity=".35"/><rect x="14" y="153" width="92" height="9" rx="4.5" fill="#ff5fa8"/><rect x="24" y="155" width="16" height="5" rx="2" fill="#ffe14d"/><rect x="80" y="155" width="16" height="5" rx="2" fill="#3ee06b"/><path d="M46 157.5h28" stroke="#fff" stroke-width="2" opacity=".7"/>'; }, 'feet'],
    // ---------- Christmas: 12 Days of Johnny rewards (price -2 = only from the advent calendar in christmas.js) ----------
    ['t_santa', 'hat', 'Santa Hat', -2, function () { return '<path d="M40 13q4-26 30-25q18 1 26 21l-7 3q-5-10-13-12q4 6 5 13z" fill="#d41f2b"/><path d="M58 -10q10-2 18 4" stroke="#ff5a63" stroke-width="2" fill="none" opacity=".7"/><rect x="34" y="10" width="52" height="10" rx="5" fill="#f6f6f6"/><circle cx="93" cy="12" r="6.5" fill="#f6f6f6"/>'; }],
    ['t_antlers', 'hat', 'Reindeer Antlers', -2, function () { return '<path d="M37 21q0-17 23-17t23 17" stroke="#3b2a1a" stroke-width="3.5" fill="none"/><g stroke="#8a5a2b" stroke-width="4" stroke-linecap="round" fill="none"><path d="M45 8L36 -16M40 -3l-9-3M38 -10l6-9"/><path d="M75 8l9-24M80 -3l9-3M82 -10l-6-9"/></g><circle cx="46" cy="9" r="3" fill="#d41f2b"/><circle cx="74" cy="9" r="3" fill="#d41f2b"/>'; }],
    ['s_jumper', 'shirt', 'Christmas Jumper', -2, function () {
      var zig = function (y) { var d = 'M32 ' + y; for (var x = 36; x <= 88; x += 4) d += 'L' + x + ' ' + (y + ((x / 4) % 2 ? -2.5 : 0)); return '<rect x="32" y="' + (y - 4) + '" width="56" height="7" fill="#c8102e"/><path d="' + d + '" stroke="#fff" stroke-width="1.2" fill="none"/>'; };
      return torso('#1f7a3a', zig(57) + zig(95) + front('<path d="M60 63l-10 13h5l-8 10h26l-8-10h5z" fill="#0f5226"/><rect x="58" y="86" width="4" height="4" fill="#6b3a1a"/><path d="M60 59.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="#ffd84d"/><circle cx="56" cy="75" r="1.6" fill="#ff3b3b"/><circle cx="64" cy="79" r="1.6" fill="#ffd84d"/><circle cx="58" cy="83" r="1.6" fill="#3fb4ff"/><circle cx="62" cy="71" r="1.4" fill="#fff"/>', '<circle cx="46" cy="72" r="2" fill="#fff"/><circle cx="74" cy="80" r="2" fill="#fff"/><circle cx="60" cy="76" r="2" fill="#fff"/>')) +
        sleeves('#1f7a3a', 49) + '<rect x="11" y="84" width="19" height="6" fill="#c8102e"/><rect x="90" y="84" width="19" height="6" fill="#c8102e"/><rect x="11" y="93" width="19" height="7" rx="3" fill="#f4f4f4"/><rect x="90" y="93" width="19" height="7" rx="3" fill="#f4f4f4"/>'; }],
    ['a_rudolph', 'acc', 'Rudolph Nose', -2, function () { return '<circle cx="60" cy="30.5" r="5" fill="#e3101e"/><circle cx="60" cy="30.5" r="7" fill="#ff2a2a" opacity=".25"/><circle cx="58.3" cy="28.8" r="1.6" fill="#fff" opacity=".85"/>'; }, 'nose'],
    ['a_candycane', 'acc', 'Candy Cane', -2, function () { return '<path d="M18 128V86q0-9 8-9t8 9v4" stroke="#fff" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M18 128V86q0-9 8-9t8 9v4" stroke="#e3101e" stroke-width="5.5" fill="none" stroke-dasharray="4 4"/>'; }, 'hand'],
    ['p_elf', 'pants', 'Elf Stripes', -2, function () { var st = ''; for (var y = 110; y < 150; y += 10) st += '<rect x="33" y="' + y + '" width="26" height="5" fill="#d41f2b"/><rect x="61" y="' + y + '" width="26" height="5" fill="#d41f2b"/>'; return legs('#f4f4f4', st + '<rect x="33" y="104" width="54" height="5" fill="#1f7a3a"/><path d="M31 151h29v9H27q-7 0-6-7 4 3 10-2z" fill="#1f8a3a"/><path d="M60 151h29q6 5 10 2 1 7-6 7H60z" fill="#1f8a3a"/><circle cx="21" cy="152" r="2.4" fill="#ffd84d"/><circle cx="99" cy="152" r="2.4" fill="#ffd84d"/>'); }],
    ['a_lights', 'acc', 'Fairy Light Scarf', -2, function () {
      var h = '<path d="M38 52q22 22 44 0" stroke="#1f4d2a" stroke-width="1.6" fill="none"/>', cols = ['#ff3b3b', '#ffd84d', '#3fb4ff', '#43e97b', '#ff6fd8'];
      for (var i = 1; i < 10; i++) { var t = i / 10, x = 38 + 44 * t, y = 52 + 22 * t * (1 - t); h += '<ellipse cx="' + x.toFixed(1) + '" cy="' + (y + 3).toFixed(1) + '" rx="2.2" ry="3.2" fill="' + cols[i % 5] + '"/><circle cx="' + x.toFixed(1) + '" cy="' + (y + 3).toFixed(1) + '" r="4.5" fill="' + cols[i % 5] + '" opacity=".25"/>'; }
      return h; }, 'neck'],
    ['a_present', 'acc', 'Present Pack', -2, function () { return '<rect x="18" y="52" width="84" height="50" rx="4" fill="#d41f2b"/><rect x="56" y="52" width="8" height="50" fill="#ffc928"/><rect x="18" y="72" width="84" height="8" fill="#ffc928"/><path d="M60 52q-16-14-18-3t18 3q16 8 18-3t-18 3z" fill="#ffc928" stroke="#c99a00" stroke-width="1.2"/>'; }, 'back'],
    ['s_santa', 'shirt', 'Santa Suit', -2, function () { return torso('#c8102e', front('<rect x="55" y="50" width="10" height="52" fill="#f6f6f6"/>') + '<rect x="32" y="84" width="56" height="8" fill="#1b1b1b"/>' + front('<rect x="53.5" y="82.5" width="13" height="11" rx="1.5" fill="none" stroke="#ffc928" stroke-width="2.4"/>') + '<rect x="32" y="96" width="56" height="6" fill="#f6f6f6"/>') + sleeves('#c8102e', 49) + '<rect x="11" y="91" width="19" height="9" rx="3" fill="#f6f6f6"/><rect x="90" y="91" width="19" height="9" rx="3" fill="#f6f6f6"/>'; }],
    ['a_beard', 'acc', 'Santa Beard', -2, function () { return '<path d="M38 28q1 25 22 27q21-2 22-27q-4 6-10 7q-6-5-12-1q-6-4-12 1q-6-1-10-7z" fill="#f6f6f6" stroke="#d9d9d9" stroke-width="1"/><path d="M48 33q6-5 12 0q6-5 12 0q-6 4-12 1q-6 3-12-1z" fill="#fff" stroke="#d6d6d6" stroke-width=".8"/>'; }, 'beard'],
    // theme rewards: free with the theme they come from (price -1, last field = theme id)
    ['t_helmet', 'hat', 'Football Helmet', -1, function () { return '<path d="M35 36V20q0-18 25-18t25 18v16z" fill="#13294b"/><path d="M57 2.4h6V20h-6z" fill="#fff"/><path d="M60 2.4h1.6V20H60z" fill="#c8102e"/><circle cx="39" cy="28" r="3" fill="#0a1a33"/><circle cx="81" cy="28" r="3" fill="#0a1a33"/><path d="M38 33h44M41 39h38M60 33v9M44 33v8M76 33v8" stroke="#e8e8e8" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; }, null, 'retro'],
    ['t_fedora', 'hat', 'Classic Fedora', -1, function () { return '<ellipse cx="60" cy="10" rx="31" ry="5" fill="#2c1f16"/><path d="M42 10q0-18 18-18t18 18z" fill="#4a3426"/><path d="M54 -7q6 4 12 0" stroke="#2c1f16" stroke-width="2" fill="none"/><rect x="42" y="3" width="36" height="5" fill="#141414"/>'; }, null, 'rbx16'],
    ['t_bubble', 'hat', 'Bubble Helmet', -1, function () { return '<defs><radialGradient id="jgav-bub" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#bfeaff" stop-opacity=".18"/><stop offset=".9" stop-color="#5cc8ff" stop-opacity=".25"/><stop offset="1" stop-color="#e8fbff" stop-opacity=".8"/></radialGradient></defs><circle cx="60" cy="24" r="33" fill="url(#jgav-bub)" stroke="#e8fbff" stroke-width="1.5"/><ellipse cx="46" cy="6" rx="10" ry="5" fill="#fff" opacity=".8" transform="rotate(-30 46 6)"/><rect x="38" y="47" width="44" height="6" rx="3" fill="#9fb8c8"/>'; }, null, 'aero'],
    ['t_fluoro', 'hat', 'Flickering Light', -1, function () { return '<path d="M60 -6v-10" stroke="#6b6248" stroke-width="2"/><rect x="34" y="-18" width="52" height="10" rx="1" fill="#d8d3c0" stroke="#8a8468" stroke-width="1.5"/><rect x="38" y="-10" width="44" height="4" rx="2" fill="#fffbe0"/><path d="M34 -4h52l8 14H26z" fill="#fffbe0" opacity=".28"/>'; }, null, 'backrooms'],
    ['a_vicesh', 'acc', 'Neon Sunset Shades', -1, function () { return '<defs><linearGradient id="jgav-vcs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff2f92"/><stop offset=".55" stop-color="#ff8a3d"/><stop offset="1" stop-color="#ffd23f"/></linearGradient></defs><path d="M42 19h16l-1.5 9q-6 3-13 0z" fill="url(#jgav-vcs)" stroke="#fff" stroke-width="1.2"/><path d="M62 19h16l-1.5 9q-6 3-13 0z" fill="url(#jgav-vcs)" stroke="#fff" stroke-width="1.2"/><path d="M58 21h4" stroke="#fff" stroke-width="1.6"/><path d="M45 21.5h6" stroke="#fff" stroke-width="1.2" opacity=".75"/>'; }, 'face', 'vice'],
    ['a_visor', 'acc', 'Blue Light Visor', -1, function () { return '<rect x="37" y="17" width="46" height="13" rx="6.5" fill="#1f6fff" opacity=".88"/><rect x="41" y="19" width="38" height="3" rx="1.5" fill="#9fd0ff" opacity=".9"/><rect x="37" y="17" width="46" height="13" rx="6.5" fill="none" stroke="#6fb6ff" stroke-width="1.5"/>'; }, 'face', 'ps4'],
    ['a_gasmask', 'acc', 'Gas Mask', -1, function () { return '<path d="M40 18h40v14q0 13-20 15q-20-2-20-15z" fill="#3b3f36"/><circle cx="51" cy="25" r="5.5" fill="#9fb2a0" stroke="#1d1d1d" stroke-width="2"/><circle cx="69" cy="25" r="5.5" fill="#9fb2a0" stroke="#1d1d1d" stroke-width="2"/><circle cx="60" cy="40" r="6.5" fill="#5c6152" stroke="#1d1d1d" stroke-width="1.5"/><path d="M56 40h8M60 36v8" stroke="#2a2d26" stroke-width="1.5"/><path d="M37 22h4M79 22h4" stroke="#2a2d26" stroke-width="3"/>'; }, 'face', 'surv'],
    ['a_ring', 'acc', 'Ring of Light', -1, function () { return '<path d="M22 101a38 8 0 0 1 76 0" fill="none" stroke="#7bff3a" stroke-width="3" opacity=".55"/><path d="M22 101a38 8 0 0 0 76 0" fill="none" stroke="#7bff3a" stroke-width="4.5" stroke-dasharray="17 3"/><path d="M22 101a38 8 0 0 0 76 0" fill="none" stroke="#e6ffd6" stroke-width="1.4" stroke-dasharray="17 3"/>'; }, 'waist', 'x360'],
    ['a_lightbars', 'acc', 'Light-Bar Wings', -1, function () { return '<g fill="#7cc3ff"><rect x="-6" y="44" width="40" height="5" rx="2.5" transform="rotate(-28 32 58)"/><rect x="-10" y="56" width="44" height="5" rx="2.5" transform="rotate(-10 32 58)"/><rect x="-6" y="68" width="40" height="5" rx="2.5" transform="rotate(8 32 58)"/><rect x="86" y="44" width="40" height="5" rx="2.5" transform="rotate(28 88 58)"/><rect x="86" y="56" width="44" height="5" rx="2.5" transform="rotate(10 88 58)"/><rect x="86" y="68" width="40" height="5" rx="2.5" transform="rotate(-8 88 58)"/></g>'; }, 'back', 'rbxx'],
    ['a_star', 'acc', 'Orbiting Star', -1, function () { return '<ellipse cx="60" cy="-14" rx="30" ry="5" fill="none" stroke="#c9b8ff" stroke-width="1" stroke-dasharray="3 3" opacity=".8"/><path d="M94 -21l3.5 7.2 7.9 1.1-5.7 5.6 1.3 7.9-7-3.7-7 3.7 1.3-7.9-5.7-5.6 7.9-1.1z" fill="#ffe14d" stroke="#ffb800" stroke-width="1.2"/><circle cx="30" cy="-12" r="1.6" fill="#fff"/><circle cx="78" cy="-6" r="1.1" fill="#fff"/>'; }, 'float', 'galaxy']
  ];
  var BY = {}; ITEMS.forEach(function (i) { BY[i[0]] = i; });
  var CATS = [['xmas', '🎄 Christmas'], ['fits', 'Outfits'], ['bund', 'Bundles'], ['skin', 'Skin'], ['face', 'Faces'], ['hair', 'Hair'], ['hat', 'Hats'], ['shirt', 'Shirts'], ['pants', 'Pants'], ['acc', 'Accessories']];
  var TN = { backrooms: 'The Backrooms', galaxy: 'Galaxy', retro: 'Retro Bowl', ps4: 'PS4', x360: 'Xbox 360', rbx16: 'Roblox 2016', rbxx: 'Roblox Xbox', aero: 'Frutiger Aero', vice: 'Vice City', surv: 'Doomsday Survivor' };
  var REWARD = {}; // theme id -> item
  // bundles: a few items together for less
  var BUNDLES = [['b_king', 'King of Pop', ['h_kingpop', 's_thriller', 'p_moonwalk', 'a_glove']], ['b_chem', 'Chemistry Teacher Set', ['t_porkpie', 'a_chemspecs', 'a_goatee', 's_hazmat']], ['b_ghost', 'Ghost Hunter Kit', ['s_ghost', 'a_protonpack', 'p_black']], ['b_slasher', 'Camp Slasher', ['a_hockey', 's_slasher', 'p_black', 'a_machete']], ['b_bacon', 'The Bacon', ['h_bacon', 's_bike', 'p_greenjeans']]];
  var BUND = {}; BUNDLES.forEach(function (b) { BUND[b[0]] = b; });
  function bundleLeft(b) { return b[2].filter(function (id) { return !owns(id); }); }
  function bundlePrice(b) { var full = 0; bundleLeft(b).forEach(function (id) { full += BY[id][3]; }); return { full: full, price: Math.round(full * 0.7 / 10) * 10 }; }
  function wearBundle(w, b) { if (b[2].some(function (id) { return BY[id][1] === 'hair'; }) && !b[2].some(function (id) { return BY[id][1] === 'hat'; })) w.hat = 't_none'; b[2].forEach(function (id) { var it = BY[id]; if (it[1] === 'acc') { if (w.acc.indexOf(id) < 0) wearInto(w, id); } else w[it[1]] = id; }); }
  function isBack(id) { var it = BY[id]; return !!it && it[5] === 'back'; }
  var DEFAULT = { skin: '#f5c542', face: 'f_smile', hair: 'h_short', hat: 't_none', shirt: 's_blue', pants: 'p_jeans', acc: [] };

  function state() {
    var s = S(); s.avatar = s.avatar || {}; var a = s.avatar;
    a.wear = a.wear || JSON.parse(JSON.stringify(DEFAULT)); a.owned = a.owned || {};
    if (!Array.isArray(a.wear.acc)) a.wear.acc = [];
    return a;
  }
  ITEMS.forEach(function (i) { if (i[6]) REWARD[i[6]] = i; });
  function themeOwned(t) { var s = S(); return !!(s.owned && s.owned[t]) || (t === 'surv' && !!s.survivor); }
  function owns(id) { var it = BY[id]; if (!it) return false; if (it[6]) return themeOwned(it[6]); return it[3] === 0 || !!state().owned[id]; }

  // ---------- drawing ----------
  function draw(w, opts) {
    w = w || DEFAULT; opts = opts || {};
    var skin = w.skin || DEFAULT.skin, g = function (id) { var it = BY[id]; return it ? it[4](skin) : ''; };
    var acc = (w.acc || []).filter(function (id) { return BY[id]; });
    var slot = function (s) { return acc.filter(function (id) { return BY[id][5] === s; }).map(g).join(''); };
    var head = '<rect x="38" y="6" width="44" height="40" rx="8" fill="' + skin + '"/><rect x="38" y="6" width="44" height="10" rx="7" fill="#fff" opacity=".13"/>';
    var body = slot('back') + arms(skin) + legs(shade(skin, -18)) + g(w.pants || DEFAULT.pants) + slot('feet') + torso(skin) + g(w.shirt || DEFAULT.shirt) + slot('hand') + slot('waist') + slot('neck') +
      head + faceFor(g(w.face || DEFAULT.face), skin) + slot('beard') + slot('nose') + g(w.hair || DEFAULT.hair) + slot('face') + g(w.hat || DEFAULT.hat) + slot('float');
    var vb = opts.head ? '24 -24 72 72' : '-4 -24 128 190';
    return '<svg class="' + (opts.cls || 'jgav') + '" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + body + '</svg>';
  }
  function current() { return state().wear; }

  // ---------- editor ----------
  var css = '#jgav-m{position:fixed;inset:0;z-index:99990;display:none;background:#070912f2;backdrop-filter:blur(10px);color:#f2f0fb;font:14px/1.4 Inter,system-ui,sans-serif}#jgav-m.open{display:flex}' +
    '.jgav-ui .stage{flex:0 0 min(42vw,460px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:radial-gradient(ellipse at 50% 60%,#2a2f55,#0d0f1c 70%)}' +
    '.jgav-ui .v3{width:100%;height:min(74vh,640px);display:grid;place-items:center}.jgav-ui .hint{margin:0;color:#8d89a3;font-size:12px}.jgav-ui .th{display:grid;place-items:center;width:96px;height:96px}.jgav-ui .th img{width:96px;height:96px}.jgav-ui .th .jgav{width:76px;height:96px}' +
    '.jgav-ui .stage .jgav{width:min(100%,320px);height:auto;max-height:62vh;filter:drop-shadow(0 18px 22px #000a);animation:jgavBob 3s ease-in-out infinite}@keyframes jgavBob{50%{transform:translateY(-6px)}}' +
    '.jgav-ui .floor{width:200px;height:18px;margin-top:-22px;border-radius:50%;background:radial-gradient(#0008,transparent 70%)}' +
    '.jgav-ui .side{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;padding:20px 20px 0}.jgav-ui h2{margin:0;font-size:24px}.jgav-ui .bal{display:inline-flex;align-items:center;gap:6px;font-weight:800}' +
    '.jgav-ui .top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.jgav-ui .x{background:none;border:0;color:#fff;font-size:28px;cursor:pointer}' +
    '.jgav-ui .cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;scrollbar-width:none}.jgav-ui .cats button{flex:none;height:36px;padding:0 14px;border-radius:999px;border:1px solid #ffffff26;background:#ffffff0a;color:#cfcbe0;font:700 13px Inter,system-ui,sans-serif;cursor:pointer}.jgav-ui .cats button.on{background:#fff;color:#111}' +
    '.jgav-ui .items{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;align-content:start;padding:6px 2px 20px}' +
    '.jgav-ui .it{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 6px 9px;border-radius:14px;border:2px solid #ffffff14;background:#ffffff08;color:#fff;cursor:pointer;font:600 12.5px Inter,system-ui,sans-serif;text-align:center}' +
    '.jgav-ui .it:hover{border-color:#ffffff55}.jgav-ui .it.on{border-color:#43e97b;background:#43e97b14}.jgav-ui .it.try{border-color:#ffd25a;background:#ffd25a14}' +
    '.jgav-ui .it .jgav{width:76px;height:96px}.jgav-ui .it small{display:inline-flex;align-items:center;gap:4px;color:#aaa6bd;font-weight:700}.jgav-ui .it small.free{color:#7be3a0}.jgav-ui .it small.own{color:#9ff5bd}' +
    '.jgav-ui .sw{width:56px;height:56px;border-radius:12px;border:2px solid #ffffff30}' +
    '.jgav-ui .buybar{display:none;align-items:center;gap:12px;margin:0 -20px;padding:12px 20px;background:#151829;border-top:1px solid #ffffff1a}.jgav-ui .buybar.show{display:flex}' +
    '.jgav-ui .buybar span{flex:1;min-width:0}.jgav-ui .buybar button{height:40px;padding:0 18px;border-radius:10px;border:1px solid #ffd25a;background:linear-gradient(135deg,#ffd25a,#ff9f1a);color:#2a1a00;font:800 14px Inter,system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px}.jgav-ui .buybar .ghost{background:none;border-color:#ffffff40;color:#fff}' +
    '@media(max-width:760px){#jgav-m.open{flex-direction:column}.jgav-ui .stage{flex:0 0 auto;padding:12px}.jgav-ui .stage .jgav{width:auto;height:30vh}.jgav-ui .v3{height:34vh}.jgav-ui .hint{display:none}.jgav-ui .floor{display:none}.jgav-ui .side{padding:12px 12px 0}.jgav-ui .items{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}.jgav-ui .buybar{margin:0 -12px}}' +
    '.jgav-ui .it small.lock{color:#ffd25a}.jgav-ui .it small.gift{color:#9fd7ff}.jgav-ui .it.locked .th{opacity:.8}' +
    '.jgav-ui .of{position:relative}.jgav-ui .of .del{position:absolute;top:4px;right:4px;width:24px;height:24px;border:0;border-radius:50%;background:#0009;color:#fff;font-size:16px;line-height:1;cursor:pointer;opacity:0}.jgav-ui .of:hover .del,.jgav-ui .of:focus-within .del{opacity:1}@media(hover:none){.jgav-ui .of .del{opacity:.85}}' +
    '.jgav-ui .of.new{border-style:dashed}.jgav-ui .of.new .plus{display:grid;place-items:center;width:76px;height:96px;font-size:40px;opacity:.7}.jgav-ui .empty{grid-column:1/-1;margin:6px 0;opacity:.7}' +
    '.jgav-panel{display:flex;flex-direction:column;min-width:0}.jgav-panel .items{max-height:min(60vh,560px);padding-bottom:10px}.jgav-panel .buybar{margin:8px 0 0;border-radius:10px}.jgav-panel .top{margin-bottom:8px}.jgav-panel .x{display:none}' +
    '@media(max-width:760px){.jgav-panel .items{max-height:none;overflow:visible}}';
  var m, V = null, cat = Date.now() >= Date.UTC(2026, 11, 11) && Date.now() < Date.UTC(2027, 0, 7) ? 'xmas' : 'face', trying = null, embedded = false, styled = false;
  function preview() { var w = JSON.parse(JSON.stringify(current())); if (trying && BUND[trying]) wearBundle(w, BUND[trying]); else if (trying) wearInto(w, trying); return w; }
  function wearInto(w, id) {
    var it = BY[id]; if (!it) return;
    if (it[1] === 'acc') { var i = w.acc.indexOf(id); if (i >= 0) w.acc.splice(i, 1); else { w.acc = w.acc.filter(function (x) { return BY[x][5] !== it[5]; }); w.acc.push(id); } }
    else w[it[1]] = id;
  }
  function style() { if (styled) return; styled = true; var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st); }
  function closeModal() { if (!m) return; m.classList.remove('open'); doc.documentElement.style.overflow = ''; trying = null; if (V && V.side === m.querySelector('.side')) V = null; }
  // one click handler for both the pop-up and the panel inside a theme's Avatar page
  function onClick(e) {
    var b = e.target.closest('[data-c],[data-i],[data-s],[data-do],[data-of],[data-ofd],[data-bund]'); if (!b) return;
    e.preventDefault();
    if (b.dataset.c) { cat = b.dataset.c; trying = null; return render(); }
    if (b.dataset.s) { var a = state(); a.wear.skin = b.dataset.s; L().save(); changed(); return render(); }
    if (b.dataset.i) return pick(b.dataset.i);
    if (b.dataset.bund) { var bd = BUND[b.dataset.bund]; if (!bundleLeft(bd).length) { var aw = state(); wearBundle(aw.wear, bd); trying = null; L().save(); changed(); return render(); } trying = trying === bd[0] ? null : bd[0]; return render(); }
    if (b.dataset.ofd) { e.stopPropagation(); API.deleteOutfit(+b.dataset.ofd); return; }
    if (b.dataset.of) { var o = API.outfits()[+b.dataset.of]; API.wearOutfit(+b.dataset.of); if (o) L().toast('👕', 'Outfit on!', o.name); return; }
    var d = b.dataset.do;
    if (d === 'close') { closeModal(); changed(); }
    else if (d === 'buy') buy(trying);
    else if (d === 'cancel') { trying = null; render(); }
    else if (d === 'save') { if (API.saveOutfit()) L().toast('👕', 'Outfit saved', 'Tap it any time to wear it again'); }
    else if (d === 'xmas') { closeModal(); trying = null; if (window.JGXmas) JGXmas.open(); }
    else if (d === 'theme') { closeModal(); trying = null; render(); if (L().openShop) L().openShop('shop'); }
  }
  function open(c) {
    if (!L()) return;
    if (c) cat = c; trying = null; style();
    if (!m) {
      m = doc.createElement('div'); m.id = 'jgav-m'; m.className = 'jgav-ui'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Avatar editor'); doc.body.appendChild(m);
      m.innerHTML = '<div class="stage"><div class="v3"></div><p class="hint">Drag to spin</p></div><div class="side"></div>';
      m.addEventListener('click', onClick);
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && m.classList.contains('open')) closeModal(); });
    }
    V = { side: m.querySelector('.side'), stage: m.querySelector('.v3'), modal: true };
    render(); m.classList.add('open'); doc.documentElement.style.overflow = 'hidden';
  }
  // the editor living inside a theme's own Avatar page (stage = where the 3D avatar spins)
  function embed(side, stage) {
    if (!L() || !side) return;
    style();
    if (!side.dataset.jgav) { side.dataset.jgav = '1'; side.classList.add('jgav-ui', 'jgav-panel'); side.addEventListener('click', onClick); }
    if (!V || V.side !== side) { trying = null; if (!embedded) { embedded = true; if (cat === 'face') cat = 'fits'; } }
    V = { side: side, stage: stage, modal: false };
    render();
  }
  function rr() { if (V && V.side.isConnected) render(); }
  function pick(id) {
    var a = state(), it = BY[id];
    if (owns(id)) {
      trying = null;
      if (it[1] === 'acc' || a.wear[it[1]] !== id) wearInto(a.wear, id);
      L().save(); changed(); return render();
    }
    trying = trying === id ? null : id; render();
  }
  function buy(id) {
    var bd = BUND[id];
    if (bd) {
      var bp = bundlePrice(bd);
      if (!L().spend(bp.price)) { L().toast(L().JB, 'Not enough Johnny Bucks', 'You need ' + (bp.price - S().coins).toLocaleString() + ' more. Play games to earn them!'); return; }
      var ab = state(); bd[2].forEach(function (x) { ab.owned[x] = 1; }); wearBundle(ab.wear, bd); trying = null; L().save(); L().confetti(120);
      L().toast('🛍️', 'You got the ' + bd[1] + '!', 'All ' + bd[2].length + ' items are on your avatar'); changed(); return render();
    }
    var it = BY[id]; if (!it || it[3] <= 0) return;
    if (!L().spend(it[3])) { L().toast(L().JB, 'Not enough Johnny Bucks', 'You need ' + (it[3] - S().coins).toLocaleString() + ' more. Play games to earn them!'); return; }
    var a = state(); a.owned[id] = 1; wearInto(a.wear, id); trying = null; L().save(); L().confetti(90);
    L().toast('🛍️', 'You got ' + it[2] + '!', 'It\'s in your avatar now'); changed(); render();
  }
  function label(it) {
    var a = state(), worn = it[1] === 'acc' ? a.wear.acc.indexOf(it[0]) >= 0 : a.wear[it[1]] === it[0];
    if (worn) return '<small class="own">✓ Wearing</small>';
    if (it[6]) return owns(it[0]) ? '<small class="gift">🎁 Theme reward</small>' : '<small class="lock">🔒 ' + TN[it[6]] + ' theme</small>';
    if (it[3] === 0) return '<small class="free">Free</small>';
    if (a.owned[it[0]]) return it[3] === -2 ? '<small class="gift">🎄 Christmas gift</small>' : '<small class="own">Owned</small>';
    if (it[3] === -2) return '<small class="lock">🎁 12 Days of Johnny</small>';
    return '<small>' + L().JB + ' ' + it[3].toLocaleString() + '</small>';
  }
  // ---------- 3D (three.js, loaded on demand) ----------
  function texSVG(w, kind) {
    var skin = w.skin || DEFAULT.skin, g = function (id) { var it = BY[id]; return it ? it[4](skin) : ''; }, vb, body;
    if (kind === 'face') { vb = '38 6 44 40'; body = '<rect x="20" y="-10" width="80" height="70" fill="' + skin + '"/>' + faceFor(g(w.face || DEFAULT.face), skin); }
    else if (kind === 'back') { BACK = true; try { vb = '33 51 54 50'; body = '<rect x="20" y="40" width="80" height="70" fill="' + skin + '"/>' + g(w.shirt || DEFAULT.shirt); } finally { BACK = false; } }
    else if (kind === 'torso') { vb = '33 51 54 50'; body = '<rect x="20" y="40" width="80" height="70" fill="' + skin + '"/>' + g(w.shirt || DEFAULT.shirt); }
    else if (kind === 'arm') { vb = '12 52 17 47'; body = '<rect x="0" y="40" width="40" height="70" fill="' + skin + '"/>' + g(w.shirt || DEFAULT.shirt); }
    else { vb = '34 105 24 54'; body = '<rect x="20" y="95" width="80" height="80" fill="' + shade(skin, -18) + '"/>' + g(w.pants || DEFAULT.pants); }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" preserveAspectRatio="none">' + body + '</svg>';
  }
  var M3 = null, m3p = null, live = null, liveBox = null;
  function webgl() { try { var c = doc.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
  function load3d() {
    if (!m3p) m3p = (webgl() ? import(new URL('avatar3d.js', SRC).href) : Promise.reject(new Error('no webgl')))
      .then(function (mod) { M3 = mod; return mod; }).catch(function (e) { console.warn('[avatar] 3D unavailable, using 2D', e); return null; });
    return m3p;
  }
  // put the spinning 3D avatar in a box (only one live view, it moves between boxes)
  function mount(box, wear) {
    if (!box) return;
    box.innerHTML = draw(wear || current(), { cls: 'jgav' });
    load3d().then(function (mod) {
      if (!mod || !box.isConnected) return;
      if (!live) live = mod.createView(texSVG);
      box.innerHTML = ''; box.appendChild(live.canvas); liveBox = box;
      live.update(wear || current());
    });
  }
  var snapQ = Promise.resolve(), snapCache = {};
  function snap(wear, opts) {
    var k = JSON.stringify([wear, opts]);
    if (!snapCache[k]) snapCache[k] = snapQ = snapQ.then(function () { return load3d(); }).then(function (mod) { return mod ? mod.snapshot(wear, texSVG, opts) : null; }).catch(function () { return null; });
    return snapCache[k];
  }
  function thumbOpts(it) { return { head: it[1] === 'face' || it[1] === 'hair' || it[1] === 'hat' || it[5] === 'face' || it[5] === 'beard' || it[5] === 'nose', size: 168, back: it[5] === 'back' }; }
  function render() {
    if (!V) return;
    var a = state();
    if (V.stage) { if (live && liveBox === V.stage) live.update(preview()); else mount(V.stage, preview()); }
    var h = '<div class="top">' + (V.modal ? '<div><h2>Avatar</h2><span class="bal">' + L().JB + ' ' + S().coins.toLocaleString() + '</span></div><button class="x" data-do="close" aria-label="Close">×</button>' : '<span class="bal">' + L().JB + ' ' + S().coins.toLocaleString() + '</span>') + '</div>' +
      '<div class="cats">' + CATS.map(function (c) { return '<button data-c="' + c[0] + '" class="' + (c[0] === cat ? 'on' : '') + '">' + c[1] + '</button>'; }).join('') + '</div><div class="items">';
    var jobs = [];
    if (cat === 'fits') {
      var list = API.outfits();
      h += list.map(function (o, i) {
        var w = cleanWear(o.wear); jobs.push(['of' + i, w, { size: 168 }]);
        return '<div class="it of" role="button" tabindex="0" data-of="' + i + '"><span class="th" data-th="of' + i + '">' + draw(w) + '</span>' + esc(o.name) + '<button class="del" data-ofd="' + i + '" aria-label="Delete outfit">×</button></div>';
      }).join('');
      if (list.length < 12) h += '<button class="it of new" data-do="save"><span class="plus">+</span>Save this look<small class="free">New outfit</small></button>';
      if (!list.length) h += '<p class="empty">Save looks you like as outfits, then switch between them in one tap.</p>';
    } else if (cat === 'bund') {
      h += BUNDLES.map(function (bd) {
        var w = JSON.parse(JSON.stringify(DEFAULT)); w.skin = a.wear.skin; wearBundle(w, bd); jobs.push([bd[0], w, { size: 168 }]);
        var left = bundleLeft(bd), bp = bundlePrice(bd);
        var lab = !left.length ? '<small class="own">Owned · tap to wear</small>' : '<small>' + L().JB + ' ' + bp.price.toLocaleString() + ' <s style="opacity:.6">' + bp.full.toLocaleString() + '</s></small>';
        return '<button class="it' + (trying === bd[0] ? ' try' : '') + '" data-bund="' + bd[0] + '"><span class="th" data-th="' + bd[0] + '">' + draw(w) + '</span>' + bd[1] + '<small class="free" style="font-weight:600">' + bd[2].length + ' items</small>' + lab + '</button>';
      }).join('');
    } else if (cat === 'skin') h += SKINS.map(function (s) { return '<button class="it' + (a.wear.skin === s ? ' on' : '') + '" data-s="' + s + '" aria-label="Skin colour"><span class="sw" style="background:' + s + '"></span><small class="free">' + (a.wear.skin === s ? '✓ Wearing' : 'Free') + '</small></button>'; }).join('');
    else h += ITEMS.filter(function (it) { return cat === 'xmas' ? it[3] === -2 : it[1] === cat; }).map(function (it) {
      var tw = JSON.parse(JSON.stringify(a.wear)); if (it[1] !== 'acc') tw[it[1]] = it[0]; else { tw.acc = []; wearInto(tw, it[0]); }
      var worn = it[1] === 'acc' ? a.wear.acc.indexOf(it[0]) >= 0 : a.wear[it[1]] === it[0], o = thumbOpts(it);
      jobs.push([it[0], tw, o]);
      return '<button class="it' + (worn ? ' on' : '') + (trying === it[0] ? ' try' : '') + ((it[6] || it[3] === -2) && !owns(it[0]) ? ' locked' : '') + '" data-i="' + it[0] + '"><span class="th" data-th="' + it[0] + '">' + draw(tw, { head: o.head }) + '</span>' + it[2] + label(it) + '</button>';
    }).join('');
    h += '</div>';
    var t = trying && BY[trying], bar = '', tb = trying && BUND[trying];
    if (tb) { var tp = bundlePrice(tb); bar = '<span>Trying on <b>' + tb[1] + '</b></span><button class="ghost" data-do="cancel">Take off</button><button data-do="buy">Buy ' + L().JB + ' ' + tp.price.toLocaleString() + '</button>'; t = tb; }
    if (tb) {} else if (t && t[6]) bar = '<span>Comes free with the <b>' + TN[t[6]] + '</b> theme</span><button class="ghost" data-do="cancel">Take off</button>' + (t[6] === 'surv' ? '' : '<button data-do="theme">See theme</button>');
    else if (t && t[3] === -2) bar = '<span>Free from the <b>12 Days of Johnny</b></span><button class="ghost" data-do="cancel">Take off</button>' + (window.JGXmas && JGXmas.calendar() ? '<button data-do="xmas">🎁 Open calendar</button>' : '');
    else if (t) bar = '<span>Trying on <b>' + t[2] + '</b></span><button class="ghost" data-do="cancel">Take off</button><button data-do="buy">Buy ' + L().JB + ' ' + t[3].toLocaleString() + '</button>';
    h += '<div class="buybar' + (t ? ' show' : '') + '">' + bar + '</div>';
    var side = V.side, sc = side.querySelector('.items'), top = sc ? sc.scrollTop : 0;
    side.innerHTML = h; if (sc && side.dataset.cat === cat) side.querySelector('.items').scrollTop = top; side.dataset.cat = cat;
    // swap the flat previews for 3D renders as they finish
    jobs.forEach(function (j) {
      snap(j[1], j[2]).then(function (url) {
        var el = url && side.querySelector('[data-th="' + j[0] + '"]');
        if (el) el.innerHTML = '<img src="' + url + '" alt="">';
      });
    });
  }
  function esc(x) { return String(x).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function cleanWear(w) {
    w = w && typeof w === 'object' ? w : {};
    var o = { skin: /^#[0-9a-f]{6}$/i.test(w.skin) ? w.skin : DEFAULT.skin, acc: [] };
    ['face', 'hair', 'hat', 'shirt', 'pants'].forEach(function (k) { o[k] = BY[w[k]] && BY[w[k]][1] === k ? w[k] : DEFAULT[k]; });
    (Array.isArray(w.acc) ? w.acc : []).slice(0, 6).forEach(function (id) { if (BY[id] && BY[id][1] === 'acc' && o.acc.indexOf(id) < 0) o.acc.push(id); });
    return o;
  }
  var listeners = [];
  function changed() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  var API = window.JGAvatar = {
    draw: function (opts) { return L() ? draw(current(), opts) : draw(DEFAULT, opts); },
    open: function (c) {
      if (c && CATS.some(function (x) { return x[0] === c; })) cat = c;
      if (window.JGShell && JGShell.avatar && JGShell.avatar()) return;
      open();
    },
    embed: embed,
    rewardFor: function (theme) { var it = REWARD[theme]; return it ? { id: it[0], name: it[2], cat: it[1] } : null; },
    mount: function (box) { mount(box); },
    headshot: function () { return snap(L() ? current() : DEFAULT, { head: true, size: 96, ry: 0.35 }); },
    // other players' avatars come from the server, so only known items and plain colours are allowed
    clean: cleanWear,
    wear: function () { return cleanWear(L() ? current() : DEFAULT); },
    headshotOf: function (w) { return snap(cleanWear(w), { head: true, size: 96, ry: 0.35 }); },
    drawOf: function (w, opts) { return draw(cleanWear(w), opts); },
    snapOf: function (w, opts) { return snap(cleanWear(w), opts || { size: 200 }); },
    mountWear: function (box, w) { mount(box, cleanWear(w)); },
    // body textures (SVG) for a look, so games can build 3D avatars with avatar3d.js
    tex: function (w, kind) { return texSVG(cleanWear(w), kind); },
    allItems: function () { return ITEMS.map(function (it) { return { id: it[0], cat: it[1], name: it[2] }; }); },
    skins: function () { return SKINS.slice(); },
    // outfits: saved looks, like Roblox's "My Collection"
    outfits: function () { var a = state(); a.outfits = Array.isArray(a.outfits) ? a.outfits : []; return a.outfits; },
    saveOutfit: function (name) {
      var a = state(), list = JGAvatar.outfits(); if (list.length >= 12) return false;
      list.push({ name: String(name || ('Outfit ' + (list.length + 1))).slice(0, 24), wear: JSON.parse(JSON.stringify(a.wear)) }); L().save(); changed(); rr(); return true;
    },
    wearOutfit: function (i) {
      var o = JGAvatar.outfits()[i]; if (!o) return; var w = cleanWear(o.wear), a = state();
      ['face', 'hair', 'hat', 'shirt', 'pants'].forEach(function (k) { if (!owns(w[k])) w[k] = a.wear[k]; });
      w.acc = w.acc.filter(owns); a.wear = w; trying = null; L().save(); changed(); rr();
    },
    deleteOutfit: function (i) { JGAvatar.outfits().splice(i, 1); L().save(); changed(); rr(); },
    ownedItems: function () { return ITEMS.filter(function (it) { return it[3] !== 0 && owns(it[0]); }).map(function (it) { return { id: it[0], cat: it[1], name: it[2] }; }); },
    shopItems: function () { return ITEMS.filter(function (it) { return it[3] > 0; }).map(function (it) { return { id: it[0], cat: it[1], name: it[2], price: it[3], owned: owns(it[0]) }; }); },
    itemSnap: function (id) {
      var it = BY[id]; if (!it) return Promise.resolve(null);
      var tw = JSON.parse(JSON.stringify(L() ? current() : DEFAULT)); if (it[1] !== 'acc') tw[it[1]] = id; else { tw.acc = []; wearInto(tw, id); }
      return snap(tw, thumbOpts(it));
    },
    // give an item for free (12 Days of Johnny); wear it straight away if asked
    grant: function (id, wear) {
      var it = BY[id]; if (!it || !L()) return null; var a = state(); a.owned[id] = 1;
      if (wear) { if (it[1] === 'acc') { if (a.wear.acc.indexOf(id) < 0) wearInto(a.wear, id); } else a.wear[it[1]] = id; }
      L().save(); changed(); rr(); return { id: id, name: it[2], cat: it[1] };
    },
    item: function (id) { var it = BY[id]; return it ? { id: id, name: it[2], cat: it[1] } : null; },
    owns: owns,
    onChange: function (f) { listeners.push(f); }
  };
})();
