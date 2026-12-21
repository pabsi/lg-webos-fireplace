/*
 * Hosted YouTube player for the Fireplace webOS app.
 * YouTube rejects embeds without an HTTP Referer (error 153), which a packaged webOS app
 * (file://) cannot send. The app embeds this page instead, and this page embeds YouTube.
 *
 * Usage: player.html?v=<11-char video id>
 * Messages to parent: {source:'fireplace-player', type:'loaded'|'ready'|'playing'|'error', code?}
 * Messages from parent: {source:'fireplace-app', type:'unmute'}
 * If playback stops progressing for STALL_MS (network drop, stuck buffering), the page reloads itself.
 * ES5 on purpose: older webOS Chromium builds.
 */
(function () {
  'use strict';

  var DEFAULT_VIDEO_ID = 'mSX3OyW9Rao';
  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var AUTOPLAY_CHECK_MS = 4000;
  var WATCHDOG_MS = 60000;
  // Long enough to sit through an unskippable ad, during which the video's own time does not move.
  var STALL_MS = 180000;

  // A valid id needs no URL decoding; anything else falls back to the default.
  var match = /[?&]v=([^&#]*)/.exec(location.search);
  var videoId = match && ID_RE.test(match[1]) ? match[1] : DEFAULT_VIDEO_ID;

  var player = null;
  var mutedFallback = false;
  var failed = false;
  var lastTime = -1;
  var lastProgressAt = new Date().getTime();

  function notify(type, extra) {
    if (window.parent === window) return;
    var msg = { source: 'fireplace-player', type: type, videoId: videoId };
    if (extra) for (var k in extra) msg[k] = extra[k];
    window.parent.postMessage(msg, '*'); // parent is a file:// app (origin "null")
  }

  var params = [
    'autoplay=1',
    'controls=0',
    'disablekb=1',
    'fs=0',
    'iv_load_policy=3',
    'rel=0',
    'playsinline=1',
    'cc_load_policy=0',
    'enablejsapi=1',
    // loop=1 only loops a single video when playlist is set to that same id.
    'loop=1',
    'playlist=' + videoId,
    'origin=' + encodeURIComponent(location.protocol + '//' + location.host),
    'widget_referrer=' + encodeURIComponent(location.href),
  ];

  // Build the iframe ourselves so it carries the autoplay permission and referrer policy from the start.
  var iframe = document.createElement('iframe');
  iframe.id = 'player';
  iframe.setAttribute('allow', 'autoplay; encrypted-media');
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  iframe.setAttribute('tabindex', '-1');
  iframe.setAttribute('frameborder', '0');
  iframe.src = 'https://www.youtube.com/embed/' + videoId + '?' + params.join('&');
  document.getElementById('player-host').appendChild(iframe);

  function unmute() {
    if (!mutedFallback || !player || !player.unMute) return;
    mutedFallback = false;
    player.unMute();
    player.playVideo();
  }

  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('player', {
      events: {
        onReady: function (e) {
          notify('ready');
          e.target.unMute();
          e.target.playVideo();
          // If autoplay with sound is blocked, start muted; the app asks to unmute on the next key press.
          setTimeout(function () {
            var s = player.getPlayerState();
            if (s !== YT.PlayerState.PLAYING && s !== YT.PlayerState.BUFFERING) {
              mutedFallback = true;
              player.mute();
              player.playVideo();
            }
          }, AUTOPLAY_CHECK_MS);
          setInterval(watchdog, WATCHDOG_MS);
        },
        onStateChange: function (e) {
          if (e.data === YT.PlayerState.ENDED) {
            // backup for loop=1
            e.target.seekTo(0, true);
            e.target.playVideo();
          } else if (e.data === YT.PlayerState.PLAYING) {
            notify('playing');
          }
        },
        onError: function (e) {
          failed = true; // reloading will not fix a bad or non-embeddable video
          notify('error', { code: e.data });
        },
      },
    });
  };

  function watchdog() {
    if (failed) return;
    var t = player.getCurrentTime();
    var now = new Date().getTime();
    if (t !== lastTime) {
      lastTime = t;
      lastProgressAt = now;
    } else if (now - lastProgressAt >= STALL_MS) {
      location.reload();
    }
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== window.parent || !d || d.source !== 'fireplace-app') return;
    if (d.type === 'unmute') unmute();
  });

  document.addEventListener('keydown', unmute); // standalone browser testing

  var api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(api);

  // Tells the app this page is reachable, independently of the YouTube API loading.
  notify('loaded');
})();
