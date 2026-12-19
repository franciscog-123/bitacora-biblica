/* =====================================================================
   native.js — Puente nativo Capacitor (Notificaciones locales inteligentes
               con 3 reintentos cada 30 min + corte a las 9:00 p. m.,
               y menú nativo de compartir). Seguro en navegador.
   ===================================================================== */
(function () {
  const ACTION_TYPE_ID = 'BITACORA_READING_REMINDER';
  const BASE_IDS = [1001, 1002, 1003, 1004, 1005]; // base, +30, +60, +90, 21:00
  const SNOOZE_ID = 2999;

  function isNative() {
    return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  }

  function getPlugin(name) {
    if (!isNative() || !window.Capacitor.Plugins) return null;
    return window.Capacitor.Plugins[name] || null;
  }

  function pickQuote() {
    const arr = window.NOTIF_QUOTES || ['Es buen momento para tu lectura bíblica diaria.'];
    return arr[Math.floor(Math.random() * arr.length)];
  }

  async function initNotifications(onAction) {
    const LN = getPlugin('LocalNotifications');
    if (!LN) return false;
    try {
      await LN.registerActionTypes({
        types: [{
          id: ACTION_TYPE_ID,
          actions: [
            { id: 'done', title: 'Ya leí hoy' },
            { id: 'snooze', title: 'Posponer 30 min' },
            { id: 'pause', title: 'Pausar hoy' }
          ]
        }]
      });
      await LN.addListener('localNotificationActionPerformed', (ev) => {
        if (typeof onAction === 'function') {
          onAction(ev.actionId || 'tap');
        }
      });
      return true;
    } catch (e) {
      console.warn('Error iniciando notificaciones locales:', e);
      return false;
    }
  }

  async function cancelAllScheduled() {
    const LN = getPlugin('LocalNotifications');
    if (!LN) return;
    try {
      const pending = await LN.getPending();
      if (pending && Array.isArray(pending.notifications) && pending.notifications.length) {
        await LN.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
      }
    } catch (e) {
      console.warn('Error cancelando avisos:', e);
    }
  }

  /**
   * Programa la secuencia anti-molestias para hoy y los próximos 6 días:
   * - Hora estimada elegida por el usuario
   * - Hasta 3 reintentos cada 30 minutos (solo antes de las 21:00)
   * - Último aviso a las 21:00 (9:00 p. m.) — silencio total después
   */
  async function syncReminders(options) {
    const LN = getPlugin('LocalNotifications');
    const st = window.Store.state;
    if (!LN) return { ok: false, reason: 'web' };

    await cancelAllScheduled();
    if (!st.reminder.enabled) return { ok: true, scheduled: 0 };

    try {
      const perm = await LN.requestPermissions();
      if (perm.display !== 'granted') return { ok: false, reason: 'denied' };
    } catch (e) {
      return { ok: false, reason: 'perm_error' };
    }

    const parts = (st.reminder.time || '07:30').split(':');
    const hh = parseInt(parts[0], 10) || 7;
    const mm = parseInt(parts[1], 10) || 30;
    const activeDays = new Set(Array.isArray(st.reminder.days) ? st.reminder.days : [0,1,2,3,4,5,6]);
    const now = new Date();
    const todayStr = window.Store.localDateStr(now);
    const todayEntry = st.history[todayStr];
    const doneToday = !!(todayEntry && (todayEntry.count > 0 || todayEntry.pause));
    const notifications = [];

    for (let dOff = 0; dOff < 7; dOff++) {
      if (dOff === 0 && doneToday) continue; // ya leyó o pausó hoy: silencio hasta mañana
      const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dOff);
      if (!activeDays.has(baseDate.getDay())) continue;

      const cutoff = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 21, 0, 0, 0);
      const primary = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hh, mm, 0, 0);

      // 4 intentos máximo: 0m, +30m, +60m, +90m (estrictamente antes de las 21:00)
      const offsets = [0, 30, 60, 90];
      offsets.forEach((addMin, idx) => {
        const t = new Date(primary.getTime() + addMin * 60000);
        if (t > now && t < cutoff) {
          const titles = [
            'Hora de tu lectura bíblica',
            'Recordatorio de lectura (1/3)',
            'Recordatorio de lectura (2/3)',
            'Recordatorio de lectura (3/3)'
          ];
          notifications.push({
            id: BASE_IDS[idx] + dOff * 10,
            title: titles[idx],
            body: idx === 0 ? pickQuote() : '¿Ya pudiste leer hoy? Si prefieres, pospón o marca pausa para cuidar tu racha.',
            schedule: { at: t, allowWhileIdle: true },
            actionTypeId: ACTION_TYPE_ID,
            smallIcon: 'ic_stat_bible'
          });
        }
      });

      // Último aviso del día a las 9:00 p. m.
      if (cutoff > now) {
        notifications.push({
          id: BASE_IDS[4] + dOff * 10,
          title: 'Último aviso de hoy (9:00 p. m.)',
          body: 'Si hoy leíste aunque sea un versículo, anótalo; si fue día ocupado, puedes pausar hoy.',
          schedule: { at: cutoff, allowWhileIdle: true },
          actionTypeId: ACTION_TYPE_ID,
          smallIcon: 'ic_stat_bible'
        });
      }
    }

    if (notifications.length) {
      await LN.schedule({ notifications });
    }
    return { ok: true, scheduled: notifications.length };
  }

  async function snooze30Min() {
    const LN = getPlugin('LocalNotifications');
    if (!LN) return;
    const target = new Date(Date.now() + 30 * 60000);
    const cutoff = new Date();
    cutoff.setHours(21, 0, 0, 0);
    if (target >= cutoff) return; // respetar silencio nocturno tras 9:00 p. m.
    try {
      await LN.schedule({
        notifications: [{
          id: SNOOZE_ID,
          title: 'Lectura pospuesta',
          body: 'Pasaron 30 minutos. ' + pickQuote(),
          schedule: { at: target, allowWhileIdle: true },
          actionTypeId: ACTION_TYPE_ID,
          smallIcon: 'ic_stat_bible'
        }]
      });
    } catch (e) {}
  }

  async function sendTestNotification() {
    const LN = getPlugin('LocalNotifications');
    if (!LN) {
      window.UI.toast('Vista web: en el APK Android enviará una notificación real.');
      return;
    }
    try {
      const perm = await LN.requestPermissions();
      if (perm.display !== 'granted') {
        window.UI.toast('Permiso de notificaciones denegado.');
        return;
      }
      await LN.schedule({
        notifications: [{
          id: 9001,
          title: 'Bitácora Bíblica — Prueba',
          body: pickQuote(),
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          actionTypeId: ACTION_TYPE_ID,
          smallIcon: 'ic_stat_bible'
        }]
      });
      window.UI.toast('Notificación de prueba programada en 3 segundos.');
    } catch (e) {
      window.UI.toast('No se pudo programar la prueba.');
    }
  }

  async function shareText(title, text) {
    const Share = getPlugin('Share');
    if (Share) {
      try {
        await Share.share({ title, text, dialogTitle: title });
        return true;
      } catch (e) {
        // usuario canceló o fallback
        return false;
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return true;
      } catch (e) { return false; }
    }
    try {
      await navigator.clipboard.writeText(text);
      window.UI.toast('Resumen copiado al portapapeles.');
      return true;
    } catch (e) {
      window.UI.toast('No se pudo compartir en este navegador.');
      return false;
    }
  }

  window.NativeBridge = {
    isNative,
    initNotifications,
    syncReminders,
    snooze30Min,
    sendTestNotification,
    shareText
  };
})();
