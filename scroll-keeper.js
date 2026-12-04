/*!
 * scroll-keeper v0.1.0
 * Never lose your place. Remembers the scroll position of each page
 * and restores it when you come back. Zero dependencies.
 * https://github.com/D1YAK0/scroll-keeper
 * MIT License
 */
(function (global) {
  'use strict';

  var VERSION = '0.1.0';
  var PREFIX = 'scroll-keeper:';
  var DAY = 24 * 60 * 60 * 1000;

  var defaults = {
    key: null,        // custom storage key suffix; default: pathname + search
    delay: 150,       // ms to wait before restoring (lets the layout settle)
    smooth: false,    // smooth-scroll to the saved position
    maxAge: 7 * DAY,  // ignore saved positions older than this (null = forever)
    threshold: 40,    // positions below this many px are not saved (top = fresh start)
    throttle: 200,    // ms between saves while scrolling
    restore: true,    // restore the saved position on init
    track: true       // keep saving while scrolling
  };

  var state = {
    options: null,
    active: false,
    timer: null,            // throttle timer for saves while scrolling
    restoreTimer: null,     // pending restore after init
    recheckTimer: null,     // second restore attempt after the layout settles
    restoring: false,       // true from restore() until the recheck is done
    lastRestoreY: 0,        // where the last restore put the page
    prevScrollRestoration: 'auto',
    memory: {}
  };

  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (!src) continue;
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
      }
    }
    return target;
  }

  function storageKey() {
    var suffix = state.options.key || (window.location.pathname + window.location.search);
    return PREFIX + suffix;
  }

  var useMemory = false;

  function write(key, value) {
    if (!useMemory) {
      try { window.localStorage.setItem(key, value); return; }
      catch (e) { useMemory = true; }
    }
    state.memory[key] = value;
  }

  function read(key) {
    if (!useMemory) {
      try { return window.localStorage.getItem(key); }
      catch (e) { useMemory = true; }
    }
    return Object.prototype.hasOwnProperty.call(state.memory, key) ? state.memory[key] : null;
  }

  function remove(key) {
    if (!useMemory) {
      try { window.localStorage.removeItem(key); return; }
      catch (e) { useMemory = true; }
    }
    delete state.memory[key];
  }

  function keys() {
    var out = [];
    if (!useMemory) {
      try {
        for (var i = 0; i < window.localStorage.length; i++) {
          var k = window.localStorage.key(i);
          if (k && k.indexOf(PREFIX) === 0) out.push(k);
        }
        return out;
      } catch (e) { useMemory = true; }
    }
    for (var k2 in state.memory) {
      if (k2.indexOf(PREFIX) === 0) out.push(k2);
    }
    return out;
  }

  function maxScroll() {
    var el = document.documentElement;
    return Math.max(0, el.scrollHeight - window.innerHeight);
  }

  function currentY() {
    return Math.round(window.scrollY || window.pageYOffset || 0);
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent('scrollkeeper:' + name, { detail: detail || {} }));
    } catch (e) { /* very old browsers */ }
  }

  function get() {
    var raw = read(storageKey());
    if (!raw) return null;
    try {
      var data = JSON.parse(raw);
      if (typeof data.y !== 'number') return null;
      return data;
    } catch (e) { return null; }
  }

  // Save only positions the user chose. While a restore is running, the
  // scroll events it causes must never overwrite the saved position
  // (a clamped restore on a half-loaded page would destroy the real one).
  function save() {
    if (!state.active) return false;
    if (state.restoring) return false;
    var y = currentY();
    var key = storageKey();
    if (y < state.options.threshold) {
      remove(key);
      return false;
    }
    write(key, JSON.stringify({ y: y, at: Date.now() }));
    emit('save', { y: y });
    return true;
  }

  function scrollToY(y, smooth) {
    var target = Math.max(0, Math.min(y, maxScroll()));
    window.scrollTo({ top: target, left: 0, behavior: smooth ? 'smooth' : 'auto' });
    return target;
  }

  function shouldRestore(data) {
    if (!data) return false;
    if (window.location.hash) return false; // let anchor links win
    if (data.y <= 0) return false;
    if (state.options.maxAge != null && (Date.now() - data.at) > state.options.maxAge) return false;
    return true;
  }

  // The user always wins: any real input cancels a pending restore and the
  // recheck, and re-enables saving. A `scroll` event cannot do this job,
  // because the restore itself fires one.
  function onUserInput() {
    clearTimeout(state.restoreTimer); state.restoreTimer = null;
    clearTimeout(state.recheckTimer); state.recheckTimer = null;
    state.restoring = false;
  }

  function recheck(data) {
    // Only finish the trip if the user has not moved since the restore
    // put them here. If they scrolled away, leave them alone.
    if (Math.abs(currentY() - state.lastRestoreY) > 5) {
      state.restoring = false;
      return;
    }
    var want = Math.min(data.y, maxScroll());
    if (want - currentY() > 2) scrollToY(want, state.options.smooth);
    // Keep saves suppressed a moment longer, so the scroll this causes
    // cannot overwrite the saved position either.
    setTimeout(function () { state.restoring = false; }, 300);
  }

  function restore() {
    if (!state.active) return false;
    var data = get();
    if (!shouldRestore(data)) return false;
    state.restoring = true;
    var target = Math.min(data.y, maxScroll());
    state.lastRestoreY = scrollToY(target, state.options.smooth);
    emit('restore', { y: target });
    // The layout may still grow (images, fonts): check once more and finish the trip.
    clearTimeout(state.recheckTimer);
    state.recheckTimer = setTimeout(function () { recheck(data); }, 800);
    return true;
  }

  function clear() {
    remove(storageKey());
    emit('clear', {});
  }

  function clearAll() {
    var ks = keys();
    for (var i = 0; i < ks.length; i++) remove(ks[i]);
    emit('clear', { all: true });
  }

  function onScroll() {
    if (!state.options.track) return;
    if (state.timer) return;
    state.timer = setTimeout(function () {
      state.timer = null;
      save();
    }, state.options.throttle);
  }

  function onHide() { save(); }
  function onVisibility() { if (document.hidden) save(); }

  function init(options) {
    if (state.active) destroy();
    state.options = assign({}, defaults, options || {});
    state.active = true;
    // The browser keeps scrollRestoration on the history entry, so after a
    // reload it may already read 'manual' here. The default we promise to
    // give back is always 'auto', never whatever we found.
    state.prevScrollRestoration = 'auto';
    try {
      window.history.scrollRestoration = 'manual';
    } catch (e) { /* ignore */ }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('wheel', onUserInput, { passive: true });
    window.addEventListener('touchstart', onUserInput, { passive: true });
    window.addEventListener('keydown', onUserInput);
    window.addEventListener('mousedown', onUserInput);
    if (state.options.restore) {
      clearTimeout(state.restoreTimer);
      state.restoreTimer = setTimeout(restore, state.options.delay);
    }
    return api;
  }

  function destroy() {
    clearTimeout(state.timer); state.timer = null;
    clearTimeout(state.restoreTimer); state.restoreTimer = null;
    clearTimeout(state.recheckTimer); state.recheckTimer = null;
    state.restoring = false;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pagehide', onHide);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('wheel', onUserInput);
    window.removeEventListener('touchstart', onUserInput);
    window.removeEventListener('keydown', onUserInput);
    window.removeEventListener('mousedown', onUserInput);
    try { window.history.scrollRestoration = state.prevScrollRestoration; } catch (e) { /* ignore */ }
    state.active = false;
  }

  var api = {
    init: init,
    destroy: destroy,
    save: save,
    restore: restore,
    get: get,
    clear: clear,
    clearAll: clearAll,
    key: storageKey,
    version: VERSION
  };

  global.ScrollKeeper = api;
})(typeof window !== 'undefined' ? window : this);
