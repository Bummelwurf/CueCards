/* =========================================================
   CueCards · Profil-, Level-, Statistik- & Item-System
   100 % file://-kompatibel (localStorage Persistenz)
   ========================================================= */

(function (global) {
  'use strict';

  var ACCOUNT_STORAGE_KEY = 'poketask_account_v1';

  var AVATARS = ['🔴', '⚡', '🌿', '🔥', '💧', '👑', '✦'];

  var ITEM_CATALOG = {
    rare_candy: {
      type: 'rare_candy',
      name: 'Sonderbonbon',
      icon: '🍬',
      accent: '#0ea5e9',
      target: 'task',
      subtitle: 'Rarity +2 Upgrade',
      desc: 'Wertet eine offene Aufgaben-Karte sofort um +2 Seltenheitsstufen auf (bis Secret Rare Gold).'
    },
    amulet_coin: {
      type: 'amulet_coin',
      name: 'Münzamulett',
      icon: '🪙',
      accent: '#f59e0b',
      target: 'task',
      subtitle: '2× XP Boost',
      desc: 'Heftet einen 2× XP-Bonus an eine offene Aufgabe für den nächsten Abschluss.'
    },
    escape_rope: {
      type: 'escape_rope',
      name: 'Fluchtseil',
      icon: '🪢',
      accent: '#8b5cf6',
      target: 'instant',
      subtitle: 'Zufalls-Zieher',
      desc: 'Zieht sofort eine schnelle offene Aufgabe aus deinem Deck groß in die Mitte.'
    },
    potion: {
      type: 'potion',
      name: 'Trank',
      icon: '🧪',
      accent: '#10b981',
      target: 'instant',
      subtitle: 'Streak-Schutz',
      desc: 'Aktiviert einen Schild für deinen Account, damit dein Tages-Streak nicht reißt.'
    }
  };

  var ENERGY_CATALOG = {
    water_energy: {
      type: 'water_energy',
      kind: 'energy',
      name: 'Wasser-Energie',
      icon: '💧',
      accent: '#0ea5e9',
      subtitle: 'Kastell Klassik · +100% Trinken',
      desc: 'Füllt deinen Trink-Balken wieder auf 100 % und schenkt +15 XP.'
    }
  };

  var HYDRATION_DRAIN_MS = 90 * 60 * 1000;

  function todayStr(dateObj) {
    var d = dateObj || new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function diffDays(fromStr, toStr) {
    if (!fromStr || !toStr) return 0;
    var a = Date.parse(fromStr + 'T00:00:00');
    var b = Date.parse(toStr + 'T00:00:00');
    if (isNaN(a) || isNaN(b)) return 0;
    return Math.round((b - a) / 86400000);
  }

  function getRankForLevel(level) {
    if (level >= 15) return 'CueCards-Champion';
    if (level >= 10) return 'Holo-Meister';
    if (level >= 6) return 'Deck-Taktiker';
    if (level >= 3) return 'Karten-Sammler';
    return 'Starter';
  }

  function isImageAvatar(val) {
    if (typeof val !== 'string') return false;
    var s = val.trim();
    return s.indexOf('data:image/') === 0 || /^https?:\/\//i.test(s);
  }

  function isValidHexColor(val) {
    return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
  }

  function clampNumber(val, min, max, fallback) {
    var n = Number(val);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function pruneCompletedHistory(history) {
    var out = {};
    if (!history || typeof history !== 'object') return out;
    var today = todayStr();
    Object.keys(history).forEach(function (dateKey) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      var ageDays = diffDays(dateKey, today);
      if (ageDays >= -1 && ageDays <= 90) {
        var entry = history[dateKey];
        if (entry && typeof entry === 'object') {
          out[dateKey] = {
            count: Math.max(0, Math.round(Number(entry.count) || 0)),
            effort: Math.max(0, Math.round(Number(entry.effort) || 0)),
            xp: Math.max(0, Math.round(Number(entry.xp) || 0))
          };
        }
      }
    });
    return out;
  }

  function getLevelInfo(xp) {
    var totalXp = Math.max(0, Math.floor(Number(xp) || 0));
    var level = 1;
    var remaining = totalXp;
    var xpForNext = 100;

    while (remaining >= xpForNext) {
      remaining -= xpForNext;
      level += 1;
      xpForNext = 100 + (level - 1) * 50;
    }

    var pct = Math.min(100, Math.max(0, Math.round((remaining / xpForNext) * 100)));
    return {
      level: level,
      rank: getRankForLevel(level),
      xpInLevel: remaining,
      xpForNext: xpForNext,
      pct: pct,
      totalXp: totalXp
    };
  }

  function makeItemInstance(type) {
    return {
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: type
    };
  }

  function rollRandomItem() {
    var keys = Object.keys(ITEM_CATALOG);
    var picked = keys[Math.floor(Math.random() * keys.length)];
    return makeItemInstance(picked);
  }

  function makeEnergyInstance(type) {
    return {
      id: 'energy_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      kind: 'energy',
      type: type || 'water_energy'
    };
  }

  function createDefaultAccount() {
    var today = todayStr();
    return {
      name: 'Profil',
      avatar: '🔴',
      avatarZoom: 1,
      avatarOffsetX: 0,
      avatarOffsetY: 0,
      role: '',
      bio: '',
      accentColor: '#CD1719',
      xp: 0,
      totalCompleted: 0,
      streak: 1,
      bestStreak: 1,
      lastActiveDate: today,
      claimedDailyPackDate: today,
      streakShield: false,
      packsAvailable: 1,
      hydration: 100,
      lastHydrationTs: Date.now(),
      bottlesDate: today,
      dailyWaterDate: today,
      bottlesDrunk: [false, false, false],
      completedHistory: {},
      inventory: [
        makeItemInstance('rare_candy'),
        makeItemInstance('amulet_coin'),
        makeItemInstance('escape_rope'),
        makeItemInstance('potion')
      ],
      energyInventory: [
        makeEnergyInstance('water_energy'),
        makeEnergyInstance('water_energy')
      ]
    };
  }

  function saveAccount(account, silent) {
    try {
      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
      if (!silent && typeof global.dispatchEvent === 'function' && typeof global.CustomEvent === 'function') {
        global.dispatchEvent(new global.CustomEvent('breuer:progression-changed'));
      }
    } catch (e) {
      // Storage voll ignorieren
    }
  }

  function loadAccount() {
    var account = null;
    try {
      var raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          account = parsed;
        }
      }
    } catch (e) {
      account = null;
    }

    if (!account) {
      account = createDefaultAccount();
      saveAccount(account);
      return account;
    }

    // Felder absichern
    if (typeof account.name !== 'string' || !account.name.trim()) account.name = 'Profil';
    if (!isImageAvatar(account.avatar) && AVATARS.indexOf(account.avatar) === -1) account.avatar = AVATARS[0];
    account.avatarZoom = clampNumber(account.avatarZoom, 1, 3, 1);
    account.avatarOffsetX = clampNumber(account.avatarOffsetX, -50, 50, 0);
    account.avatarOffsetY = clampNumber(account.avatarOffsetY, -50, 50, 0);
    if (typeof account.role !== 'string') account.role = '';
    account.role = account.role.slice(0, 40);
    if (typeof account.bio !== 'string') account.bio = '';
    account.bio = account.bio.slice(0, 140);
    if (!isValidHexColor(account.accentColor)) account.accentColor = '#CD1719';
    if (typeof account.xp !== 'number' || account.xp < 0) account.xp = 0;
    if (typeof account.totalCompleted !== 'number' || account.totalCompleted < 0) account.totalCompleted = 0;
    if (typeof account.streak !== 'number' || account.streak < 1) account.streak = 1;
    if (typeof account.bestStreak !== 'number' || account.bestStreak < account.streak) {
      account.bestStreak = Math.max(1, account.streak);
    }
    account.completedHistory = pruneCompletedHistory(account.completedHistory);
    if (typeof account.streakShield !== 'boolean') account.streakShield = false;
    if (typeof account.packsAvailable !== 'number' || account.packsAvailable < 0) account.packsAvailable = 0;
    if (!Array.isArray(account.inventory)) account.inventory = [];
    if (typeof account.hydration !== 'number' || isNaN(account.hydration)) account.hydration = 100;
    if (typeof account.lastHydrationTs !== 'number' || isNaN(account.lastHydrationTs)) account.lastHydrationTs = Date.now();
    var today = todayStr();
    if (!Array.isArray(account.energyInventory)) {
      account.energyInventory = [
        makeEnergyInstance('water_energy'),
        makeEnergyInstance('water_energy')
      ];
      account.dailyWaterDate = today;
    } else if (account.energyInventory.length > 2) {
      account.energyInventory = account.energyInventory.slice(0, 2);
    }

    if (account.dailyWaterDate !== today) {
      while (account.energyInventory.length < 2) {
        account.energyInventory.push(makeEnergyInstance('water_energy'));
      }
      account.dailyWaterDate = today;
    }

    // Tages-Streak, Tages-Flaschen & taegliches Booster-Pack pruefen
    if (!Array.isArray(account.bottlesDrunk) || account.bottlesDrunk.length !== 3 || account.bottlesDate !== today) {
      account.bottlesDrunk = [false, false, false];
      account.bottlesDate = today;
    }
    if (account.claimedDailyPackDate !== today) {
      account.packsAvailable = (account.packsAvailable || 0) + 1;
      account.claimedDailyPackDate = today;
    }
    if (!account.lastActiveDate) {
      account.lastActiveDate = today;
    } else {
      var gap = diffDays(account.lastActiveDate, today);
      if (gap === 1) {
        account.streak += 1;
        account.bestStreak = Math.max(account.bestStreak || 1, account.streak);
        account.lastActiveDate = today;
      } else if (gap > 1) {
        if (account.streakShield) {
          account.streakShield = false;
        } else {
          account.streak = 1;
        }
        account.lastActiveDate = today;
      }
    }

    saveAccount(account);
    return account;
  }

  function getCurrentHydration(account) {
    if (!account) return 100;
    var base = typeof account.hydration === 'number' ? account.hydration : 100;
    var ts = typeof account.lastHydrationTs === 'number' ? account.lastHydrationTs : Date.now();
    var elapsed = Math.max(0, Date.now() - ts);
    var drain = (elapsed / HYDRATION_DRAIN_MS) * 100;
    return Math.max(0, Math.min(100, Math.round(base - drain)));
  }

  function playWaterEnergy(account, energyId) {
    if (!account || !Array.isArray(account.energyInventory) || account.energyInventory.length === 0) {
      return null;
    }
    var removed = false;
    account.energyInventory = account.energyInventory.filter(function (en) {
      if (!removed && (!energyId || en.id === energyId)) {
        removed = true;
        return false;
      }
      return true;
    });
    if (!removed) return null;

    account.hydration = 100;
    account.lastHydrationTs = Date.now();
    return awardXp(account, 15);
  }

  function markBottleEmpty(account, idx) {
    if (!account) return null;
    var today = todayStr();
    if (!Array.isArray(account.bottlesDrunk) || account.bottlesDrunk.length !== 3 || account.bottlesDate !== today) {
      account.bottlesDrunk = [false, false, false];
      account.bottlesDate = today;
    }
    if (idx < 0 || idx > 2 || account.bottlesDrunk[idx]) return null;

    account.bottlesDrunk[idx] = true;
    var doneCount = account.bottlesDrunk.filter(Boolean).length;
    var curHydration = getCurrentHydration(account);
    var nextHydration = doneCount === 3 ? 100 : Math.min(100, curHydration + 35);
    account.hydration = nextHydration;
    account.lastHydrationTs = Date.now();

    var xpGain = doneCount === 3 ? 40 : 25;
    if (!Array.isArray(account.energyInventory)) account.energyInventory = [];
    var gainedCard = makeEnergyInstance('water_energy');
    account.energyInventory.push(gainedCard);

    var xpResult = awardXp(account, xpGain);
    return {
      xpResult: xpResult,
      xpGain: xpGain,
      newHydration: nextHydration,
      doneCount: doneCount,
      gainedCard: gainedCard
    };
  }

  function openBoosterPack(account) {
    if (!account || (account.packsAvailable || 0) <= 0) return [];
    account.packsAvailable -= 1;

    var pulled = [];
    var usedTypes = {};
    for (var i = 0; i < 2; i++) {
      var candidate = rollRandomItem();
      if (usedTypes[candidate.type]) {
        candidate = rollRandomItem();
      }
      candidate.kind = 'item';
      usedTypes[candidate.type] = true;
      pulled.push(candidate);
      account.inventory.push(candidate);
    }

    var waterCard = makeEnergyInstance('water_energy');
    pulled.push(waterCard);
    if (!Array.isArray(account.energyInventory)) account.energyInventory = [];
    account.energyInventory.push(waterCard);

    saveAccount(account);
    return pulled;
  }

  function ensureDailyWaterRefill(account) {
    if (!account) return false;
    var today = todayStr();
    if (account.dailyWaterDate === today) return false;
    if (!Array.isArray(account.energyInventory)) account.energyInventory = [];
    var changed = false;
    while (account.energyInventory.length < 2) {
      account.energyInventory.push(makeEnergyInstance('water_energy'));
      changed = true;
    }
    account.dailyWaterDate = today;
    saveAccount(account);
    return changed;
  }

  function awardXp(account, amount) {
    var gain = Math.max(0, Math.round(Number(amount) || 0));
    var oldInfo = getLevelInfo(account.xp);
    account.xp += gain;
    var newInfo = getLevelInfo(account.xp);
    var leveledUp = newInfo.level > oldInfo.level;
    if (leveledUp) {
      account.packsAvailable = (account.packsAvailable || 0) + (newInfo.level - oldInfo.level);
    }
    saveAccount(account);
    return {
      leveledUp: leveledUp,
      oldLevel: oldInfo.level,
      newLevel: newInfo.level,
      xpGained: gain
    };
  }

  function compressAvatarFile(file, opts) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('Keine Bilddatei ausgewählt.'));
        return;
      }
      var options = opts || {};
      var size = clampNumber(options.size, 64, 512, 256);
      var quality = clampNumber(options.quality, 0.4, 0.95, 0.82);

      var reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('Bilddatei konnte nicht gelesen werden.'));
      };
      reader.onload = function (ev) {
        var img = new Image();
        img.onerror = function () {
          reject(new Error('Ungültiges Bildformat.'));
        };
        img.onload = function () {
          try {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas nicht verfügbar.'));
              return;
            }
            var sw = img.naturalWidth || img.width || size;
            var sh = img.naturalHeight || img.height || size;
            var side = Math.min(sw, sh);
            var sx = Math.max(0, Math.round((sw - side) / 2));
            var sy = Math.max(0, Math.round((sh - side) / 2));

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, size, size);
            ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

            var dataUrl = '';
            try {
              dataUrl = canvas.toDataURL('image/webp', quality);
            } catch (e) {}
            if (!dataUrl || dataUrl.indexOf('data:image/webp') !== 0) {
              dataUrl = canvas.toDataURL('image/jpeg', quality);
            }
            resolve(dataUrl);
          } catch (err) {
            reject(err);
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function updateProfile(account, patch) {
    if (!account || typeof account !== 'object') return account;
    var p = patch && typeof patch === 'object' ? patch : {};
    if (typeof p.name === 'string') {
      var trimmedName = p.name.trim().slice(0, 32);
      if (trimmedName) account.name = trimmedName;
    }
    if (typeof p.role === 'string') {
      account.role = p.role.trim().slice(0, 40);
    }
    if (typeof p.bio === 'string') {
      account.bio = p.bio.trim().slice(0, 140);
    }
    if (typeof p.accentColor === 'string' && isValidHexColor(p.accentColor)) {
      account.accentColor = p.accentColor.trim();
    }
    if (typeof p.avatar === 'string') {
      if (isImageAvatar(p.avatar) || AVATARS.indexOf(p.avatar) !== -1) {
        account.avatar = p.avatar;
      }
    }
    if (p.avatarZoom !== undefined) {
      account.avatarZoom = clampNumber(p.avatarZoom, 1, 3, 1);
    }
    if (p.avatarOffsetX !== undefined) {
      account.avatarOffsetX = clampNumber(p.avatarOffsetX, -50, 50, 0);
    }
    if (p.avatarOffsetY !== undefined) {
      account.avatarOffsetY = clampNumber(p.avatarOffsetY, -50, 50, 0);
    }
    saveAccount(account);
    return account;
  }

  function recordTaskCompletion(account, task, xpGain) {
    if (!account || typeof account !== 'object') return account;
    var today = todayStr();
    var history = pruneCompletedHistory(account.completedHistory);
    var cur = history[today] || { count: 0, effort: 0, xp: 0 };
    var effortVal = (task && typeof task.rarity === 'number') ? Math.max(1, Math.min(6, Math.round(task.rarity))) : 1;
    var xpVal = Math.max(0, Math.round(Number(xpGain) || 0));

    cur.count += 1;
    cur.effort += effortVal;
    cur.xp += xpVal;
    history[today] = cur;
    account.completedHistory = history;
    saveAccount(account);
    return account;
  }

  function computeStats(tasks, decks, account) {
    var list = Array.isArray(tasks) ? tasks : [];
    var deckList = Array.isArray(decks) ? decks : [];
    var acc = account && typeof account === 'object' ? account : createDefaultAccount();

    var today = todayStr();
    var totalTasks = list.length;
    var openTasks = 0;
    var doneTasks = 0;
    var effortDoneTotal = 0;
    var effortOpenTotal = 0;
    var overdueCount = 0;
    var dueTodayCount = 0;
    var byCategory = { grafik: 0, web: 0, print: 0, orga: 0 };

    list.forEach(function (t) {
      if (!t || typeof t !== 'object') return;
      var effort = (typeof t.rarity === 'number' && !isNaN(t.rarity)) ? Math.max(1, Math.min(6, Math.round(t.rarity))) : 1;
      var cat = String(t.element || 'orga').toLowerCase();
      if (cat === 'kampagne') cat = 'grafik';
      if (byCategory[cat] !== undefined) byCategory[cat] += 1;

      if (t.status === 'done') {
        doneTasks += 1;
        effortDoneTotal += effort;
      } else {
        openTasks += 1;
        effortOpenTotal += effort;
        if (t.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)) {
          if (t.dueDate < today) overdueCount += 1;
          else if (t.dueDate === today) dueTodayCount += 1;
        }
      }
    });

    var activeDecks = 0;
    var archivedDecks = 0;
    deckList.forEach(function (d) {
      if (!d || typeof d !== 'object') return;
      if (d.archived) archivedDecks += 1;
      else activeDecks += 1;
    });

    var history = pruneCompletedHistory(acc.completedHistory);
    var dayNames = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    var last7Days = [];
    var doneThisWeek = 0;
    var now = new Date();
    for (var offset = 6; offset >= 0; offset--) {
      var dObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      var dKey = todayStr(dObj);
      var entry = history[dKey];
      var cnt = entry ? (entry.count || 0) : 0;
      doneThisWeek += cnt;
      last7Days.push({
        date: dKey,
        label: dayNames[dObj.getDay()],
        count: cnt,
        isToday: offset === 0
      });
    }

    var doneToday = history[today] ? (history[today].count || 0) : 0;
    var completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    var lvl = getLevelInfo(acc.xp);
    var bottlesDoneToday = Array.isArray(acc.bottlesDrunk) && acc.bottlesDate === today
      ? acc.bottlesDrunk.filter(Boolean).length
      : 0;

    return {
      totalTasks: totalTasks,
      openTasks: openTasks,
      doneTasks: doneTasks,
      completionRate: completionRate,
      activeDecks: activeDecks,
      archivedDecks: archivedDecks,
      doneToday: doneToday,
      doneThisWeek: doneThisWeek,
      effortDoneTotal: effortDoneTotal,
      effortOpenTotal: effortOpenTotal,
      overdueCount: overdueCount,
      dueTodayCount: dueTodayCount,
      byCategory: byCategory,
      last7Days: last7Days,
      streak: acc.streak || 1,
      bestStreak: Math.max(acc.bestStreak || 1, acc.streak || 1),
      level: lvl.level,
      rank: lvl.rank,
      xp: lvl.totalXp,
      xpInLevel: lvl.xpInLevel,
      xpForNext: lvl.xpForNext,
      xpPct: lvl.pct,
      hydration: getCurrentHydration(acc),
      bottlesDoneToday: bottlesDoneToday
    };
  }

  function resetLocalAccount(silent) {
    var fresh = createDefaultAccount();
    saveAccount(fresh, !!silent);
    return fresh;
  }

  global.PoketaskProgression = {
    AVATARS: AVATARS,
    ITEM_CATALOG: ITEM_CATALOG,
    ENERGY_CATALOG: ENERGY_CATALOG,
    isImageAvatar: isImageAvatar,
    compressAvatarFile: compressAvatarFile,
    updateProfile: updateProfile,
    recordTaskCompletion: recordTaskCompletion,
    computeStats: computeStats,
    resetLocalAccount: resetLocalAccount,
    getLevelInfo: getLevelInfo,
    createDefaultAccount: createDefaultAccount,
    loadAccount: loadAccount,
    saveAccount: saveAccount,
    awardXp: awardXp,
    rollRandomItem: rollRandomItem,
    getCurrentHydration: getCurrentHydration,
    playWaterEnergy: playWaterEnergy,
    markBottleEmpty: markBottleEmpty,
    ensureDailyWaterRefill: ensureDailyWaterRefill,
    openBoosterPack: openBoosterPack
  };
  global.CueCardsProfile = global.PoketaskProgression;
})(window);
