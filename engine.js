/* =========================================================
   PokéTask · Pocket Orga — 9-stufige Simey Seltenheits-Engine
   & Automatische Motiv-Farbextraktion
   ========================================================= */

(function (global) {
  'use strict';

  var ELEMENTS = {
    grafik: { id: 'grafik', label: 'Grafik', icon: '✦', iconImg: 'assets/types/grafik.png', weakness: '⏱ Zeit', resistance: '🎨 Stil' },
    web: { id: 'web', label: 'Web', icon: '⚡', iconImg: 'assets/types/web.png', weakness: '🐞 Bugs', resistance: '⚙ Code' },
    print: { id: 'print', label: 'Print', icon: '🌿', iconImg: 'assets/types/print.png', weakness: '📐 Beschnitt', resistance: '🖨 Druck' },
    orga: { id: 'orga', label: 'Orga', icon: '💧', iconImg: 'assets/types/orga.png', weakness: '📞 Rückfragen', resistance: '📋 Struktur' }
  };

  var RARITIES = {
    1: { level: 1, key: 'common', symbol: '●', name: 'Wenig', stage: 'Wenig', hpRange: [50, 60], fullart: false },
    2: { level: 2, key: 'reverse holo', symbol: '◆', name: 'Eher wenig', stage: 'Eher wenig', hpRange: [70, 80], fullart: false },
    3: { level: 3, key: 'rare holo cosmos', symbol: '✦', name: 'Mittel', stage: 'Mittel', hpRange: [120, 130], fullart: false },
    4: { level: 4, key: 'rare ultra', symbol: '★V', name: 'Hoch', stage: 'Hoch', hpRange: [210, 230], fullart: false },
    5: { level: 5, key: 'rare rainbow', symbol: '🌈', name: 'Sehr hoch', stage: 'Sehr hoch', hpRange: [260, 290], fullart: false },
    6: { level: 6, key: 'rare secret', symbol: '👑', name: 'Extrem hoch', stage: 'Extrem hoch', hpRange: [310, 340], fullart: false }
  };

  // Gemessene Palette für das SKB-Standardbild (assets/default-card.png)
  // Vermeidet Canvas-Tainting im file://-Modus
  var DEFAULT_SKB_PALETTE = {
    bgTop: '#b31514',
    bgMid: '#9e1312',
    bgBot: '#7a0e0d',
    edgeA: '#a91512',
    edgeB: '#ca1618',
    accent: '#dc2626',
    glow: 'hsl(2, 90%, 62%)',
    frameTint: 'rgba(203, 22, 24, 0.24)',
    isDark: true,
    isTopDark: true,
    isBotDark: true
  };

  var ELEMENT_KEYWORDS = {
    grafik: ['vektor', 'grafik', 'icon', 'logo', 'illustration', 'freisteller', 'bild', 'foto', 'svg', 'png', 'skizze', 'mockup', 'banner', 'farbe', 'grafisch', 'retusche'],
    print: ['katalog', 'broschüre', 'flyer', 'print', 'druck', 'plakat', 'visitenkarte', 'magazin', 'indesign', 'seiten', 'umschlag', 'verpackung', 'messewand'],
    web: ['website', 'webseite', 'formular', 'landingpage', 'html', 'css', 'js', 'code', 'bug', 'shop', 'app', 'online', 'server', 'api', 'relaunch', 'ui', 'ux', 'button', 'portal', 'dashboard'],
    orga: ['mail', 'e-mail', 'meeting', 'call', 'telefon', 'angebot', 'rechnung', 'excel', 'tabelle', 'briefing', 'abstimmung', 'korrektur', 'feedback', 'planung', 'liste', 'check']
  };

  var RARITY_RULES = [
    { level: 6, words: ['website', 'webseite', 'relaunch', 'webshop', 'shop-system', 'plattform', 'unternehmens-website', 'gesamtprojekt'] },
    { level: 5, words: ['katalog', 'katalogerstellung', 'jahreskatalog', 'rebranding', 'corporate design', 'großprojekt'] },
    { level: 4, words: ['kampagne', 'messeauftritt', 'imagebroschüre', 'redesign', 'konzept', 'strategie', 'funnel', 'banner-serie', 'broschüre', 'microsite', 'messewand', 'mehrseitig'] },
    { level: 3, words: ['landingpage', 'newsletter-system', 'kalkulation', 'dashboard', 'kalkulations-tool', 'animation', 'video', 'reel', 'logo-entwicklung', 'präsentation'] },
    { level: 2, words: ['formular', 'anmeldeformular', 'kontaktformular', 'template', 'vorlage', 'datenblatt', 'flyer', 'banner-set', 'social-media', 'social media', 'posting', 'plakat', 'mockup', 'abstimmung', 'briefing', 'angebot'] },
    { level: 1, words: ['vektor', 'vektorgrafik', 'icon', 'freisteller', 'korrektur', 'textänderung', 'mail', 'e-mail', 'anruf', 'resize', 'export', 'zwischenaufgabe', 'notiz'] }
  ];

  var DOWNGRADE_MODS = ['klein', 'kleine', 'kurz', 'kurze', 'schnell', 'schnelle', 'mini', 'einfach', 'einzeln'];
  var UPGRADE_MODS = ['groß', 'große', 'komplett', 'umfangreich', 'mehrsprachig', 'komplex', 'gesamt', 'neuaufbau'];

  function hashText(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function toHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      var s = clampByte(v).toString(16);
      return s.length === 1 ? '0' + s : s;
    }).join('');
  }

  function luminance(rgb) {
    return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  }

  function rgbToHsl(r, g, b) {
    var rn = r / 255;
    var gn = g / 255;
    var bn = b / 255;
    var max = Math.max(rn, gn, bn);
    var min = Math.min(rn, gn, bn);
    var h = 0;
    var s = 0;
    var l = (max + min) / 2;

    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h /= 6;
    }
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }

  function mixRgb(a, b, t) {
    return {
      r: clampByte(a.r * (1 - t) + b.r * t),
      g: clampByte(a.g * (1 - t) + b.g * t),
      b: clampByte(a.b * (1 - t) + b.b * t)
    };
  }

  function makeAcc() {
    return { r: 0, g: 0, b: 0, w: 0 };
  }

  function addSample(acc, r, g, b, weight) {
    acc.r += r * weight;
    acc.g += g * weight;
    acc.b += b * weight;
    acc.w += weight;
  }

  function avgAcc(acc, fallback) {
    if (!acc.w) return fallback;
    return {
      r: clampByte(acc.r / acc.w),
      g: clampByte(acc.g / acc.w),
      b: clampByte(acc.b / acc.w)
    };
  }

  // Räumliche Motiv-Farbextraktion (Zone Top/Mid/Bot + Ränder + Akzent)
  function computePaletteFromPixels(rgba, width, height) {
    if (!rgba || !width || !height) return DEFAULT_SKB_PALETTE;

    var stepX = Math.max(1, Math.floor(width / 36));
    var stepY = Math.max(1, Math.floor(height / 36));

    var topAcc = makeAcc();
    var midAcc = makeAcc();
    var botAcc = makeAcc();
    var edgeLeftAcc = makeAcc();
    var edgeRightAcc = makeAcc();
    var vividAcc = makeAcc();
    var allAcc = makeAcc();

    for (var y = 0; y < height; y += stepY) {
      var ny = y / height;
      for (var x = 0; x < width; x += stepX) {
        var nx = x / width;
        var idx = (y * width + x) * 4;
        var a = rgba[idx + 3];
        if (a < 40) continue; // Transparente PNG-Bereiche ignorieren

        var r = rgba[idx];
        var g = rgba[idx + 1];
        var b = rgba[idx + 2];

        var maxC = Math.max(r, g, b);
        var minC = Math.min(r, g, b);
        var chroma = maxC - minC;
        // Leichtes Gewicht für gesättigte Farben, damit große Weiß/Grau-Flächen nicht alles ausbleichen
        var zoneWeight = 1 + (chroma / 255) * 1.4;

        addSample(allAcc, r, g, b, 1);

        if (ny < 0.34) addSample(topAcc, r, g, b, zoneWeight);
        else if (ny < 0.68) addSample(midAcc, r, g, b, zoneWeight);
        else addSample(botAcc, r, g, b, zoneWeight);

        if (nx < 0.14 || ny < 0.12) addSample(edgeLeftAcc, r, g, b, 1);
        if (nx > 0.86 || ny > 0.88) addSample(edgeRightAcc, r, g, b, 1);

        if (chroma > 26 && maxC > 40) {
          var satW = (chroma / 255) * (chroma / 255) * 3;
          addSample(vividAcc, r, g, b, satW);
        }
      }
    }

    var neutralFallback = { r: 226, g: 232, b: 240 };
    var overall = avgAcc(allAcc, neutralFallback);
    var topCol = avgAcc(topAcc, overall);
    var midCol = avgAcc(midAcc, overall);
    var botCol = avgAcc(botAcc, overall);
    var edgeA = avgAcc(edgeLeftAcc, topCol);
    var edgeB = avgAcc(edgeRightAcc, botCol);
    var accentRgb = vividAcc.w > 0 ? avgAcc(vividAcc, overall) : overall;

    // Sanft harmonisieren, damit extreme Kanten weich ineinander fließen
    var bgTop = mixRgb(topCol, accentRgb, 0.16);
    var bgMid = mixRgb(midCol, accentRgb, 0.22);
    var bgBot = mixRgb(botCol, { r: Math.max(0, botCol.r - 18), g: Math.max(0, botCol.g - 18), b: Math.max(0, botCol.b - 18) }, 0.25);

    var hsl = rgbToHsl(accentRgb.r, accentRgb.g, accentRgb.b);
    var glowStr = hsl.s < 14
      ? 'hsl(215, 25%, 78%)'
      : 'hsl(' + hsl.h + ', ' + Math.max(68, Math.min(96, hsl.s)) + '%, 66%)';

    var topLum = luminance(bgTop);
    var botLum = luminance(bgBot);
    var overallLum = (topLum + luminance(bgMid) + botLum) / 3;

    return {
      bgTop: toHex(bgTop.r, bgTop.g, bgTop.b),
      bgMid: toHex(bgMid.r, bgMid.g, bgMid.b),
      bgBot: toHex(bgBot.r, bgBot.g, bgBot.b),
      edgeA: toHex(edgeA.r, edgeA.g, edgeA.b),
      edgeB: toHex(edgeB.r, edgeB.g, edgeB.b),
      accent: toHex(accentRgb.r, accentRgb.g, accentRgb.b),
      glow: glowStr,
      frameTint: 'rgba(' + accentRgb.r + ', ' + accentRgb.g + ', ' + accentRgb.b + ', 0.22)',
      isDark: overallLum < 132,
      isTopDark: topLum < 132,
      isBotDark: botLum < 132
    };
  }

  function detectElement(lower) {
    var bestKey = 'orga';
    var bestScore = 0;
    Object.keys(ELEMENT_KEYWORDS).forEach(function (el) {
      var hits = 0;
      ELEMENT_KEYWORDS[el].forEach(function (kw) {
        if (lower.indexOf(kw) !== -1) {
          hits += kw.length > 5 ? 2 : 1;
        }
      });
      if (hits > bestScore) {
        bestScore = hits;
        bestKey = el;
      }
    });
    return bestKey;
  }

  function detectRarity(lower) {
    var detected = null;

    for (var i = 0; i < RARITY_RULES.length; i++) {
      var rule = RARITY_RULES[i];
      for (var j = 0; j < rule.words.length; j++) {
        if (lower.indexOf(rule.words[j]) !== -1) {
          detected = rule.level;
          break;
        }
      }
      if (detected !== null) break;
    }

    if (detected === null) {
      var wordCount = lower.trim().split(/\s+/).filter(Boolean).length;
      detected = wordCount >= 6 ? 3 : wordCount >= 4 ? 2 : 1;
    }

    DOWNGRADE_MODS.forEach(function (m) {
      if (lower.indexOf(m) !== -1) detected = Math.max(1, detected - 1);
    });
    UPGRADE_MODS.forEach(function (m) {
      if (lower.indexOf(m) !== -1) detected = Math.min(6, detected + 1);
    });

    return detected;
  }

  function buildCopy(title, lower, elementKey, rarityLevel) {
    var seed = hashText(title);
    var isVector = /vektor|icon|svg|freisteller|logo/.test(lower);
    var isForm = /formular|anmeld|kontakt/.test(lower);
    var isCatalog = /katalog|broschüre|magazin/.test(lower);
    var isWebsite = /website|webseite|shop|relaunch|portal/.test(lower);
    var isBanner = /banner|social|posting|flyer|plakat/.test(lower);
    var isCampaign = /kampagne|landingpage|launch|messe/.test(lower);
    var isVideo = /video|reel|animation/.test(lower);

    var summary = '';
    var ability = null;
    var moves = [];

    if (isVector) summary = 'Saubere Pfade & scharfer Export.';
    else if (isForm) summary = 'Strukturierte Felder & Validierung.';
    else if (isCatalog) summary = 'Seitenraster, Layout & Druckdaten.';
    else if (isWebsite) summary = 'Architektur, UI-Design & Go-Live.';
    else if (isBanner) summary = 'Formate, Visuals & Export-Set.';
    else if (isCampaign) summary = 'Leitmotiv, Assets & Ausspielung.';
    else if (isVideo) summary = 'Timing, Schnitt & Motion-Export.';
    else {
      var fallbackMap = {
        grafik: 'Visuelle Ausarbeitung & Reinzeichnung.',
        web: 'Umsetzung, Test & Deployment.',
        print: 'Layout, Satz & Druckvorstufe.',
        orga: 'Abstimmung, Struktur & Abschluss.'
      };
      summary = fallbackMap[elementKey];
    }

    if (rarityLevel === 1) {
      moves = [
        isVector
          ? { title: 'Pfad-Reinzeichnung', desc: 'Kurven glätten & als SVG liefern.', power: 30 }
          : { title: 'Direkt-Schlag', desc: 'Kernaufgabe zügig umsetzen.', power: 30 }
      ];
    } else if (rarityLevel === 2) {
      moves = isBanner
        ? [
            { title: 'Motiv-Aufbau', desc: 'Hauptformat anlegen & texten.', power: 30 },
            { title: 'Format-Export', desc: 'Alle Größen sauber ausspielen.', power: 40 }
          ]
        : [
            { title: 'Entwurf-Start', desc: 'Struktur & Rohentwurf stehen.', power: 30 },
            { title: 'Feinschliff', desc: 'Details prüfen & finalisieren.', power: 40 }
          ];
    } else if (rarityLevel === 3) {
      ability = isForm
        ? { name: 'Input-Wächter', desc: 'Prüft Pflichtfelder & Fehler-States.' }
        : isVideo
        ? { name: 'Motion-Takt', desc: 'Synchronisiert Schnitt & Sound.' }
        : { name: 'Fokus-Aura', desc: 'Bündelt alle Detail-Anforderungen.' };

      moves = isForm
        ? [
            { title: 'Feld-Architektur', desc: 'Inputs, Labels & Logik bauen.', power: 50 },
            { title: 'Validierungs-Check', desc: 'Absenden & Feedback testen.', power: 60 }
          ]
        : [
            { title: 'Kern-Entwicklung', desc: 'Hauptbaustein komplett aufsetzen.', power: 50 },
            { title: 'Qualitäts-Finish', desc: 'Details & Abnahme sichern.', power: 70 }
          ];
    } else {
      moves = isCatalog
        ? [
            { title: 'Seitenplan & Stil', desc: 'Kapitel & Raster fixieren.', power: 90 },
            { title: 'Seiten-Produktion', desc: 'Artikel, Bilder & Druck-PDF.', power: 140 }
          ]
        : isWebsite
        ? [
            { title: 'Sitemap & UI-System', desc: 'Struktur & Design aufsetzen.', power: 110 },
            { title: 'Build & Go-Live', desc: 'Entwicklung, Test & Launch.', power: 160 }
          ]
        : [
            { title: 'Projekt-Fundament', desc: 'Scope, Aufbau & Design setzen.', power: 90 },
            { title: 'Voll-Umsetzung', desc: 'Ausbau, Check & Übergabe.', power: 130 }
          ];
    }

    var rMeta = RARITIES[rarityLevel];
    var hpBase = rMeta.hpRange[0];
    var hpSpan = rMeta.hpRange[1] - rMeta.hpRange[0];
    var hp = Math.round((hpBase + (seed % (hpSpan + 1))) / 10) * 10;

    return {
      hp: hp,
      summary: summary,
      ability: ability,
      moves: moves.map(function (m, idx) {
        return {
          id: 'm-' + idx,
          title: m.title,
          desc: m.desc,
          power: m.power,
          done: false
        };
      })
    };
  }

  function analyzeTaskInput(title, note, overrideRarity) {
    var cleanTitle = (title || '').trim();
    var lower = cleanTitle.toLowerCase();
    var elementKey = detectElement(lower);
    var autoRarity = detectRarity(lower);
    var rarityLevel = overrideRarity && overrideRarity !== 'auto'
      ? Math.max(1, Math.min(6, parseInt(overrideRarity, 10) || autoRarity))
      : autoRarity;

    var generated = buildCopy(cleanTitle || 'Neue Aufgabe', lower, elementKey, rarityLevel);
    var rMeta = RARITIES[rarityLevel];
    var eMeta = ELEMENTS[elementKey];

    return {
      title: cleanTitle,
      note: (note || '').trim(),
      element: elementKey,
      elementLabel: eMeta.label,
      elementIcon: eMeta.icon,
      weakness: eMeta.weakness,
      resistance: eMeta.resistance,
      rarity: rarityLevel,
      rarityKey: rMeta.key,
      raritySymbol: rMeta.symbol,
      rarityName: rMeta.name,
      stageLabel: rMeta.stage,
      hp: generated.hp,
      summary: generated.summary,
      ability: generated.ability,
      moves: generated.moves
    };
  }

  function createTaskCard(title, note, overrideRarity, imageData, imageFit, palette) {
    var analysis = analyzeTaskInput(title, note, overrideRarity);
    var seed = hashText(title + ':' + Date.now());
    return {
      id: 'task-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      createdAt: Date.now(),
      status: 'open',
      title: analysis.title,
      note: analysis.note,
      element: analysis.element,
      rarity: analysis.rarity,
      rarityVersion: 2,
      hp: analysis.hp,
      summary: analysis.summary,
      ability: analysis.ability,
      moves: analysis.moves,
      folderPath: '',
      deckId: '',
      imageData: imageData || null,
      imageFit: imageFit || 'cover',
      imageZoom: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
      palette: palette || null,
      cosmosOffset: (seed % 734) + 'px ' + ((seed * 3) % 1280) + 'px'
    };
  }

  function createManualTaskCard(opts) {
    opts = opts || {};
    var cleanTitle = (opts.title || '').trim();
    var cleanSummary = (opts.summary || '').trim();
    var elementKey = ELEMENTS[opts.element] ? opts.element : 'grafik';
    var rarityLevel = Math.max(1, Math.min(6, parseInt(opts.rarity, 10) || 1));

    var rawMoves = Array.isArray(opts.moves) ? opts.moves : [];
    var moves = [];
    for (var i = 0; i < rawMoves.length; i++) {
      var m = rawMoves[i];
      if (!m) continue;
      var mTitle = (m.title || '').trim();
      var mDesc = (m.desc || '').trim();
      if (!mTitle && !mDesc) continue;
      var power = Math.max(10, Math.min(500, parseInt(m.power, 10) || 30));
      moves.push({
        id: 'm-' + (moves.length + 1),
        title: mTitle || ('Schritt ' + (moves.length + 1)),
        desc: mDesc,
        power: power,
        done: false
      });
    }

    var sumPower = moves.reduce(function (acc, mv) { return acc + (mv.power || 0); }, 0);
    var hp = moves.length ? Math.max(30, Math.round(sumPower / 10) * 10) : 50;
    var seed = hashText((cleanTitle || 'task') + ':' + Date.now());

    return {
      id: 'task-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      createdAt: Date.now(),
      status: 'open',
      title: cleanTitle,
      note: '',
      element: elementKey,
      rarity: rarityLevel,
      rarityVersion: 2,
      hp: hp,
      summary: cleanSummary,
      ability: null,
      moves: moves,
      folderPath: (opts.folderPath || '').trim(),
      deckId: opts.deckId || '',
      imageData: opts.imageData || null,
      imageFit: opts.imageFit || 'cover',
      imageZoom: typeof opts.imageZoom === 'number' ? opts.imageZoom : 1,
      imageOffsetX: typeof opts.imageOffsetX === 'number' ? opts.imageOffsetX : 0,
      imageOffsetY: typeof opts.imageOffsetY === 'number' ? opts.imageOffsetY : 0,
      palette: opts.palette || null,
      cosmosOffset: (seed % 734) + 'px ' + ((seed * 3) % 1280) + 'px'
    };
  }

  function applyRarityToTask(task, newRarity) {
    var lvl = Math.max(1, Math.min(6, parseInt(newRarity, 10) || 1));
    task.rarity = lvl;
    task.rarityVersion = 2;
    return task;
  }

  global.TaskEngine = {
    ELEMENTS: ELEMENTS,
    RARITIES: RARITIES,
    DEFAULT_SKB_PALETTE: DEFAULT_SKB_PALETTE,
    computePaletteFromPixels: computePaletteFromPixels,
    analyzeTaskInput: analyzeTaskInput,
    createTaskCard: createTaskCard,
    createManualTaskCard: createManualTaskCard,
    applyRarityToTask: applyRarityToTask
  };
})(window);
