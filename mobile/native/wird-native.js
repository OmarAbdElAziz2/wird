/* ==========================================================================
   WIRD native layer
   Injected into the app's web root at build time by scripts/prepare-web.mjs.
   It never ships on the website: it only runs inside the Android/iOS app.
   Everything here is additive and defensive - if a plugin is missing or a call
   fails, the app keeps working exactly as the web app does.
   ========================================================================== */
(function () {
  'use strict';

  var FOREST = '#0F2C21';
  var FOREST_DEEP = '#0B2118';
  var IVORY = '#F1ECE2';
  var GOLD = '#C9A463';
  var INK = '#16211C';

  var Cap = null;
  var P = {};
  var isNative = false;

  /* ---------------------------------------------------------------- helpers */
  function data() {
    try {
      return JSON.parse(window.localStorage.getItem('wird.data.v1') || 'null') || {};
    } catch (e) {
      return {};
    }
  }
  function isArabic() {
    var d = data();
    return !!(d.profile && d.profile.lang === 'ar');
  }
  function t(ar, en) {
    return isArabic() ? ar : en;
  }
  function el(tag, style, attrs) {
    var n = document.createElement(tag);
    if (style) n.setAttribute('style', style);
    if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) n.setAttribute(k, attrs[k]);
    return n;
  }
  function hashId(s) {
    var h = 5381;
    s = String(s || 'x');
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) | 0;
    return 1000 + (Math.abs(h) % 89000);
  }

  /* ------------------------------------------------------- branded loading */
  var boot = null;
  function showBoot() {
    if (document.getElementById('wird-boot')) return;
    var wrap = el(
      'div',
      'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;' +
        'align-items:center;justify-content:center;gap:26px;' +
        'background:radial-gradient(120% 90% at 30% 20%, #16402F 0%, #0F2C21 45%, #0B2118 100%);' +
        'transition:opacity 380ms ease;opacity:1;-webkit-tap-highlight-color:transparent',
      { id: 'wird-boot' }
    );
    var mark =
      '<svg width="112" height="112" viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="wird-boot-g" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#E8CD96"/><stop offset="1" stop-color="#B8914F"/>' +
      '</linearGradient></defs>' +
      '<path d="M22 32 L37 73 L50 46 L63 73 L78 32" fill="none" stroke="url(#wird-boot-g)" ' +
      'stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var markBox = el('div', 'filter:drop-shadow(0 10px 30px rgba(0,0,0,.35))');
    markBox.innerHTML = mark;
    wrap.appendChild(markBox);

    var word = el(
      'div',
      'font:600 15px/1 Inter,system-ui,-apple-system,sans-serif;letter-spacing:.42em;' +
        'text-transform:uppercase;color:' + IVORY + ';opacity:.92;margin-top:-6px',
      {}
    );
    word.textContent = 'WIRD';
    wrap.appendChild(word);

    var track = el(
      'div',
      'width:132px;height:2px;border-radius:2px;overflow:hidden;background:rgba(241,236,226,.14)',
      {}
    );
    var bar = el(
      'div',
      'height:100%;width:40%;border-radius:2px;' +
        'background:linear-gradient(90deg,rgba(201,164,99,0),' + GOLD + ',rgba(201,164,99,0));' +
        'animation:wird-boot-slide 1.15s ease-in-out infinite',
      {}
    );
    track.appendChild(bar);
    wrap.appendChild(track);

    var style = el('style', null, {});
    style.textContent =
      '@keyframes wird-boot-slide{0%{transform:translateX(-120%)}100%{transform:translateX(330%)}}';
    wrap.appendChild(style);
    document.body.appendChild(wrap);
    boot = wrap;
  }

  function hideBoot() {
    if (!boot) return;
    boot.style.opacity = '0';
    boot.style.pointerEvents = 'none';
    setTimeout(function () {
      if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
      boot = null;
    }, 420);
  }

  function watchBoot() {
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      setTimeout(hideBoot, 220);
    }
    var root = document.getElementById('root');
    if (root && root.children.length) return finish();
    if (root && window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (root.children.length) {
          mo.disconnect();
          finish();
        }
      });
      mo.observe(root, { childList: true, subtree: false });
    }
    setTimeout(finish, 5000);
  }

  /* ------------------------------------------------------------- reminders */
  function reminderList(d) {
    var out = [];
    var now = Date.now();
    var tasks = Array.isArray(d.tasks) ? d.tasks : [];
    for (var i = 0; i < tasks.length; i++) {
      var task = tasks[i];
      if (!task || !task.due) continue;
      if (task.status === 'done' || task.status === 'completed') continue;
      // Only tasks the user gave a time to. A date alone is not a moment to
      // interrupt someone, and every task defaults to today.
      if (!task.time || !/^\d{1,2}:\d{2}$/.test(task.time)) continue;
      var time = task.time.length === 4 ? '0' + task.time : task.time;
      var when = new Date(task.due + 'T' + time + ':00');
      if (isNaN(when.getTime())) continue;
      var ts = when.getTime();
      if (ts < now + 60000 || ts > now + 30 * 86400000) continue;
      out.push({
        id: hashId(task.id || task.title),
        title: task.title || 'WIRD',
        at: ts
      });
    }
    out.sort(function (a, b) {
      return a.at - b.at;
    });
    return out.slice(0, 40);
  }

  var syncing = false;
  function syncReminders() {
    var LN = P.LocalNotifications;
    if (!LN || syncing) return;
    syncing = true;
    Promise.resolve()
      .then(function () {
        return LN.checkPermissions();
      })
      .then(function (perm) {
        if (!perm || perm.display !== 'granted') return null;
        var want = reminderList(data());
        return LN.getPending().then(function (res) {
          var pending = (res && res.notifications) || [];
          var mine = pending.filter(function (n) {
            return n.id >= 1000 && n.id < 90000;
          });
          var wantIds = want.map(function (w) {
            return w.id;
          });
          var stale = mine.filter(function (n) {
            return wantIds.indexOf(n.id) < 0;
          });
          var chain = Promise.resolve();
          if (stale.length) {
            chain = chain.then(function () {
              return LN.cancel({
                notifications: stale.map(function (n) {
                  return { id: n.id };
                })
              });
            });
          }
          var have = mine.map(function (n) {
            return n.id;
          });
          var fresh = want
            .filter(function (w) {
              return have.indexOf(w.id) < 0;
            })
            .map(function (w) {
              return {
                id: w.id,
                title: w.title,
                body: t('اضغط لتفتح وِرد', 'Tap to open WIRD'),
                channelId: 'wird-reminders',
                schedule: { at: new Date(w.at), allowWhileIdle: true }
              };
            });
          if (!fresh.length) return chain;
          return chain.then(function () {
            return LN.schedule({ notifications: fresh });
          });
        });
      })
      .catch(function () {})
      .then(function () {
        syncing = false;
      });
  }

  function ensureChannel() {
    var LN = P.LocalNotifications;
    if (!LN || !LN.createChannel) return Promise.resolve();
    return LN.createChannel({
      id: 'wird-reminders',
      name: 'WIRD reminders',
      description: t('تذكير بالمهام والمواعيد', 'Task and event reminders'),
      importance: 4,
      visibility: 1,
      lights: true,
      lightColor: GOLD
    }).catch(function () {});
  }

  function askReminders() {
    var LN = P.LocalNotifications;
    if (!LN) return Promise.resolve('unavailable');
    return LN.requestPermissions()
      .then(function (perm) {
        if (perm && perm.display === 'granted') {
          try {
            window.localStorage.setItem('wird.native.reminders', '1');
          } catch (e) {}
          syncReminders();
          return 'granted';
        }
        return 'denied';
      })
      .catch(function () {
        return 'denied';
      });
  }

  /* ---------------------------------------------------------------- export */
  function exportData() {
    var FS = P.Filesystem;
    var SH = P.Share;
    var raw = '';
    try {
      raw = window.localStorage.getItem('wird.data.v1') || '{}';
    } catch (e) {
      raw = '{}';
    }
    var name = 'wird-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    if (!FS) return Promise.reject(new Error('no filesystem'));
    return FS.writeFile({ path: name, data: raw, directory: 'CACHE', encoding: 'utf8' })
      .then(function () {
        return FS.getUri({ path: name, directory: 'CACHE' });
      })
      .then(function (res) {
        if (!SH) return null;
        return SH.share({
          title: 'WIRD',
          text: t('نسخة من بيانات وِرد', 'A copy of my WIRD data'),
          url: res.uri,
          dialogTitle: t('احفظ أو ابعت النسخة', 'Save or send the copy')
        });
      });
  }

  /* ------------------------------------------------------------ the sheet */
  var sheet = null;
  function rowLabel(ar, en) {
    return t(ar, en);
  }

  function closeSheet() {
    if (!sheet) return;
    var s = sheet;
    sheet = null;
    s.backdrop.style.opacity = '0';
    s.panel.style.transform = 'translateY(100%)';
    setTimeout(function () {
      if (s.root && s.root.parentNode) s.root.parentNode.removeChild(s.root);
    }, 240);
  }

  function openSheet() {
    if (sheet) return closeSheet();
    var root = el('div', 'position:fixed;inset:0;z-index:2147482000;', { id: 'wird-sheet' });
    var backdrop = el(
      'div',
      'position:absolute;inset:0;background:rgba(8,24,17,.55);backdrop-filter:blur(2px);' +
        'transition:opacity 220ms ease;opacity:0',
      {}
    );
    backdrop.addEventListener('click', closeSheet);

    var panel = el(
      'div',
      'position:absolute;left:0;right:0;bottom:0;background:' + FOREST + ';color:' + IVORY + ';' +
        'border-radius:26px 26px 0 0;padding:14px 18px calc(20px + env(safe-area-inset-bottom));' +
        'box-shadow:0 -18px 50px rgba(0,0,0,.45);transform:translateY(100%);' +
        'transition:transform 260ms cubic-bezier(.2,.9,.2,1);' +
        'font:15px/1.45 Inter,system-ui,-apple-system,sans-serif',
      { role: 'dialog' }
    );

    var grab = el(
      'div',
      'width:42px;height:4px;border-radius:4px;background:rgba(241,236,226,.22);margin:2px auto 14px',
      {}
    );
    panel.appendChild(grab);

    var head = el('div', 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px', {});
    var title = el('div', 'font-weight:600;font-size:17px;letter-spacing:.01em', {});
    title.textContent = rowLabel('تطبيق وِرد', 'The WIRD app');
    var close = el(
      'button',
      'background:rgba(241,236,226,.08);border:0;color:' + IVORY + ';width:32px;height:32px;' +
        'border-radius:16px;font-size:16px;line-height:1',
      { 'aria-label': 'close' }
    );
    close.textContent = '\u00D7';
    close.addEventListener('click', closeSheet);
    head.appendChild(title);
    head.appendChild(close);
    panel.appendChild(head);

    function addRow(arLabel, enLabel, sub, onTap, right) {
      var row = el(
        'div',
        'display:flex;align-items:center;gap:12px;padding:14px 4px;' +
          'border-top:1px solid rgba(241,236,226,.09);cursor:pointer',
        {}
      );
      var txt = el('div', 'flex:1;min-width:0', {});
      var l = el('div', 'font-weight:500', {});
      l.textContent = rowLabel(arLabel, enLabel);
      txt.appendChild(l);
      if (sub) {
        var s = el('div', 'font-size:12.5px;opacity:.62;margin-top:2px', {});
        s.textContent = sub;
        txt.appendChild(s);
      }
      row.appendChild(txt);
      if (right) row.appendChild(right);
      row.addEventListener('click', onTap);
      panel.appendChild(row);
      return row;
    }

    function toggle(on) {
      var tg = el(
        'div',
        'width:46px;height:27px;border-radius:14px;position:relative;flex:0 0 auto;' +
          'background:' + (on ? GOLD : 'rgba(241,236,226,.18)') + ';transition:background 160ms',
        {}
      );
      var knob = el(
        'div',
        'position:absolute;top:3px;left:' + (on ? '22px' : '3px') + ';width:21px;height:21px;' +
          'border-radius:11px;background:' + (on ? FOREST : '#D9D2C4') + ';transition:left 160ms',
        {}
      );
      tg.appendChild(knob);
      return tg;
    }

    var remindersOn = false;
    var remindersRow = addRow(
      'التذكيرات',
      'Reminders',
      rowLabel('تنبيه للمهام اللي ليها وقت، حتى لو التطبيق مقفول', 'A nudge for timed tasks, even when the app is closed'),
      function () {
        if (remindersOn) {
          var LN = P.LocalNotifications;
          if (LN)
            LN.getPending()
              .then(function (res) {
                var mine = ((res && res.notifications) || []).filter(function (n) {
                  return n.id >= 1000 && n.id < 90000;
                });
                if (mine.length)
                  return LN.cancel({
                    notifications: mine.map(function (n) {
                      return { id: n.id };
                    })
                  });
              })
              .catch(function () {});
          remindersOn = false;
          try {
            window.localStorage.setItem('wird.native.reminders', '0');
          } catch (e) {}
          refreshToggle();
        } else {
          askReminders().then(function (r) {
            remindersOn = r === 'granted';
            refreshToggle();
          });
        }
      }
    );
    function refreshToggle() {
      var old = remindersRow.querySelector('div[style*="border-radius:14px"]');
      var fresh = toggle(remindersOn);
      if (old) remindersRow.replaceChild(fresh, old);
      else remindersRow.appendChild(fresh);
    }

    var LN = P.LocalNotifications;
    if (LN)
      LN.checkPermissions()
        .then(function (perm) {
          remindersOn = !!(perm && perm.display === 'granted');
          try {
            if (window.localStorage.getItem('wird.native.reminders') === '0') remindersOn = false;
          } catch (e) {}
          refreshToggle();
        })
        .catch(function () {});
    refreshToggle();

    if (P.Filesystem) {
      addRow(
        'تصدير بياناتي',
        'Export my data',
        rowLabel('ملف واحد بكل حاجة، تحفظه أو تبعته', 'One file with everything, to save or send'),
        function () {
          exportData()
            .then(closeSheet)
            .catch(function () {});
        }
      );
    }

    var aboutRow = addRow(
      'عن التطبيق',
      'About',
      'WIRD \u00B7 ' + (Cap && Cap.getPlatform ? Cap.getPlatform() : 'android'),
      function () {
        if (P.Haptics) P.Haptics.selection().catch(function () {});
      }
    );
    // Real version from the installed package, not a number typed into this file.
    if (P.App && P.App.getInfo) {
      P.App.getInfo()
        .then(function (info) {
          if (!info || !info.version) return;
          var sub = aboutRow.querySelector('div > div:last-child');
          if (sub) sub.textContent = 'WIRD ' + info.version + (info.build ? ' (' + info.build + ')' : '') + ' \u00B7 ' + (Cap.getPlatform ? Cap.getPlatform() : 'android');
        })
        .catch(function () {});
    }

    root.appendChild(backdrop);
    root.appendChild(panel);
    document.body.appendChild(root);
    sheet = { root: root, backdrop: backdrop, panel: panel };
    requestAnimationFrame(function () {
      backdrop.style.opacity = '1';
      panel.style.transform = 'translateY(0)';
    });
  }

  /* --------------------------------------------------- first-run invitation */
  function inviteReminders() {
    var LN = P.LocalNotifications;
    if (!LN) return;
    var asked = '1';
    try {
      asked = window.localStorage.getItem('wird.native.asked') || '';
    } catch (e) {}
    if (asked) return;
    LN.checkPermissions()
      .then(function (perm) {
        if (perm && perm.display === 'granted') return;
        if (perm && perm.display === 'denied') return;
        var card = el(
          'div',
          'position:fixed;left:14px;right:14px;bottom:calc(96px + env(safe-area-inset-bottom));' +
            'z-index:2147482500;background:' + FOREST + ';color:' + IVORY + ';border-radius:20px;' +
            'padding:16px 16px 12px;box-shadow:0 16px 40px rgba(0,0,0,.4);' +
            'font:14.5px/1.5 Inter,system-ui,-apple-system,sans-serif;' +
            'transform:translateY(14px);opacity:0;transition:all 240ms ease',
          { id: 'wird-invite' }
        );
        var h = el('div', 'font-weight:600;font-size:16px;margin-bottom:4px', {});
        h.textContent = rowLabel('خلي وِرد يفكّرك', 'Let WIRD remind you');
        var p = el('div', 'opacity:.75;margin-bottom:12px', {});
        p.textContent = rowLabel(
          'نبعتلك تنبيه للمهام اللي ليها وقت، حتى لو التطبيق مقفول.',
          'We will nudge you for timed tasks, even when the app is closed.'
        );
        var actions = el('div', 'display:flex;gap:10px;align-items:center', {});
        var yes = el(
          'button',
          'flex:1;background:' + GOLD + ';color:' + INK + ';border:0;border-radius:14px;' +
            'padding:11px 14px;font:600 14.5px/1 Inter,system-ui,sans-serif',
          {}
        );
        yes.textContent = rowLabel('فعّل التذكيرات', 'Turn them on');
        var no = el(
          'button',
          'background:transparent;border:0;color:' + IVORY + ';opacity:.6;padding:11px 8px;' +
            'font:500 14px/1 Inter,system-ui,sans-serif',
          {}
        );
        no.textContent = rowLabel('مش دلوقتي', 'Not now');
        actions.appendChild(yes);
        actions.appendChild(no);
        card.appendChild(h);
        card.appendChild(p);
        actions.style.marginTop = '2px';
        card.appendChild(actions);
        var hint = el('div', 'margin-top:10px;font-size:12px;opacity:.5', {});
        hint.textContent = rowLabel(
          'تقدر تفتح إعدادات التطبيق في أي وقت من اللوجو فوق.',
          'You can open the app panel any time from the logo at the top.'
        );
        card.appendChild(hint);
        document.body.appendChild(card);
        requestAnimationFrame(function () {
          card.style.opacity = '1';
          card.style.transform = 'translateY(0)';
        });
        function dismiss() {
          try {
            window.localStorage.setItem('wird.native.asked', '1');
          } catch (e) {}
          card.style.opacity = '0';
          card.style.transform = 'translateY(14px)';
          setTimeout(function () {
            if (card.parentNode) card.parentNode.removeChild(card);
          }, 240);
        }
        yes.addEventListener('click', function () {
          askReminders().then(dismiss);
        });
        no.addEventListener('click', dismiss);
      })
      .catch(function () {});
  }

  /* ------------------------------------------------------- native plumbing */
  function bindBrand() {
    // The web app exposes a stable hook for this: data-app-panel-trigger="brand".
    // .brand stays as the fallback for older builds.
    var selector = '[data-app-panel-trigger="brand"], .brand';
    var tries = 0;
    var timer = setInterval(function () {
      var brand = document.querySelector(selector);
      if (brand) {
        clearInterval(timer);
        brand.style.cursor = 'pointer';
        brand.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          if (P.Haptics) P.Haptics.selection().catch(function () {});
          openSheet();
        });
      } else if (++tries > 40) {
        clearInterval(timer);
      }
    }, 250);
  }

  function bindHaptics() {
    if (!P.Haptics) return;
    var last = 0;
    document.addEventListener(
      'click',
      function (ev) {
        var target = ev.target;
        if (!target || !target.closest) return;
        if (!target.closest('.rail-item, .chip, button, .seg, .tab')) return;
        var now = Date.now();
        if (now - last < 90) return;
        last = now;
        P.Haptics.impact({ style: 'LIGHT' }).catch(function () {});
      },
      true
    );
  }

  function bindBack() {
    if (!P.App) return;
    P.App.addListener('backButton', function () {
      if (sheet) return closeSheet();
      var hash = window.location.hash || '';
      if (hash && hash !== '#' && hash !== '#/') {
        window.history.back();
        return;
      }
      if (P.App.minimizeApp) P.App.minimizeApp();
      else P.App.exitApp();
    });
    P.App.addListener('appStateChange', function (state) {
      if (state && state.isActive) syncReminders();
    });
  }

  function bindStorage() {
    try {
      var proto = window.Storage && window.Storage.prototype;
      if (!proto || proto.__wirdPatched) return;
      var original = proto.setItem;
      proto.setItem = function (key, value) {
        var out = original.apply(this, arguments);
        if (key === 'wird.data.v1') {
          clearTimeout(proto.__wirdTimer);
          proto.__wirdTimer = setTimeout(syncReminders, 1500);
        }
        return out;
      };
      proto.__wirdPatched = true;
    } catch (e) {}
  }

  function themeChrome() {
    if (P.StatusBar) {
      try {
        P.StatusBar.setBackgroundColor({ color: FOREST }).catch(function () {});
        P.StatusBar.setStyle({ style: 'DARK' }).catch(function () {});
      } catch (e) {}
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', FOREST);
  }

  function start() {
    themeChrome();
    ensureChannel();
    bindBrand();
    bindHaptics();
    bindBack();
    bindStorage();
    syncReminders();
    setTimeout(inviteReminders, 1400);
    if (P.SplashScreen) P.SplashScreen.hide().catch(function () {});
  }

  function waitForBridge() {
    var tries = 0;
    var timer = setInterval(function () {
      Cap = window.Capacitor;
      if (Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform()) {
        clearInterval(timer);
        isNative = true;
        P = Cap.Plugins || {};
        start();
      } else if (++tries > 40) {
        clearInterval(timer);
      }
    }, 100);
  }

  /* ------------------------------------------------------------------ boot */
  if (document.body) {
    showBoot();
    watchBoot();
    waitForBridge();
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      showBoot();
      watchBoot();
      waitForBridge();
    });
  }
})();
