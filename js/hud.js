/* Argentino – Dino Ride · texts (EN/DE), HUD, minimap and touch controls */
(function () {
  'use strict';
  const G = window.G;
  const $ = (id) => document.getElementById(id);

  const TEXT = {
    en: {
      subtitle: 'The Dino Ride',
      intro: 'Climb aboard the friendly giant! Walk around the terrace, take the steering wheel and guide the dino through the valley. Can you find all the golden stars?',
      play: '▶ Play', resume: '▶ Continue', paused: 'Paused', loading: 'Loading…',
      steer: 'Steer', speed: 'Speed',
      gears: ['Stop', 'Slow', 'Walk', 'Fast'],
      takeWheel: 'take the wheel', leaveWheel: 'let go of the wheel', useScope: 'look through the telescope', leaveScope: 'stop looking',
      helmHint: 'A / D to steer · W / S for faster or slower',
      touchHelmHint: 'Stick left / right to steer · ＋ / － for the speed',
      startHint: 'Walk to the steering wheel at the front and press E!',
      touchStartHint: 'Walk to the steering wheel at the front and tap 🎡!',
      starFound: 'Star found! {n} / {t}',
      allFound: 'You found all the stars!', allFoundSub: 'Great job, dino captain!',
      keep: 'Keep exploring', again: 'Play again',
      edge: 'The dino wants to stay in the valley – turn around!',
      blocked: 'Something is in the way – steer around it!',
      ctrlLabel: 'Controls', ctrlKeys: 'Keyboard + mouse', ctrlTouch: 'Touch (tablet)',
      goToBed: 'go to sleep', getUp: 'get up',
      goodNight: 'Good night!', napTime: 'Time for a little nap…', goodMorning: 'Good morning!', nightNow: 'Look, it is night now!',
      duskHint: 'It is getting dark – you can go to bed in the hut! 🛏️',
      fallsFound: 'Splash! You found the Treetop Falls! 🌊',
      isleHint: 'Welcome to Treetop Island! Climb all the way up – a telescope is waiting at the very top! 🔭',
      takeScope: 'take the telescope 🔭',
      scopeTaken: 'The telescope is yours now! Press {key} to look through it – wherever you are. 🔭',
      climbDown: 'climb down the ladder', climbUp: 'climb up the ladder',
      petRaptor: 'pet the raptor', befriend: 'make friends with the big raptor', rideRaptor: 'ride the raptor', dismount: 'get off',
      raptorsSeen: 'Look, a raptor pack! Climb down the ladder to say hello. 🦖',
      raptorsHello: 'The raptors say hello! Pet them with {key}. The big one is shy – make friends with it! 💛',
      bigTrust: 'The big raptor trusts you now! Press {key} to ride it. 🦖💛',
      rideHint: 'W / S run · A / D turn · Shift sprint · Space jump · E get off',
      touchRideHint: 'Stick: run and turn · ⤒ jump · 🎡 get off',
      groundHint: 'You are on the ground! Explore – the ladder takes you back up. 🪜',
      edgeFoot: 'That is far enough – the mountains are too steep!',
      jam: 'jam with the band 🎵', bandSleeps: 'the band is sleeping 💤',
      bandAsleep: 'Shh… Paula and Anton are sleeping. Come back in the morning! 💤',
      bandHeard: 'Do you hear the music? The hill band is playing up on the lookout hill! 🎺🥁',
      bandMeet: 'Meet Paula Parasaurolophus and Anton Ankylosaurus! Press {key} to jam with them. 🎵',
      jamTitle: 'Hill Jam', jamHow: 'Tap when a bubble reaches its ring!',
      laneToot: 'Toot', laneBoom: 'Boom', laneTok: 'Tok',
      jamReady: 'Ready?', jamGo: 'Go!', jamGreat: 'Super!', jamGood: 'Good!',
      partRock: '🥁 Boom on the rock!', partRockTree: '🥁🌳 Boom and tok!', partListen: '👂 Listen to Paula…',
      partYourTurn: '🎺 Your turn – toot back!', partAll: '🎉 All together!', partFinale: '✨ Big finish!',
      jamResult3: 'Rock star! The band loves you!', jamResult2: 'Great jamming!', jamResult1: 'Nice! Want to jam again?',
      jamFirst: 'You are part of the hill band now! 🎵', jamBye: 'Come back and jam any time! 🎵',
      viewFoot: 'View: watch the kid', viewEyes: 'View: through your eyes',
      credits: 'Treetop Falls island: 3D model made with Meshy AI (meshy.ai)',
      viewFp: 'View: on the terrace', viewOrbit: 'View: watch the dino',
      soundOn: 'Sound on', soundOff: 'Sound off',
      tipView: 'Change view (C)', tipRoar: 'Dino call (R)', tipSound: 'Sound on / off (M)', tipPause: 'Pause (Esc)', tipJamStop: 'Stop jamming (E)', tipSpy: 'Telescope (T)', tipToot: 'Rexi toots (F)',
      winEgg: 'Psst… the egg in the hut is wiggling! Go and have a look! 🥚',
      eggHint: 'The egg in the hut is wiggling – go and have a look! 🥚',
      rexiHello: 'Look – a baby T-rex! Say hello to Rexi! 🦖💕',
      rexiFollows: 'Rexi follows you everywhere now! Press {key} and Rexi toots! 💨',
      toots: ['Pfffrt! 💨', 'Toot toot! 💨', 'Oops – Rexi tooted! 💨', 'Excuse me! 💨'],
      tootsRun: ['Pfffrt! 💨 Pee-yew – everybody runs away!', 'Toot! 💨 The dinos run off – what a smell!', 'Oops! 💨 Even the dinos hold their noses!'],
      controls: [
        ['W A S D', 'walk'], ['Mouse', 'look around'], ['Shift', 'run'], ['Space', 'jump'],
        ['E', 'wheel / telescope / bed / ladder / raptors / band'], ['A / D', 'steer (at the wheel)'], ['W / S', 'faster / slower (at the wheel)'],
        ['A S D', 'jam: toot / boom / tok'], ['T', 'your telescope (once you have found it)'], ['F', 'Rexi toots 💨', 'pet'], ['R', 'dino call'], ['C', 'change view'], ['M', 'sound on / off'], ['Esc', 'pause'],
      ],
      touchControls: [
        ['Stick', 'walk – steer at the wheel'], ['Swipe', 'look around'], ['🎡', 'wheel / telescope / bed / ladder / raptors / band'],
        ['＋ －', 'faster / slower'], ['⤒', 'jump'], ['📣', 'dino call'], ['🎥', 'change view'], ['🔭', 'your telescope (once you have found it)'], ['💨', 'Rexi toots', 'pet'], ['🎺 🥁 🌳', 'jam with the band'],
      ],
    },
    de: {
      subtitle: 'Der Dino-Ritt',
      intro: 'Klettere an Bord des freundlichen Riesen! Lauf auf der Terrasse herum, übernimm das Steuerrad und lenke den Dino durch das Tal. Findest du alle goldenen Sterne?',
      play: '▶ Los geht’s', resume: '▶ Weiter', paused: 'Pause', loading: 'Lädt…',
      steer: 'Lenken', speed: 'Tempo',
      gears: ['Stopp', 'Langsam', 'Gehen', 'Schnell'],
      takeWheel: 'Steuerrad übernehmen', leaveWheel: 'Steuerrad loslassen', useScope: 'durchs Fernrohr schauen', leaveScope: 'Fernrohr loslassen',
      helmHint: 'A / D zum Lenken · W / S für schneller oder langsamer',
      touchHelmHint: 'Stick links / rechts zum Lenken · ＋ / － für das Tempo',
      startHint: 'Geh nach vorne zum Steuerrad und drücke E!',
      touchStartHint: 'Geh nach vorne zum Steuerrad und tippe auf 🎡!',
      starFound: 'Stern gefunden! {n} / {t}',
      allFound: 'Du hast alle Sterne gefunden!', allFoundSub: 'Super gemacht, Dino-Kapitän!',
      keep: 'Weiter erkunden', again: 'Nochmal spielen',
      edge: 'Der Dino möchte im Tal bleiben – dreh um!',
      blocked: 'Da ist etwas im Weg – lenk drumherum!',
      ctrlLabel: 'Steuerung', ctrlKeys: 'Tastatur + Maus', ctrlTouch: 'Touch (Tablet)',
      goToBed: 'schlafen gehen', getUp: 'aufstehen',
      goodNight: 'Gute Nacht!', napTime: 'Zeit für ein kleines Nickerchen…', goodMorning: 'Guten Morgen!', nightNow: 'Schau, jetzt ist es Nacht!',
      duskHint: 'Es wird dunkel – im Häuschen kannst du ins Bett gehen! 🛏️',
      fallsFound: 'Platsch! Du hast den Baumhaus-Wasserfall gefunden! 🌊',
      isleHint: 'Willkommen auf der Baumhaus-Insel! Kletter ganz nach oben – dort wartet ein Fernrohr auf dich! 🔭',
      takeScope: 'das Fernrohr mitnehmen 🔭',
      scopeTaken: 'Jetzt gehört das Fernrohr dir! Drücke {key}, um hindurchzuschauen – egal, wo du bist. 🔭',
      climbDown: 'die Leiter hinunterklettern', climbUp: 'die Leiter hinaufklettern',
      petRaptor: 'den Raptor streicheln', befriend: 'mit dem großen Raptor Freundschaft schließen', rideRaptor: 'auf dem Raptor reiten', dismount: 'absteigen',
      raptorsSeen: 'Schau, ein Raptor-Rudel! Klettere die Leiter hinunter und sag Hallo. 🦖',
      raptorsHello: 'Die Raptoren sagen Hallo! Streichle sie mit {key}. Der Große ist schüchtern – schließ Freundschaft mit ihm! 💛',
      bigTrust: 'Der große Raptor vertraut dir jetzt! Drücke {key}, um auf ihm zu reiten. 🦖💛',
      rideHint: 'W / S laufen · A / D drehen · Umschalt sprinten · Leertaste springen · E absteigen',
      touchRideHint: 'Stick: laufen und drehen · ⤒ springen · 🎡 absteigen',
      groundHint: 'Du bist unten am Boden! Schau dich um – die Leiter bringt dich wieder hoch. 🪜',
      edgeFoot: 'Weiter geht es nicht – die Berge sind zu steil!',
      jam: 'mit der Band jammen 🎵', bandSleeps: 'die Band schläft 💤',
      bandAsleep: 'Psst… Paula und Anton schlafen. Komm morgen früh wieder! 💤',
      bandHeard: 'Hörst du die Musik? Oben auf dem Aussichtshügel spielt die Hügel-Band! 🎺🥁',
      bandMeet: 'Das sind Paula Parasaurolophus und Anton Ankylosaurus! Drücke {key}, um mit ihnen zu jammen. 🎵',
      jamTitle: 'Hügel-Jam', jamHow: 'Tippe, wenn eine Blase in ihren Ring fällt!',
      laneToot: 'Tröt', laneBoom: 'Bumm', laneTok: 'Tock',
      jamReady: 'Bereit?', jamGo: 'Los!', jamGreat: 'Super!', jamGood: 'Gut!',
      partRock: '🥁 Bumm auf den Stein!', partRockTree: '🥁🌳 Bumm und Tock!', partListen: '👂 Hör Paula zu…',
      partYourTurn: '🎺 Du bist dran – tröte zurück!', partAll: '🎉 Alle zusammen!', partFinale: '✨ Großes Finale!',
      jamResult3: 'Rockstar! Die Band liebt dich!', jamResult2: 'Toll gejammt!', jamResult1: 'Schön! Nochmal jammen?',
      jamFirst: 'Jetzt gehörst du zur Hügel-Band! 🎵', jamBye: 'Komm jederzeit wieder zum Jammen! 🎵',
      viewFoot: 'Ansicht: Kind von außen', viewEyes: 'Ansicht: mit deinen Augen',
      credits: 'Baumhaus-Insel: 3D-Modell erstellt mit Meshy AI (meshy.ai)',
      viewFp: 'Ansicht: auf der Terrasse', viewOrbit: 'Ansicht: Dino von außen',
      soundOn: 'Ton an', soundOff: 'Ton aus',
      tipView: 'Ansicht wechseln (C)', tipRoar: 'Dino-Ruf (R)', tipSound: 'Ton an / aus (M)', tipPause: 'Pause (Esc)', tipJamStop: 'Aufhören (E)', tipSpy: 'Fernrohr (T)', tipToot: 'Rexi pupst (F)',
      winEgg: 'Psst… das Ei im Häuschen wackelt! Geh schnell nachschauen! 🥚',
      eggHint: 'Das Ei im Häuschen wackelt – geh schnell nachschauen! 🥚',
      rexiHello: 'Schau – ein Baby-T-Rex! Sag Hallo zu Rexi! 🦖💕',
      rexiFollows: 'Rexi folgt dir jetzt überallhin! Drück {key}, dann pupst Rexi! 💨',
      toots: ['Pffffrt! 💨', 'Pups! 💨', 'Hoppla – Rexi hat gepupst! 💨', 'Entschuldigung! 💨'],
      tootsRun: ['Pffffrt! 💨 Puh – alle laufen weg!', 'Pups! 💨 Die Dinos rennen davon – was für ein Gestank!', 'Hoppla! 💨 Sogar die Dinos halten sich die Nase zu!'],
      controls: [
        ['W A S D', 'laufen'], ['Maus', 'umschauen'], ['Umschalt', 'rennen'], ['Leertaste', 'springen'],
        ['E', 'Steuerrad / Fernrohr / Bett / Leiter / Raptoren / Band'], ['A / D', 'lenken (am Steuerrad)'], ['W / S', 'schneller / langsamer (am Steuerrad)'],
        ['A S D', 'jammen: Tröt / Bumm / Tock'], ['T', 'dein Fernrohr (wenn du es gefunden hast)'], ['F', 'Rexi pupst 💨', 'pet'], ['R', 'Dino-Ruf'], ['C', 'Ansicht wechseln'], ['M', 'Ton an / aus'], ['Esc', 'Pause'],
      ],
      touchControls: [
        ['Stick', 'laufen – am Steuerrad lenken'], ['Wischen', 'umschauen'], ['🎡', 'Steuerrad / Fernrohr / Bett / Leiter / Raptoren / Band'],
        ['＋ －', 'schneller / langsamer'], ['⤒', 'springen'], ['📣', 'Dino-Ruf'], ['🎥', 'Ansicht wechseln'], ['🔭', 'dein Fernrohr (wenn du es gefunden hast)'], ['💨', 'Rexi pupst', 'pet'], ['🎺 🥁 🌳', 'mit der Band jammen'],
      ],
    },
  };

  function drawStar(ctx, x, y, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(90,60,0,0.85)';
    ctx.stroke();
  }

  class HUD {
    constructor(lang, isTouch) {
      this.lang = TEXT[lang] ? lang : 'en';
      this.isTouch = false;
      this.toastT = 0;
      this.onGear = null;
      this.overlayKind = 'start';
      this.ready = false;
      this.hudHidden = true;
      this.lastPrompt = null;
      this.gearBtns = [];
      const icons = ['🛑', '🐢', '🦕', '💨'];
      for (let i = 0; i < 4; i++) {
        const b = document.createElement('button');
        b.className = 'gear';
        b.innerHTML = '<span class="ic">' + icons[i] + '</span><span class="tx"></span>';
        b.addEventListener('click', () => this.onGear && this.onGear(i));
        $('gears').appendChild(b);
        this.gearBtns.push(b);
      }
      document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => this.setLang(b.dataset.lang)));
      document.querySelectorAll('.ctrl-switch button').forEach((b) => b.addEventListener('click', () => this.chooseControls(b.dataset.ctrl === 'touch')));
      this.onControls = null;
      let saved = null;
      try { saved = localStorage.getItem('argentino-controls'); } catch (e) { /* ignore */ }
      this.userChoice = saved === 'touch' || saved === 'keys'; // an explicit choice in the menu beats auto-detection
      this.mapCtx = $('minimap').getContext('2d');
      this.setTouch(this.userChoice ? saved === 'touch' : !!isTouch);
    }
    t(k) { return TEXT[this.lang][k]; }
    setLang(l) {
      if (!TEXT[l]) return;
      this.lang = l;
      try { localStorage.setItem('argentino-lang', l); } catch (e) { /* ignore */ }
      this.applyTexts();
    }
    chooseControls(touchOn) {
      this.userChoice = true;
      try { localStorage.setItem('argentino-controls', touchOn ? 'touch' : 'keys'); } catch (e) { /* ignore */ }
      this.setTouch(touchOn);
      if (this.onControls) this.onControls(touchOn);
    }
    setTouch(on) {
      this.isTouch = on;
      document.body.classList.toggle('touch', on);
      $('touch').classList.toggle('hidden', !on || this.hudHidden);
      this.applyTexts();
    }
    applyTexts() {
      document.documentElement.lang = this.lang;
      document.title = 'Argentino – ' + this.t('subtitle');
      document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = this.t(el.dataset.i18n); });
      document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = this.t(el.dataset.i18nTitle); });
      this.gearBtns.forEach((b, i) => { b.querySelector('.tx').textContent = this.t('gears')[i]; });
      document.querySelectorAll('.lang button').forEach((b) => b.classList.toggle('active', b.dataset.lang === this.lang));
      document.querySelectorAll('.ctrl-switch button').forEach((b) => b.classList.toggle('active', (b.dataset.ctrl === 'touch') === this.isTouch));
      const list = (this.isTouch ? this.t('touchControls') : this.t('controls')).filter((r) => r[2] !== 'pet' || this.pet); // Rexi's key only once it has hatched
      $('controls').innerHTML = list.map((r) => {
        const keys = r[0].split(' ').map((k) => (k === '/' ? '/' : '<span class="key">' + k + '</span>')).join(' ');
        return '<span class="k">' + keys + '</span><span>' + r[1] + '</span>';
      }).join('');
      $('play').textContent = !this.ready ? this.t('loading') : this.overlayKind === 'pause' ? this.t('resume') : this.t('play');
      $('overlay-sub').textContent = this.overlayKind === 'pause' ? this.t('paused') : this.t('subtitle');
      this.lastPrompt = null;
    }
    setReady() {
      this.ready = true;
      $('play').disabled = false;
      this.applyTexts();
    }
    showHud(on) {
      this.hudHidden = !on;
      $('hud').classList.toggle('hidden', !on);
      $('touch').classList.toggle('hidden', !on || !this.isTouch);
    }
    showOverlay(kind) {
      this.overlayKind = kind;
      $('overlay').classList.remove('hidden');
      this.showHud(kind === 'pause');
      this.applyTexts();
    }
    hideOverlay() {
      $('overlay').classList.add('hidden');
      this.showHud(true);
    }
    showWin(on) { $('win').classList.toggle('hidden', !on); }
    // Rexi has hatched: its 💨 buttons and its key in the controls list
    setPet(on) {
      this.pet = !!on;
      $('btn-toot').classList.toggle('hidden', !on);
      $('t-toot').classList.toggle('hidden', !on);
      this.applyTexts();
    }
    hintToot(on) {
      $('btn-toot').classList.toggle('active', !!on);
      $('t-toot').classList.toggle('glow', !!on);
    }
    pick(k) { const a = this.t(k); return a[(Math.random() * a.length) | 0]; }
    toast(msg, secs) {
      const el = $('toast');
      el.textContent = msg;
      el.classList.add('show');
      this.toastT = secs || 2.6;
    }
    setStars(n, total, bump) {
      $('star-count').textContent = n;
      $('star-total').textContent = total;
      if (bump) {
        const el = $('stars');
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      }
    }
    setClock(text, icon) {
      if (text !== this.lastClock) { $('clock-time').textContent = text; this.lastClock = text; }
      if (icon !== this.lastClockIcon) { $('clock-icon').textContent = icon; this.lastClockIcon = icon; }
    }
    sleepMessage(text, icon) {
      $('sleep-text').textContent = text;
      $('sleep-icon').textContent = icon;
    }
    setSleepFade(v) {
      const el = $('sleep');
      el.classList.toggle('hidden', v <= 0.001);
      el.style.opacity = G.clamp(v, 0, 1).toFixed(3);
    }
    // s: {mode, nearest, canGetUp, gear, steer, view}
    update(dt, s) {
      if (this.toastT > 0) {
        this.toastT -= dt;
        if (this.toastT <= 0) $('toast').classList.remove('show');
      }
      const key = this.isTouch ? '<span class="key">🎡</span>' : '<span class="key">E</span>';
      const use = { helm: 'takeWheel', scope: 'useScope', bed: 'goToBed', ladderDown: 'climbDown', ladderUp: 'climbUp', petRaptor: 'petRaptor', befriend: 'befriend', ride: 'rideRaptor', jam: 'jam', bandSleeps: 'bandSleeps', takeScope: 'takeScope' };
      const looking = s.mode === 'scope' || s.mode === 'spy';
      let html = '';
      if ((s.mode === 'walk' || s.mode === 'ground') && s.nearest) html = key + ' ' + (s.label || this.t(use[s.nearest]));
      else if (s.mode === 'ride' && s.canDismount) html = key + ' ' + this.t('dismount');
      else if (s.mode === 'helm') html = key + ' ' + this.t('leaveWheel');
      else if (looking) html = key + ' ' + this.t('leaveScope');
      else if (s.mode === 'sleep' && s.canGetUp) html = key + ' ' + this.t('getUp');
      if (html !== this.lastPrompt) {
        $('prompt').innerHTML = html;
        $('prompt').classList.toggle('hidden', !html);
        this.lastPrompt = html;
      }
      $('helm-panel').classList.toggle('hidden', s.mode !== 'helm');
      if (s.mode === 'helm') {
        $('steer-knob').style.left = 50 + s.steer * 44 + '%';
        this.gearBtns.forEach((b, i) => b.classList.toggle('active', i === s.gear));
      }
      $('crosshair').classList.toggle('hidden', s.view !== 'fp' || looking || s.mode === 'sleep');
      $('scope-vignette').classList.toggle('hidden', !looking || s.view !== 'fp');
      $('t-use').classList.toggle('glow', ((s.mode === 'walk' || s.mode === 'ground') && !!s.nearest) || (s.mode === 'sleep' && !!s.canGetUp) || looking); // looking: it is the way out
      $('btn-spy').classList.toggle('active', s.mode === 'spy');
    }

    // heading-up minimap around the focus (the dino, or the kid on foot); the arrow always points up
    drawMinimap(world, focus, others, bg, range, home, marks) {
      const ctx = this.mapCtx, S = ctx.canvas.width, R = S / 2, VIEW = focus.kid ? 60 : 85, ppm = (R - 4) / VIEW;
      const k = ppm / (bg.width / (range * 2)), rot = focus.heading + Math.PI;
      ctx.clearRect(0, 0, S, S);
      ctx.save();
      ctx.beginPath();
      ctx.arc(R, R, R - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#8a8070';
      ctx.fillRect(0, 0, S, S);
      ctx.translate(R, R);
      ctx.rotate(rot);
      const u = (focus.x / (range * 2) + 0.5) * bg.width, v = (focus.z / (range * 2) + 0.5) * bg.height;
      ctx.drawImage(bg, -u * k, -v * k, bg.width * k, bg.height * k);
      for (const o of others) {
        ctx.beginPath();
        ctx.arc((o.x - focus.x) * ppm, (o.z - focus.z) * ppm, 5 + 6 * o.s, 0, Math.PI * 2);
        ctx.fillStyle = '#d9c79a';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(60,50,30,0.8)';
        ctx.stroke();
      }
      if (marks) for (const m of marks) { // the raptor pack, the hill band (♪, stays on the map edge when far away)
        let mx = (m.x - focus.x) * ppm, mz = (m.z - focus.z) * ppm;
        if (m.edge) {
          const len = Math.hypot(mx, mz), lim = R - 16;
          if (len > lim) { mx *= lim / len; mz *= lim / len; }
        }
        ctx.beginPath();
        ctx.arc(mx, mz, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();
        if (m.glyph) {
          ctx.save();
          ctx.translate(mx, mz);
          ctx.rotate(-rot);
          ctx.font = 'bold ' + Math.round(m.r * 1.5) + 'px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fff';
          ctx.fillText(m.glyph, 0, 1);
          ctx.restore();
        }
      }
      if (home) { // your own dino, while you walk around on foot (stays on the map edge when far away)
        let dx = (home.x - focus.x) * ppm, dz = (home.z - focus.z) * ppm;
        const len = Math.hypot(dx, dz), lim = R - 16;
        if (len > lim) { dx *= lim / len; dz *= lim / len; }
        ctx.beginPath();
        ctx.arc(dx, dz, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#ff9f43';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      for (const st of world.stars) {
        if (st.collected) continue;
        let dx = (st.x - focus.x) * ppm, dz = (st.z - focus.z) * ppm;
        const len = Math.hypot(dx, dz), lim = R - 16;
        let size = 14;
        if (len > lim) { dx *= lim / len; dz *= lim / len; size = 10; }
        drawStar(ctx, dx, dz, size, '#ffd23a');
      }
      ctx.restore();
      ctx.save();
      ctx.translate(R, R);
      if (focus.kid) ctx.scale(0.75, 0.75); // on foot: a smaller arrow for the kid
      ctx.beginPath();
      ctx.moveTo(0, -17); ctx.lineTo(12, 13); ctx.lineTo(0, 6); ctx.lineTo(-12, 13);
      ctx.closePath();
      ctx.fillStyle = focus.kid ? '#3b8de0' : '#ff5a3c';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.restore();
      const nx = R + Math.sin(rot) * (R - 20), ny = R - Math.cos(rot) * (R - 20);
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText('N', nx, ny);
      ctx.fillStyle = '#fff';
      ctx.fillText('N', nx, ny);
    }
  }

  // on-screen controls; pointer events, so they work with fingers, pens and the mouse
  class TouchControls {
    constructor(canvas, isActive) {
      this.isActive = isActive || (() => true);
      this.joyX = 0; this.joyY = 0; this.lookDX = 0; this.lookDY = 0;
      this.edges = {};
      this.joyId = null; this.lookId = null; this.last = { x: 0, y: 0 }; this.flick = false;
      const joy = $('joy'), knob = $('joy-knob');
      this.setKnob = (x, y) => { knob.style.transform = 'translate(' + x * 48 + 'px,' + y * 48 + 'px)'; };
      const capture = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* ignore */ } };
      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.joyId = e.pointerId;
        this.joyRect = joy.getBoundingClientRect();
        capture(joy, e.pointerId);
        this.moveJoy(e);
      });
      joy.addEventListener('pointermove', (e) => { if (e.pointerId === this.joyId) this.moveJoy(e); });
      const joyEnd = (e) => { if (e.pointerId === this.joyId) this.releaseJoy(); };
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(ev, joyEnd);
      // dragging anywhere on the 3D view looks around
      canvas.addEventListener('pointerdown', (e) => {
        if (!this.isActive() || this.lookId !== null) return;
        e.preventDefault();
        this.lookId = e.pointerId;
        this.last = { x: e.clientX, y: e.clientY };
        capture(canvas, e.pointerId);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.lookId) return;
        this.lookDX += e.clientX - this.last.x;
        this.lookDY += e.clientY - this.last.y;
        this.last = { x: e.clientX, y: e.clientY };
      });
      const lookEnd = (e) => { if (e.pointerId === this.lookId) this.lookId = null; };
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, lookEnd);
      const map = [['t-use', 'use'], ['t-jump', 'jump'], ['t-roar', 'roar'], ['t-faster', 'faster'], ['t-slower', 'slower'], ['t-view', 'view'], ['t-toot', 'toot']];
      for (const m of map) $(m[0]).addEventListener('pointerdown', (e) => { e.preventDefault(); this.edges[m[1]] = true; });
    }
    releaseJoy() {
      this.joyId = null;
      this.joyX = this.joyY = 0;
      this.setKnob(0, 0);
    }
    reset() {
      this.releaseJoy();
      this.lookId = null;
      this.lookDX = this.lookDY = 0;
      this.edges = {};
    }
    moveJoy(t) {
      const r = this.joyRect, rad = r.width / 2;
      let dx = (t.clientX - (r.left + rad)) / rad, dy = (t.clientY - (r.top + rad)) / rad;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      this.joyX = dx;
      this.joyY = -dy;
      this.setKnob(dx, dy);
    }
    take(key) {
      const v = !!this.edges[key];
      this.edges[key] = false;
      return v;
    }
  }

  G.TEXT = TEXT;
  G.HUD = HUD;
  G.TouchControls = TouchControls;
})();
