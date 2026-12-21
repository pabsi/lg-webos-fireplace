/*
 * Fireplace: plays one YouTube video full screen, on an endless loop, with sound.
 * RED opens a popup to change the video (ID or URL); the choice is saved for future launches.
 *
 * YouTube rejects embeds from file:// pages (error 153, no HTTP Referer), so the video plays
 * inside a hosted page (docs/player.html on GitHub Pages) that embeds YouTube itself.
 * Written in ES5 so it runs on older webOS Chromium builds.
 */
(function () {
  'use strict';

  var PLAYER_ORIGIN = 'https://pabsi.github.io';
  var PLAYER_URL = PLAYER_ORIGIN + '/lg-webos-fireplace/player.html';

  var DEFAULT_VIDEO_ID = 'mSX3OyW9Rao';
  var STORAGE_KEY = 'fireplace.videoId';

  // webOS TV remote key codes: https://webostv.developer.lge.com/develop/guides/magic-remote
  var KEY_RED = 403;
  var KEY_BACK = 461;
  var KEY_ENTER = 13;
  var KEY_ESC = 27; // desktop browser testing

  // If the hosted player has not reported in by then (e.g. network not up yet), show a message and retry.
  var LOAD_TIMEOUT_MS = 20000;
  var RETRY_MS = 30000;

  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var URL_ID_RE =
    /(?:[?&]v=|youtu\.be\/|\/(?:embed|shorts|live|v)\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

  var host = document.getElementById('player-host');
  var message = document.getElementById('message');
  var popup = document.getElementById('popup');
  var input = document.getElementById('video-input');
  var popupError = document.getElementById('popup-error');

  var frame = null;
  var currentId = null;
  var loadTimer = null;
  var retryTimer = null;

  // ---------- video id handling ----------

  function parseVideoId(text) {
    var s = String(text || '').trim();
    if (ID_RE.test(s)) return s;
    var m = s.match(URL_ID_RE);
    return m ? m[1] : null;
  }

  function loadSavedId() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && ID_RE.test(saved)) return saved;
    } catch (e) {
      /* storage unavailable: use default */
    }
    return DEFAULT_VIDEO_ID;
  }

  function saveId(id) {
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch (e) {
      /* ignore */
    }
  }

  // ---------- player ----------

  function showMessage(text) {
    message.textContent = text;
    message.className = '';
  }

  function hideMessage() {
    message.className = 'off';
  }

  function play(id) {
    currentId = id;
    clearTimeout(loadTimer);
    clearTimeout(retryTimer);
    hideMessage();

    host.innerHTML = '';
    frame = document.createElement('iframe');
    frame.setAttribute('allow', 'autoplay; encrypted-media');
    frame.setAttribute('tabindex', '-1');
    frame.setAttribute('frameborder', '0');
    frame.src = PLAYER_URL + '?v=' + encodeURIComponent(id);
    host.appendChild(frame);

    loadTimer = setTimeout(function () {
      showMessage('Cannot reach the player. Retrying\u2026');
      retryTimer = setTimeout(function () {
        play(currentId);
      }, RETRY_MS);
    }, LOAD_TIMEOUT_MS);
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.origin !== PLAYER_ORIGIN || !d || d.source !== 'fireplace-player') return;
    if (d.videoId !== currentId) return; // stale message from a replaced frame

    if (d.type === 'ready' || d.type === 'playing') {
      clearTimeout(loadTimer);
      clearTimeout(retryTimer);
      hideMessage();
    } else if (d.type === 'error') {
      clearTimeout(loadTimer);
      showMessage(
        'Cannot play video ' +
          currentId +
          ' (YouTube error ' +
          d.code +
          '). Press RED to choose another.'
      );
    }
  });

  function requestUnmute() {
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ source: 'fireplace-app', type: 'unmute' }, PLAYER_ORIGIN);
    }
  }

  // Keep keyboard focus on this page, never on the player iframe.
  window.addEventListener('blur', function () {
    setTimeout(function () {
      var el = document.activeElement;
      if (el && el.tagName === 'IFRAME') {
        el.blur();
        window.focus();
      }
    }, 0);
  });

  // ---------- popup ----------

  function isPopupOpen() {
    return popup.className.indexOf('off') === -1;
  }

  function openPopup() {
    popupError.textContent = '';
    input.value = currentId || '';
    popup.className = '';
    input.focus();
    input.select();
  }

  function closePopup() {
    popup.className = 'off';
    input.blur();
  }

  function submitPopup() {
    var id = parseVideoId(input.value);
    if (!id) {
      popupError.textContent = 'Not a valid YouTube video ID or URL.';
      return;
    }
    closePopup();
    saveId(id);
    if (id !== currentId) play(id);
  }

  // ---------- keys ----------

  function exitApp() {
    if (window.webOS && typeof window.webOS.platformBack === 'function') {
      window.webOS.platformBack();
    } else {
      window.close();
    }
  }

  document.addEventListener(
    'keydown',
    function (e) {
      var key = e.keyCode;
      requestUnmute();

      if (isPopupOpen()) {
        if (key === KEY_BACK || key === KEY_ESC || key === KEY_RED) {
          e.preventDefault();
          closePopup();
        } else if (key === KEY_ENTER) {
          e.preventDefault();
          submitPopup();
        }
        return;
      }

      if (key === KEY_RED) {
        e.preventDefault();
        openPopup();
      } else if (key === KEY_BACK) {
        e.preventDefault();
        exitApp();
      }
    },
    true
  );

  // ---------- start ----------

  play(loadSavedId());
})();
