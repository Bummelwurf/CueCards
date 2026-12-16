/* =========================================================
   PokéTask · Account-, Level- & TCG Item-System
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
    if (level >= 15) return 'SKB-Champion';
    if (level >= 10) return 'Holo-Meister';
    if (level >= 6) return 'Deck-Taktiker';
    if (level >= 3) return 'Karten-Sammler';
    return 'Anfänger';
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
      name: 'Trainer',
      avatar: '🔴',
      xp: 0,
      totalCompleted: 0,
      streak: 1,
      lastActiveDate: today,
      claimedDailyPackDate: today,
      streakShield: false,
      packsAvailable: 1,
      hydration: 100,
      lastHydrationTs: Date.now(),
      bottlesDate: today,
      dailyWaterDate: today,
      bottlesDrunk: [false, false, false],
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

  function saveAccount(account) {
    try {
      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
      if (typeof global.dispatchEvent === 'function' && typeof global.CustomEvent === 'function') {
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
    if (typeof account.name !== 'string' || !account.name.trim()) account.name = 'Trainer';
    if (AVATARS.indexOf(account.avatar) === -1) account.avatar = AVATARS[0];
    if (typeof account.xp !== 'number' || account.xp < 0) account.xp = 0;
    if (typeof account.totalCompleted !== 'number' || account.totalCompleted < 0) account.totalCompleted = 0;
    if (typeof account.streak !== 'number' || account.streak < 1) account.streak = 1;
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

  global.PoketaskProgression = {
    AVATARS: AVATARS,
    ITEM_CATALOG: ITEM_CATALOG,
    ENERGY_CATALOG: ENERGY_CATALOG,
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
})(window);
