/*
 * Hosted YouTube player for the Fireplace webOS app.
 * YouTube rejects embeds without an HTTP Referer (error 153), which a packaged webOS app
 * (file://) cannot send. The app embeds this page instead, and this page embeds YouTube.
 *
 * Usage: player.html?v=<11-char video id>
 * Messages to parent: {source:'fireplace-player', type:'ready'|'playing'|'error', code?}
 * Messages from parent: {source:'fireplace-app', type:'unmute'}
 * ES5 on purpose: older webOS Chromium builds.
 */
(function () {
  'use strict';

  var DEFAULT_VIDEO_ID = 'mSX3OyW9Rao';
  var ID_RE = /^[A-Za-z0-9_-]{11}$/;

  var match = /[?&]v=([^&#]*)/.exec(location.search);
  var requested = match ? decodeURIComponent(match[1]) : '';
  var videoId = ID_RE.test(requested) ? requested : DEFAULT_VIDEO_ID;

  var player = null;
  var mutedFallback = false;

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
          }, 4000);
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
          notify('error', { code: e.data });
        },
      },
    });
  };

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.source === 'fireplace-app' && d.type === 'unmute') unmute();
  });

  document.addEventListener('keydown', unmute); // standalone browser testing

  var api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(api);
})();
