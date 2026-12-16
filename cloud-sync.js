/* =========================================================
   Breuer Board · Cloud-Auth & Multi-Device Sync (Supabase)
   ========================================================= */

(function (global) {
  'use strict';

  var SUPABASE_URL = 'https://boarwegcdusrrblcjczc.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_PTKfJ6AdX32fWsm1AbkjAw_EGMLOLUr';
  var EMAIL_DOMAIN = 'breuerboard.local';
  var SELF_ECHO_WINDOW_MS = 1400;
  var PUSH_DEBOUNCE_MS = 650;
  var REALTIME_PULL_DEBOUNCE_MS = 350;

  var client = null;
  var hooks = null;
  var currentUser = null;
  var currentUsername = '';
  var knownDeckIds = {};
  var knownTaskIds = {};
  var pushTimer = null;
  var pullTimer = null;
  var isPushing = false;
  var queuedPush = false;
  var isPulling = false;
  var lastPushTs = 0;
  var lastSyncIso = '';
  var realtimeChannel = null;
  var statusState = {
    mode: 'logged_out', // 'logged_out' | 'ready' | 'syncing' | 'error' | 'offline'
    username: '',
    lastSyncIso: '',
    error: ''
  };

  function emitStatus(patch) {
    if (patch) {
      Object.keys(patch).forEach(function (k) {
        statusState[k] = patch[k];
      });
    }
    if (hooks && typeof hooks.onStatusChange === 'function') {
      try {
        hooks.onStatusChange({
          mode: statusState.mode,
          username: statusState.username,
          lastSyncIso: statusState.lastSyncIso,
          error: statusState.error
        });
      } catch (e) {}
    }
  }

  function normalizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function toInternalEmail(username) {
    var clean = normalizeUsername(username);
    if (!/^[a-z0-9._-]{2,24}$/.test(clean)) {
      throw new Error('Benutzername: 2–24 Zeichen (Buchstaben, Zahlen, Punkt, _ oder -).');
    }
    return clean + '@' + EMAIL_DOMAIN;
  }

  function extractUsername(user, fallback) {
    if (!user) return fallback || '';
    if (user.user_metadata && user.user_metadata.username) {
      return String(user.user_metadata.username);
    }
    if (user.email && user.email.indexOf('@') !== -1) {
      return user.email.split('@')[0];
    }
    return fallback || 'Benutzer';
  }

  function translateError(err) {
    if (!err) return 'Unbekannter Fehler.';
    var msg = String(err.message || err.error_description || err);
    var low = msg.toLowerCase();
    if (low.indexOf('invalid login credentials') !== -1) {
      return 'Benutzername oder Passwort falsch.';
    }
    if (low.indexOf('user already registered') !== -1 || low.indexOf('already been registered') !== -1) {
      return 'Dieser Benutzername existiert bereits. Bitte anmelden.';
    }
    if (low.indexOf('password should be at least') !== -1) {
      return 'Passwort muss mindestens 6 Zeichen lang sein.';
    }
    if (low.indexOf('email not confirmed') !== -1) {
      return 'E-Mail-Bestätigung ist in Supabase noch aktiv (bitte unter Auth → Providers → Email deaktivieren).';
    }
    if (low.indexOf('rate limit') !== -1 || low.indexOf('too many requests') !== -1) {
      return 'Zu viele Versuche in kurzer Zeit. Bitte einen Moment warten.';
    }
    if (low.indexOf('failed to fetch') !== -1 || low.indexOf('network') !== -1) {
      return 'Keine Verbindung zum Sync-Server.';
    }
    return msg;
  }

  function ensureClient() {
    if (client) return client;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      return null;
    }
    client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
    return client;
  }

  function teardownRealtime() {
    if (realtimeChannel && client) {
      try {
        client.removeChannel(realtimeChannel);
      } catch (e) {}
    }
    realtimeChannel = null;
  }

  function setupRealtime(userId) {
    teardownRealtime();
    if (!client || !userId) return;
    realtimeChannel = client
      .channel('breuer-board-sync-' + userId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'decks', filter: 'owner_id=eq.' + userId },
        handleRealtimeChange
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: 'owner_id=eq.' + userId },
        handleRealtimeChange
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles', filter: 'id=eq.' + userId },
        handleRealtimeChange
      )
      .subscribe();
  }

  function handleRealtimeChange() {
    if (!currentUser) return;
    if (Date.now() - lastPushTs < SELF_ECHO_WINDOW_MS) return;
    if (pullTimer) clearTimeout(pullTimer);
    pullTimer = setTimeout(function () {
      pullTimer = null;
      pullFromCloud();
    }, REALTIME_PULL_DEBOUNCE_MS);
  }

  function chunkArray(arr, size) {
    var out = [];
    for (var i = 0; i < arr.length; i += size) {
      out.push(arr.slice(i, i + size));
    }
    return out;
  }

  function mapDeckRowToClient(row) {
    var base = (row && row.data && typeof row.data === 'object') ? Object.assign({}, row.data) : {};
    base.id = row.id;
    base.name = row.name || base.name || 'Deck';
    base.color = row.color || base.color || '#CD1719';
    base.archived = typeof row.archived === 'boolean' ? row.archived : !!base.archived;
    base.is_shared = typeof row.is_shared === 'boolean' ? row.is_shared : !!base.is_shared;
    return base;
  }

  function mapTaskRowToClient(row) {
    var base = (row && row.data && typeof row.data === 'object') ? Object.assign({}, row.data) : {};
    base.id = row.id;
    base.deckId = typeof row.deck_id === 'string' ? row.deck_id : (base.deckId || '');
    base.status = row.status || base.status || 'open';
    return base;
  }

  function pullFromCloud() {
    if (!client || !currentUser || isPulling) return Promise.resolve(false);
    isPulling = true;
    emitStatus({ mode: 'syncing', error: '' });
    var uid = currentUser.id;

    return Promise.all([
      client.from('profiles').select('*').eq('id', uid).maybeSingle(),
      client.from('decks').select('*').eq('owner_id', uid).order('position', { ascending: true }),
      client.from('tasks').select('*').eq('owner_id', uid).order('position', { ascending: true })
    ]).then(function (results) {
      var profRes = results[0];
      var decksRes = results[1];
      var tasksRes = results[2];

      if (profRes.error) throw profRes.error;
      if (decksRes.error) throw decksRes.error;
      if (tasksRes.error) throw tasksRes.error;

      var profileRow = profRes.data || null;
      var deckRows = Array.isArray(decksRes.data) ? decksRes.data : [];
      var taskRows = Array.isArray(tasksRes.data) ? tasksRes.data : [];

      knownDeckIds = {};
      deckRows.forEach(function (r) { knownDeckIds[r.id] = true; });
      knownTaskIds = {};
      taskRows.forEach(function (r) { knownTaskIds[r.id] = true; });

      // Neues Cloud-Konto: lokale Daten einmalig automatisch hochladen
      if (!profileRow && deckRows.length === 0 && taskRows.length === 0) {
        isPulling = false;
        return pushToCloud(true);
      }

      if (deckRows.length === 0 && taskRows.length === 0) {
        var localSnap = hooks && hooks.getSnapshot ? hooks.getSnapshot() : null;
        var hasLocalData = localSnap && ((localSnap.decks && localSnap.decks.length > 0) || (localSnap.tasks && localSnap.tasks.length > 0));
        if (hasLocalData && profileRow && (!profileRow.ui_prefs || !profileRow.ui_prefs.initializedCloud)) {
          isPulling = false;
          return pushToCloud(true);
        }
      }

      if (profileRow && profileRow.username) {
        currentUsername = profileRow.username;
      }

      if (hooks && typeof hooks.applySnapshot === 'function') {
        var uiPrefs = (profileRow && profileRow.ui_prefs && typeof profileRow.ui_prefs === 'object')
          ? profileRow.ui_prefs
          : {};
        var accountData = (profileRow && profileRow.progression && typeof profileRow.progression === 'object' && Object.keys(profileRow.progression).length > 0)
          ? Object.assign({}, profileRow.progression)
          : null;
        if (accountData) {
          if (profileRow.display_name && !accountData.name) accountData.name = profileRow.display_name;
          if (profileRow.avatar && !accountData.avatar) accountData.avatar = profileRow.avatar;
        }
        hooks.applySnapshot({
          decks: deckRows.map(mapDeckRowToClient),
          tasks: taskRows.map(mapTaskRowToClient),
          account: accountData,
          uiPrefs: uiPrefs,
          username: currentUsername
        });
      }

      lastSyncIso = new Date().toISOString();
      isPulling = false;
      emitStatus({
        mode: 'ready',
        username: currentUsername,
        lastSyncIso: lastSyncIso,
        error: ''
      });
      return true;
    }).catch(function (err) {
      isPulling = false;
      emitStatus({
        mode: 'error',
        username: currentUsername,
        error: translateError(err)
      });
      return false;
    });
  }

  function pushToCloud(forceImmediate) {
    if (!client || !currentUser || !hooks || typeof hooks.getSnapshot !== 'function') {
      return Promise.resolve(false);
    }
    if (isPushing) {
      queuedPush = true;
      return Promise.resolve(false);
    }
    isPushing = true;
    queuedPush = false;
    lastPushTs = Date.now();
    if (!forceImmediate) {
      emitStatus({ mode: 'syncing', error: '' });
    } else {
      emitStatus({ mode: 'syncing', error: '' });
    }

    var uid = currentUser.id;
    var snap = hooks.getSnapshot() || {};
    var nowIso = new Date().toISOString();
    var decks = Array.isArray(snap.decks) ? snap.decks : [];
    var tasks = Array.isArray(snap.tasks) ? snap.tasks : [];
    var account = snap.account && typeof snap.account === 'object' ? snap.account : {};
    var uiPrefs = Object.assign({}, snap.uiPrefs || {}, { initializedCloud: true });

    var uname = currentUsername || extractUsername(currentUser, 'Benutzer');
    var profilePayload = {
      id: uid,
      username: uname,
      display_name: account.name || uname || 'Trainer',
      avatar: account.avatar || '🔴',
      progression: account,
      ui_prefs: uiPrefs,
      updated_at: nowIso
    };

    var deckRows = decks.map(function (d, idx) {
      return {
        id: String(d.id),
        owner_id: uid,
        name: String(d.name || 'Deck'),
        color: String(d.color || '#CD1719'),
        position: idx,
        is_shared: !!d.is_shared,
        archived: !!d.archived,
        data: d,
        updated_at: nowIso
      };
    });

    var taskRows = tasks.map(function (t, idx) {
      return {
        id: String(t.id),
        owner_id: uid,
        deck_id: String(t.deckId || ''),
        status: String(t.status || 'open'),
        position: idx,
        data: t,
        updated_at: nowIso
      };
    });

    var currentDeckMap = {};
    deckRows.forEach(function (r) { currentDeckMap[r.id] = true; });
    var removedDeckIds = Object.keys(knownDeckIds).filter(function (id) { return !currentDeckMap[id]; });

    var currentTaskMap = {};
    taskRows.forEach(function (r) { currentTaskMap[r.id] = true; });
    var removedTaskIds = Object.keys(knownTaskIds).filter(function (id) { return !currentTaskMap[id]; });

    var ops = [
      client.from('profiles').upsert(profilePayload, { onConflict: 'id' })
    ];

    chunkArray(deckRows, 50).forEach(function (batch) {
      ops.push(client.from('decks').upsert(batch, { onConflict: 'owner_id,id' }));
    });
    if (removedDeckIds.length > 0) {
      chunkArray(removedDeckIds, 50).forEach(function (batch) {
        ops.push(client.from('decks').delete().eq('owner_id', uid).in('id', batch));
      });
    }

    chunkArray(taskRows, 25).forEach(function (batch) {
      ops.push(client.from('tasks').upsert(batch, { onConflict: 'owner_id,id' }));
    });
    if (removedTaskIds.length > 0) {
      chunkArray(removedTaskIds, 50).forEach(function (batch) {
        ops.push(client.from('tasks').delete().eq('owner_id', uid).in('id', batch));
      });
    }

    return Promise.all(ops).then(function (results) {
      for (var i = 0; i < results.length; i++) {
        if (results[i] && results[i].error) throw results[i].error;
      }
      knownDeckIds = currentDeckMap;
      knownTaskIds = currentTaskMap;
      lastPushTs = Date.now();
      lastSyncIso = new Date().toISOString();
      isPushing = false;
      emitStatus({
        mode: 'ready',
        username: uname,
        lastSyncIso: lastSyncIso,
        error: ''
      });
      if (queuedPush) {
        queuedPush = false;
        schedulePush();
      }
      return true;
    }).catch(function (err) {
      isPushing = false;
      queuedPush = false;
      emitStatus({
        mode: 'error',
        username: uname,
        error: translateError(err)
      });
      return false;
    });
  }

  function schedulePush() {
    if (!client || !currentUser) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushTimer = null;
      pushToCloud(false);
    }, PUSH_DEBOUNCE_MS);
  }

  function onSessionReady(session) {
    if (!session || !session.user) {
      currentUser = null;
      currentUsername = '';
      knownDeckIds = {};
      knownTaskIds = {};
      teardownRealtime();
      emitStatus({
        mode: 'logged_out',
        username: '',
        lastSyncIso: '',
        error: ''
      });
      return Promise.resolve(false);
    }
    currentUser = session.user;
    currentUsername = extractUsername(session.user, '');
    setupRealtime(currentUser.id);
    return pullFromCloud();
  }

  function signIn(username, password) {
    var sb = ensureClient();
    if (!sb) {
      return Promise.reject(new Error('Sync-Client konnte nicht geladen werden (offline?).'));
    }
    var email;
    try {
      email = toInternalEmail(username);
    } catch (e) {
      return Promise.reject(e);
    }
    if (!password || String(password).length < 6) {
      return Promise.reject(new Error('Passwort muss mindestens 6 Zeichen lang sein.'));
    }
    emitStatus({ mode: 'syncing', error: '' });
    return sb.auth.signInWithPassword({
      email: email,
      password: String(password)
    }).then(function (res) {
      if (res.error) throw new Error(translateError(res.error));
      if (!res.data || !res.data.session) {
        throw new Error('Keine aktive Session erhalten.');
      }
      return onSessionReady(res.data.session).then(function () {
        return { username: extractUsername(res.data.user, normalizeUsername(username)) };
      });
    }).catch(function (err) {
      var msg = translateError(err);
      emitStatus({ mode: currentUser ? 'error' : 'logged_out', error: msg });
      throw new Error(msg);
    });
  }

  function signUp(username, password) {
    var sb = ensureClient();
    if (!sb) {
      return Promise.reject(new Error('Sync-Client konnte nicht geladen werden (offline?).'));
    }
    var cleanName = normalizeUsername(username);
    var email;
    try {
      email = toInternalEmail(cleanName);
    } catch (e) {
      return Promise.reject(e);
    }
    if (!password || String(password).length < 6) {
      return Promise.reject(new Error('Passwort muss mindestens 6 Zeichen lang sein.'));
    }
    emitStatus({ mode: 'syncing', error: '' });
    return sb.auth.signUp({
      email: email,
      password: String(password),
      options: {
        data: { username: cleanName }
      }
    }).then(function (res) {
      if (res.error) throw new Error(translateError(res.error));
      if (res.data && res.data.user && !res.data.session) {
        throw new Error('Account erstellt – aber in Supabase ist noch „Confirm email“ aktiv. Bitte dort einmalig ausschalten.');
      }
      if (!res.data || !res.data.session) {
        throw new Error('Account erstellt, bitte jetzt anmelden.');
      }
      return onSessionReady(res.data.session).then(function () {
        return { username: cleanName };
      });
    }).catch(function (err) {
      var msg = translateError(err);
      emitStatus({ mode: currentUser ? 'error' : 'logged_out', error: msg });
      throw new Error(msg);
    });
  }

  function signOut() {
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    if (pullTimer) {
      clearTimeout(pullTimer);
      pullTimer = null;
    }
    var sb = ensureClient();
    teardownRealtime();
    currentUser = null;
    currentUsername = '';
    knownDeckIds = {};
    knownTaskIds = {};
    emitStatus({
      mode: 'logged_out',
      username: '',
      lastSyncIso: '',
      error: ''
    });
    if (!sb) return Promise.resolve();
    return sb.auth.signOut().catch(function () {});
  }

  function init(userHooks) {
    hooks = userHooks || {};
    var sb = ensureClient();
    if (!sb) {
      emitStatus({ mode: 'offline', username: '', lastSyncIso: '', error: 'Offline-Modus' });
      return Promise.resolve(false);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && currentUser && !isPushing) {
        pullFromCloud();
      }
    });

    return sb.auth.getSession().then(function (res) {
      if (res && res.data && res.data.session) {
        return onSessionReady(res.data.session);
      }
      emitStatus({ mode: 'logged_out', username: '', lastSyncIso: '', error: '' });
      return false;
    }).catch(function () {
      emitStatus({ mode: 'logged_out', username: '', lastSyncIso: '', error: '' });
      return false;
    });
  }

  global.BreuerCloud = {
    init: init,
    signIn: signIn,
    signUp: signUp,
    signOut: signOut,
    pullFromCloud: pullFromCloud,
    pushToCloud: function () { return pushToCloud(true); },
    schedulePush: schedulePush,
    getStatus: function () {
      return {
        mode: statusState.mode,
        username: statusState.username,
        lastSyncIso: statusState.lastSyncIso,
        error: statusState.error,
        isLoggedIn: !!currentUser
      };
    }
  };
})(window);
