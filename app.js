/* ── Config ── */

const TIMER_SECONDS = 600; // 10 minutes
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 20;

/* ── Randomness ──
   Every random choice (secret word, spies) comes from the browser's cryptographic RNG.
   Nothing is seeded or remembered between rounds, so each round is an independent, uniform draw. */

function randomInt(n) {
    var c = window.crypto;
    if (c && c.getRandomValues) {
        // Rejection sampling: drop the top sliver of the 32-bit range so every result is equally likely.
        var limit = Math.floor(0x100000000 / n) * n;
        var buf = new Uint32Array(1);
        do { c.getRandomValues(buf); } while (buf[0] >= limit);
        return buf[0] % n;
    }
    return Math.floor(Math.random() * n);
}

// Fisher–Yates shuffle; returns a new array.
function shuffled(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
        var j = randomInt(i + 1);
        var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}

/* ── Word Lists ──
   locations.txt / countries.txt hold one word per line as "English | فارسی".
   Blank lines and lines starting with # are ignored; a line without a translation is used for both languages. */

var WORDS = { places: [], countries: [] };
var wordsPromise = null;

function parseWordList(text) {
    var out = [];
    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line || line.charAt(0) === '#') continue;
        var parts = line.split('|');
        var en = parts[0].trim();
        var fa = (parts[1] || '').trim();
        if (en || fa) out.push({ en: en || fa, fa: fa || en });
    }
    return out;
}

function loadWords() {
    if (!wordsPromise) {
        var get = function (url) {
            return fetch(url).then(function (r) {
                if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
                return r.text();
            });
        };
        wordsPromise = Promise.all([get('locations.txt'), get('countries.txt')]).then(function (texts) {
            WORDS.places = parseWordList(texts[0]);
            WORDS.countries = parseWordList(texts[1]);
            return WORDS;
        }, function (err) {
            wordsPromise = null; // let the next attempt retry
            throw err;
        });
    }
    return wordsPromise;
}

/* ── Word category (Places / Countries). Persisted; chosen on the setup screen. ── */

var MODE = (function () {
    try {
        var m = localStorage.getItem('spy-mode');
        if (m === 'places' || m === 'countries') return m;
    } catch (e) {}
    return 'places';
})();

function setMode(mode) {
    MODE = mode;
    try { localStorage.setItem('spy-mode', mode); } catch (e) {}
}

/* ── Language state ── */

var LANG = (function () {
    try {
        var s = localStorage.getItem('spy-lang');
        if (s === 'en' || s === 'fa') return s;
    } catch (e) {}
    return 'fa';
})();

function T() { return STR[LANG]; }

// A word in the current language.
function wordText(w) { return w[LANG] || w.en; }

// Locale-aware number formatting (Persian digits for fa, Western for en)
function num(n) {
    var s = String(n);
    if (LANG === 'fa') {
        return s.replace(/\d/g, function (d) {
            return '۰۱۲۳۴۵۶۷۸۹'[d];
        });
    }
    return s;
}

function spyLabel(multi) { return multi ? T().spies : T().spy; }

function setLang(lang) {
    LANG = lang;
    try { localStorage.setItem('spy-lang', lang); } catch (e) {}
    applyDocLang();
}

function applyDocLang() {
    var html = document.documentElement;
    html.setAttribute('lang', LANG);
    html.setAttribute('dir', LANG === 'fa' ? 'rtl' : 'ltr');
    document.title = T().docTitle;
}

/* ── Translations ── */

const STR = {
    fa: {
        catLabel: 'نوع کلمات',
        catPlaces: 'مکان\u200cها',
        catCountries: 'کشورها',
        chooseSpiesN: function (n) { return num(n) + ' مظنون را انتخاب کنید'; },
        voteProgress: function (sel, total) { return num(sel) + ' از ' + num(total) + ' انتخاب شد'; },
        wrongAccusation: 'شناسایی درست نبود!',
        loadError: 'فهرست کلمات بارگیری نشد. اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.',
        docTitle: 'بازی جاسوس',
        sep: '، ',
        // Home
        homeTitle: 'بازی جاسوس',
        homeSubtitle: 'بازی گروهی حدس کلمه',
        startGame: 'شروع بازی',
        homeInfo: function () { return num(MIN_PLAYERS) + ' تا ' + num(MAX_PLAYERS) + ' نفر • یک گوشی'; },
        // Setup
        setupTitle: 'تنظیمات بازی',
        setupSubtitle: 'تعداد و نام بازیکنان',
        playerCount: 'تعداد بازیکنان',
        spyCount: 'تعداد جاسوس\u200cها',
        letsGo: 'بزن بریم!',
        back: 'بازگشت',
        playerName: function (n) { return 'بازیکن ' + num(n); },
        // Role reveal
        progress: function (cur, total) { return num(cur) + ' از ' + num(total); },
        passPhoneTo: 'گوشی را بدهید به',
        onlyPlayerSees: 'فقط خود بازیکن صفحه را ببیند',
        ready: 'آماده\u200cام',
        tapCard: 'روی کارت بزنید',
        tapToSeeRole: 'برای دیدن نقش بزنید',
        yourRole: 'نقش شما',
        spy: 'جاسوس',
        spies: 'جاسوس\u200cها',
        spyHint: 'کلمه مخفی را نمی\u200cدانید!',
        citizen: 'شهروند',
        gotIt: 'فهمیدم',
        // Playing
        discuss: 'بحث کنید!',
        timeRemaining: 'زمان باقیمانده',
        vote: 'رأی\u200cگیری',
        spyRevealsSelf: 'جاسوس خودش را لو می\u200cدهد',
        // Voting
        whoIsSpy: 'چه کسی جاسوس است؟',
        chooseSpy: 'فردی که فکر می\u200cکنید جاسوس است را انتخاب کنید',
        confirm: 'تأیید',
        backToGame: 'بازگشت به بازی',
        // Spy guess
        caughtTitle: function (multi) { return '🕵️ ' + spyLabel(multi) + ' پیدا شد!'; },
        caughtSubtitle: function (names, multi) {
            return multi
                ? names + ' جاسوس بودند! اما یک شانس آخر برای حدس کلمه دارند.'
                : names + ' جاسوس بود! اما یک شانس آخر برای حدس کلمه دارد.';
        },
        timeoutTitle: '⏰ وقت تمام شد!',
        timeoutSubtitle: function (multi) {
            return multi ? 'جاسوس\u200cها باید کلمه مخفی را حدس بزنند.' : 'جاسوس باید کلمه مخفی را حدس بزند.';
        },
        revealTitle: function (multi) { return '🕵️ ' + spyLabel(multi) + ' لو رفت!'; },
        revealSubtitle: function (names, multi) {
            return multi
                ? names + ' جاسوس هستند و می\u200cخواهند کلمه را حدس بزنند.'
                : names + ' جاسوس است و می\u200cخواهد کلمه را حدس بزند.';
        },
        guessQ: '، کلمه مخفی کدام است؟',
        thatsTheWord: 'این کلمه است!',
        // Result
        spyWinTitle: function (multi) { return multi ? 'جاسوس\u200cها برنده شدند!' : 'جاسوس برنده شد!'; },
        citizensWinTitle: 'شهروندان برنده شدند!',
        spyResultLabel: function (multi) { return multi ? 'جاسوس\u200cها:' : 'جاسوس:'; },
        secretWordLabel: 'کلمه مخفی:',
        newGame: 'بازی جدید',
        home: 'صفحه اصلی',
        notSpyMsg: function (name) { return name + ' جاسوس نبود!'; },
        spyGuessedRightMsg: function (multi) {
            return multi ? 'جاسوس\u200cها کلمه مخفی را درست حدس زدند!' : 'جاسوس کلمه مخفی را درست حدس زد!';
        },
        spyGuessedWrongMsg: function (multi) {
            return multi ? 'جاسوس\u200cها کلمه مخفی را اشتباه حدس زدند!' : 'جاسوس کلمه مخفی را اشتباه حدس زد!';
        }
    },
    en: {
        catLabel: 'Word Type',
        catPlaces: 'Places',
        catCountries: 'Countries',
        chooseSpiesN: function (n) { return 'Select ' + num(n) + ' suspects'; },
        voteProgress: function (sel, total) { return num(sel) + ' of ' + num(total) + ' selected'; },
        wrongAccusation: "That's not the right set of spies!",
        loadError: "Couldn't load the word list. Check your connection and try again.",
        docTitle: 'Spy Game',
        sep: ', ',
        // Home
        homeTitle: 'Spy Game',
        homeSubtitle: 'A party word-guessing game',
        startGame: 'Start Game',
        homeInfo: function () { return num(MIN_PLAYERS) + ' to ' + num(MAX_PLAYERS) + ' players • One phone'; },
        // Setup
        setupTitle: 'Game Setup',
        setupSubtitle: 'Number and names of players',
        playerCount: 'Number of Players',
        spyCount: 'Number of Spies',
        letsGo: "Let's go!",
        back: 'Back',
        playerName: function (n) { return 'Player ' + num(n); },
        // Role reveal
        progress: function (cur, total) { return num(cur) + ' of ' + num(total); },
        passPhoneTo: 'Pass the phone to',
        onlyPlayerSees: 'Only this player should look at the screen',
        ready: "I'm ready",
        tapCard: 'Tap the card',
        tapToSeeRole: 'Tap to see your role',
        yourRole: 'Your role',
        spy: 'Spy',
        spies: 'Spies',
        spyHint: "You don't know the secret word!",
        citizen: 'Citizen',
        gotIt: 'Got it',
        // Playing
        discuss: 'Discuss!',
        timeRemaining: 'Time remaining',
        vote: 'Vote',
        spyRevealsSelf: 'The spy reveals themselves',
        // Voting
        whoIsSpy: 'Who is the spy?',
        chooseSpy: 'Choose the person you think is the spy',
        confirm: 'Confirm',
        backToGame: 'Back to game',
        // Spy guess
        caughtTitle: function (multi) { return '🕵️ ' + spyLabel(multi) + ' caught!'; },
        caughtSubtitle: function (names, multi) {
            return names + (multi ? ' were the spies!' : ' was the spy!') + ' But they get one last chance to guess the word.';
        },
        timeoutTitle: "⏰ Time's up!",
        timeoutSubtitle: function (multi) { return 'The ' + spyLabel(multi).toLowerCase() + ' must guess the secret word.'; },
        revealTitle: function (multi) { return '🕵️ ' + spyLabel(multi) + ' revealed!'; },
        revealSubtitle: function (names, multi) {
            return names + (multi ? ' are the spies and want to guess the word.' : ' is the spy and wants to guess the word.');
        },
        guessQ: ', what is the secret word?',
        thatsTheWord: "That's the word!",
        // Result
        spyWinTitle: function (multi) { return multi ? 'The spies win!' : 'The spy wins!'; },
        citizensWinTitle: 'The citizens win!',
        spyResultLabel: function (multi) { return multi ? 'Spies:' : 'Spy:'; },
        secretWordLabel: 'Secret word:',
        newGame: 'New Game',
        home: 'Home',
        notSpyMsg: function (name) { return name + ' was not the spy!'; },
        spyGuessedRightMsg: function (multi) {
            return multi ? 'The spies guessed the secret word correctly!' : 'The spy guessed the secret word correctly!';
        },
        spyGuessedWrongMsg: function (multi) {
            return multi ? 'The spies guessed the secret word wrong!' : 'The spy guessed the secret word wrong!';
        }
    }
};

/* ── Helpers ── */

// HTML-escape text for both element content and quoted attribute values.
function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}

function defaultSpyCount(playerCount) {
    if (playerCount <= 8) return 1;
    if (playerCount <= 14) return 2;
    return 3;
}

/* ── Game ── */

function SpyGame() {
    this.app = document.getElementById('app');
    this.screenEl = null;      // the current screen element
    this.view = null;          // name of the current view
    this.render = null;        // redraws the current view in place (used by the language switch)
    this.playerCount = 4;
    this.players = [];         // names as typed; '' means "use the default Player N label"
    this.spyIndices = [];
    this.spyCount = 1;
    this.words = [];           // word list of the current round ({ en, fa } entries)
    this.secretIndex = -1;     // index of the secret word in this.words
    this.timeLeft = TIMER_SECONDS;
    this.timerInterval = null;
    this.timerStartTime = 0;
    this.timerStartValue = 0;
    this.currentRevealIndex = 0;
    this.revealFlipped = false;
    this.selectedVotes = [];
    this.selectedWord = -1;    // index into this.words picked on the spy-guess screen
    this.guessContext = null;  // 'caught' | 'timeout' | 'reveal'
    this.result = null;        // { winner: 'spy' | 'locals', message: function returning HTML }
    this.loadingWords = false;
    applyDocLang();
    this.buildLangSwitch();
    loadWords().catch(function () {}); // retried on start if this fails
    this.showHome();
}

// Display name of player i in the current language.
SpyGame.prototype.playerName = function (i) {
    return (this.players[i] || '').trim() || T().playerName(i + 1);
};

// Escaped name, isolated so a Latin name inside a Persian sentence (or vice versa) keeps its order.
SpyGame.prototype.nameHtml = function (i) {
    return '<bdi>' + esc(this.playerName(i)) + '</bdi>';
};

SpyGame.prototype.spyNamesHtml = function () {
    var self = this;
    return this.spyIndices.map(function (i) { return self.nameHtml(i); }).join(T().sep);
};

SpyGame.prototype.secretWordText = function () {
    return wordText(this.words[this.secretIndex]);
};

/* ── Language switch (segmented control, visible on every screen) ── */

SpyGame.prototype.buildLangSwitch = function () {
    var el = document.createElement('div');
    el.className = 'lang-switch';
    document.body.appendChild(el);
    this.langSwitchEl = el;
    this.renderLangSwitch();
};

SpyGame.prototype.renderLangSwitch = function () {
    var self = this;
    var el = this.langSwitchEl;
    el.innerHTML =
        '<button class="lang-btn' + (LANG === 'fa' ? ' active' : '') + '" data-lang="fa">فارسی</button>' +
        '<button class="lang-btn' + (LANG === 'en' ? ' active' : '') + '" data-lang="en">English</button>';
    var btns = el.querySelectorAll('.lang-btn');
    for (var i = 0; i < btns.length; i++) {
        (function (btn) {
            btn.onclick = function () {
                var lang = btn.dataset.lang;
                if (lang === LANG) return;
                setLang(lang);
                self.renderLangSwitch();
                if (self.render) self.render(true);
            };
        })(btns[i]);
    }
};

/* ── Views ──
   go() enters a view; the view's render function draws it from the game state, so the language
   switch can redraw any screen in place without losing progress (flipped card, votes, timer...). */

SpyGame.prototype.go = function (view, renderFn) {
    var self = this;
    this.view = view;
    this.render = function (instant) { renderFn.call(self, instant); };
    this.render(false);
};

SpyGame.prototype.$ = function (sel) { return this.screenEl ? this.screenEl.querySelector(sel) : null; };
SpyGame.prototype.$$ = function (sel) { return this.screenEl ? this.screenEl.querySelectorAll(sel) : []; };

SpyGame.prototype.showScreen = function (html, center, instant) {
    var prev = this.screenEl;
    var el = document.createElement('div');
    el.className = 'screen' + (center ? ' screen-center' : '');
    el.innerHTML = html;
    this.screenEl = el;

    if (instant && prev && prev.parentNode === this.app) {
        // Same view redrawn (language change): swap in place without animation and keep scroll positions.
        var scrolls = {};
        var olds = prev.querySelectorAll('[data-scroll]');
        for (var i = 0; i < olds.length; i++) scrolls[olds[i].dataset.scroll] = olds[i].scrollTop;
        var top = prev.scrollTop;
        el.classList.add('active', 'redrawn');
        this.app.replaceChild(el, prev);
        el.scrollTop = top;
        var news = el.querySelectorAll('[data-scroll]');
        for (var j = 0; j < news.length; j++) {
            if (scrolls[news[j].dataset.scroll] != null) news[j].scrollTop = scrolls[news[j].dataset.scroll];
        }
        return el;
    }

    this.app.appendChild(el);
    void el.offsetHeight;
    requestAnimationFrame(function () {
        if (prev) {
            prev.classList.remove('active');
            setTimeout(function () { if (prev.parentNode) prev.remove(); }, 400);
        }
        el.classList.add('active');
    });
    return el;
};

/* ── Home ── */

SpyGame.prototype.showHome = function () {
    this.stopTimer();
    this.go('home', this.renderHome);
};

SpyGame.prototype.renderHome = function (instant) {
    var self = this;
    var s = this.showScreen(
        '<div class="home-content">' +
            '<div class="spy-emoji">🕵️</div>' +
            '<h1 class="home-title">' + T().homeTitle + '</h1>' +
            '<p class="home-subtitle">' + T().homeSubtitle + '</p>' +
            '<button class="btn btn-primary btn-lg" data-action="setup">' + T().startGame + '</button>' +
            '<p class="home-info">' + T().homeInfo() + '</p>' +
        '</div>',
        true, instant
    );
    s.querySelector('[data-action="setup"]').onclick = function () { self.showSetup(); };
};

/* ── Setup ── */

SpyGame.prototype.showSetup = function () {
    this.playerCount = Math.max(MIN_PLAYERS, this.playerCount);
    this.go('setup', this.renderSetup);
};

SpyGame.prototype.renderSetup = function (instant) {
    var self = this;
    this.saveNames(); // keep anything typed when redrawing for a language change

    var namesHtml = '';
    for (var i = 0; i < this.playerCount; i++) namesHtml += this.nameRowHtml(i);

    var s = this.showScreen(
        '<div class="setup-container">' +
            '<div class="setup-header">' +
                '<h2>' + T().setupTitle + '</h2>' +
                '<p class="text-dim">' + T().setupSubtitle + '</p>' +
            '</div>' +
            '<div class="card">' +
                '<h3 class="text-center mb-md">' + T().catLabel + '</h3>' +
                '<div class="mode-switch">' +
                    '<button class="mode-btn' + (MODE === 'places' ? ' active' : '') + '" data-mode="places">' + T().catPlaces + '</button>' +
                    '<button class="mode-btn' + (MODE === 'countries' ? ' active' : '') + '" data-mode="countries">' + T().catCountries + '</button>' +
                '</div>' +
            '</div>' +
            '<div class="card">' +
                '<h3 class="text-center mb-md">' + T().playerCount + '</h3>' +
                '<div class="counter">' +
                    '<button class="counter-btn" data-action="plus">+</button>' +
                    '<span class="counter-value" id="count-val">' + num(this.playerCount) + '</span>' +
                    '<button class="counter-btn" data-action="minus">−</button>' +
                '</div>' +
            '</div>' +
            '<div class="card">' +
                '<h3 class="text-center mb-md">' + T().spyCount + '</h3>' +
                '<div class="counter">' +
                    '<button class="counter-btn" data-action="spy-plus">+</button>' +
                    '<span class="counter-value" id="spy-count-val">' + num(this.spyCount) + '</span>' +
                    '<button class="counter-btn" data-action="spy-minus">−</button>' +
                '</div>' +
            '</div>' +
            '<div class="player-names-list" id="names-list" data-scroll="names">' + namesHtml + '</div>' +
            '<button class="btn btn-primary btn-lg" data-action="start">' + T().letsGo + '</button>' +
            '<button class="btn btn-outline btn-sm" data-action="back">' + T().back + '</button>' +
        '</div>',
        false, instant
    );

    s.querySelector('[data-action="minus"]').onclick = function () { self.changeCount(-1); };
    s.querySelector('[data-action="plus"]').onclick = function () { self.changeCount(1); };
    s.querySelector('[data-action="spy-minus"]').onclick = function () { self.changeSpyCount(-1); };
    s.querySelector('[data-action="spy-plus"]').onclick = function () { self.changeSpyCount(1); };
    s.querySelector('[data-action="start"]').onclick = function () { self.startGame(); };

    var modeBtns = s.querySelectorAll('.mode-btn');
    for (var mi = 0; mi < modeBtns.length; mi++) {
        (function (btn) {
            btn.onclick = function () {
                if (btn.dataset.mode === MODE) return;
                setMode(btn.dataset.mode);
                for (var k = 0; k < modeBtns.length; k++) {
                    modeBtns[k].classList.toggle('active', modeBtns[k].dataset.mode === MODE);
                }
            };
        })(modeBtns[mi]);
    }

    s.querySelector('[data-action="back"]').onclick = function () {
        self.playerCount = 4;
        self.players = [];
        self.spyCount = 1;
        self.showHome();
    };
};

SpyGame.prototype.nameRowHtml = function (i) {
    return '<div class="player-name-row">' +
        '<span class="player-name-num">' + num(i + 1) + '</span>' +
        '<input class="player-name-input" type="text" ' +
            'placeholder="' + esc(T().playerName(i + 1)) + '" ' +
            'value="' + esc(this.players[i] || '') + '" data-index="' + i + '" autocomplete="off">' +
    '</div>';
};

SpyGame.prototype.changeCount = function (delta) {
    var n = this.playerCount + delta;
    if (n < MIN_PLAYERS || n > MAX_PLAYERS) return;
    this.saveNames();
    this.playerCount = n;
    this.$('#count-val').textContent = num(n);

    this.spyCount = defaultSpyCount(n);
    this.$('#spy-count-val').textContent = num(this.spyCount);

    var list = this.$('#names-list');
    if (delta > 0) {
        var tmp = document.createElement('div');
        tmp.innerHTML = this.nameRowHtml(n - 1);
        var row = tmp.firstChild;
        list.appendChild(row);
        row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
        var rows = list.querySelectorAll('.player-name-row');
        if (rows.length) rows[rows.length - 1].remove();
    }
};

SpyGame.prototype.changeSpyCount = function (delta) {
    var n = this.spyCount + delta;
    if (n < 1 || n > this.playerCount - 2) return;
    this.spyCount = n;
    this.$('#spy-count-val').textContent = num(n);
};

SpyGame.prototype.saveNames = function () {
    var inputs = this.$$('.player-name-input');
    for (var i = 0; i < inputs.length; i++) {
        this.players[parseInt(inputs[i].dataset.index, 10)] = inputs[i].value;
    }
};

/* ── Start Game ── */

SpyGame.prototype.startGame = function () {
    var self = this;
    this.saveNames();

    var words = WORDS[MODE];
    if (!words || !words.length) {
        // Word files not loaded yet: fetch, then retry if the player is still on the same screen.
        if (this.loadingWords) return;
        this.loadingWords = true;
        var from = this.view;
        loadWords().then(function () {
            self.loadingWords = false;
            if (self.view === from) self.startGame();
        }, function () {
            self.loadingWords = false;
            alert(T().loadError);
        });
        return;
    }

    var names = [];
    for (var i = 0; i < this.playerCount; i++) names.push((this.players[i] || '').trim());
    this.players = names;
    this.spyCount = Math.max(1, Math.min(this.spyCount, this.playerCount - 2));

    this.words = words;
    this.secretIndex = randomInt(words.length);

    // Spies: a fresh uniform draw of spyCount distinct players every round.
    var order = [];
    for (var j = 0; j < this.playerCount; j++) order.push(j);
    this.spyIndices = shuffled(order).slice(0, this.spyCount);

    this.currentRevealIndex = 0;
    this.timeLeft = TIMER_SECONDS;
    this.selectedVotes = [];
    this.selectedWord = -1;
    this.showRevealPass();
};

/* ── Role Reveal: pass screen ── */

SpyGame.prototype.showRevealPass = function () {
    this.go('reveal-pass', this.renderRevealPass);
};

SpyGame.prototype.renderRevealPass = function (instant) {
    var self = this;
    var s = this.showScreen(
        '<div class="reveal-container">' +
            '<p class="reveal-progress">' + T().progress(this.currentRevealIndex + 1, this.playerCount) + '</p>' +
            '<div class="pass-icon">📱</div>' +
            '<h2>' + T().passPhoneTo + '</h2>' +
            '<p class="reveal-player-name">' + this.nameHtml(this.currentRevealIndex) + '</p>' +
            '<p class="text-dim" style="margin-top:12px">' + T().onlyPlayerSees + '</p>' +
            '<button class="btn btn-primary" data-action="ready" style="margin-top:24px">' + T().ready + '</button>' +
        '</div>',
        true, instant
    );

    s.querySelector('[data-action="ready"]').onclick = function () { self.showRevealCard(); };
};

/* ── Role Reveal: card flip ── */

SpyGame.prototype.showRevealCard = function () {
    this.revealFlipped = false;
    this.go('reveal-card', this.renderRevealCard);
};

SpyGame.prototype.renderRevealCard = function (instant) {
    var self = this;
    var isSpy = this.spyIndices.indexOf(this.currentRevealIndex) !== -1;
    var flipped = this.revealFlipped;

    var backContent, backClass;
    if (isSpy) {
        backClass = 'spy';
        backContent =
            '<div class="role-emoji">🕵️</div>' +
            '<div class="role-label">' + T().yourRole + '</div>' +
            '<div class="role-title text-accent">' + T().spy + '</div>' +
            '<p class="text-dim" style="font-size:0.9rem;margin-top:8px">' + T().spyHint + '</p>';
    } else {
        backClass = 'local';
        backContent =
            '<div class="role-emoji">👤</div>' +
            '<div class="role-label">' + T().yourRole + '</div>' +
            '<div class="role-title text-green">' + T().citizen + '</div>' +
            '<div class="role-word" dir="auto">' + esc(this.secretWordText()) + '</div>';
    }

    var s = this.showScreen(
        '<div class="reveal-container">' +
            '<p class="text-dim">' + T().tapCard + '</p>' +
            '<div class="reveal-card' + (flipped ? ' flipped' : '') + '" id="flip-card">' +
                '<div class="reveal-card-inner">' +
                    '<div class="reveal-card-face reveal-card-front">' +
                        '<div class="card-icon">❓</div>' +
                        '<div class="card-text">' + T().tapToSeeRole + '</div>' +
                    '</div>' +
                    '<div class="reveal-card-face reveal-card-back ' + backClass + '">' +
                        backContent +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<button class="btn btn-secondary btn-next-reveal" data-action="next" style="' +
                (flipped ? '' : 'opacity:0;pointer-events:none') + '">' +
                T().gotIt +
            '</button>' +
        '</div>',
        true, instant
    );

    var card = s.querySelector('#flip-card');
    var nextBtn = s.querySelector('[data-action="next"]');

    card.onclick = function () {
        if (self.revealFlipped) return;
        self.revealFlipped = true;
        card.classList.add('flipped');
        setTimeout(function () {
            nextBtn.style.opacity = '1';
            nextBtn.style.pointerEvents = 'all';
        }, 500);
    };

    nextBtn.onclick = function () {
        self.currentRevealIndex++;
        if (self.currentRevealIndex < self.playerCount) {
            self.showRevealPass();
        } else {
            self.showPlaying();
        }
    };
};

/* ── Game Phase ── */

SpyGame.prototype.showPlaying = function () {
    this.go('playing', this.renderPlaying);
    this.startTimer();
};

SpyGame.prototype.renderPlaying = function (instant) {
    var self = this;
    var chips = '';
    for (var i = 0; i < this.players.length; i++) {
        chips += '<span class="player-chip">' + this.nameHtml(i) + '</span>';
    }

    var C = 2 * Math.PI * 45;
    var offset = C * (1 - this.timeLeft / TIMER_SECONDS);

    var s = this.showScreen(
        '<div class="game-container">' +
            '<div class="game-header"><h2>' + T().discuss + '</h2></div>' +
            '<div class="timer-wrapper">' +
                '<svg class="timer-ring" viewBox="0 0 100 100">' +
                    '<circle class="timer-ring-bg" cx="50" cy="50" r="45"/>' +
                    '<circle class="timer-ring-progress" id="timer-progress" cx="50" cy="50" r="45" ' +
                        'stroke-dasharray="' + C + '" style="stroke-dashoffset:' + offset + '"/>' +
                '</svg>' +
                '<div class="timer-text">' +
                    '<span class="timer-digits" id="timer-display">' + this.formatTime(this.timeLeft) + '</span>' +
                    '<span class="timer-label">' + T().timeRemaining + '</span>' +
                '</div>' +
            '</div>' +
            '<div class="game-players">' + chips + '</div>' +
            '<div class="game-actions">' +
                '<button class="btn btn-primary" data-action="vote">' + T().vote + '</button>' +
                '<button class="btn btn-gold" data-action="spy-reveal">' + T().spyRevealsSelf + '</button>' +
            '</div>' +
        '</div>',
        false, instant
    );

    s.querySelector('[data-action="vote"]').onclick = function () { self.showVoting(); };
    s.querySelector('[data-action="spy-reveal"]').onclick = function () { self.showSpyGuess('reveal'); };

    this.updateTimerColor();
};

SpyGame.prototype.startTimer = function () {
    this.stopTimer();
    var self = this;
    this.timerStartTime = Date.now();
    this.timerStartValue = this.timeLeft;

    this.timerInterval = setInterval(function () {
        var elapsed = Math.floor((Date.now() - self.timerStartTime) / 1000);
        self.timeLeft = Math.max(0, self.timerStartValue - elapsed);
        self.updateTimerDisplay();

        if (self.timeLeft <= 0) {
            self.stopTimer();
            self.showSpyGuess('timeout');
        }
    }, 250);
};

SpyGame.prototype.stopTimer = function () {
    if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
    }
};

SpyGame.prototype.updateTimerDisplay = function () {
    var display = this.$('#timer-display');
    var progress = this.$('#timer-progress');
    if (display) display.textContent = this.formatTime(this.timeLeft);
    if (progress) {
        var C = 2 * Math.PI * 45;
        progress.style.strokeDashoffset = C * (1 - this.timeLeft / TIMER_SECONDS);
    }
    this.updateTimerColor();
};

SpyGame.prototype.updateTimerColor = function () {
    var progress = this.$('#timer-progress');
    var display = this.$('#timer-display');
    if (!progress) return;
    progress.classList.remove('warning', 'danger');
    if (display) display.classList.remove('timer-pulse');
    if (this.timeLeft <= 60) {
        progress.classList.add('danger');
        if (display) display.classList.add('timer-pulse');
    } else if (this.timeLeft <= 180) {
        progress.classList.add('warning');
    }
};

SpyGame.prototype.formatTime = function (sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return num((m < 10 ? '0' : '') + m) + ':' + num((s < 10 ? '0' : '') + s);
};

/* ── Voting ── */

SpyGame.prototype.showVoting = function () {
    this.stopTimer();
    this.selectedVotes = [];
    this.go('voting', this.renderVoting);
};

SpyGame.prototype.renderVoting = function (instant) {
    var self = this;
    var need = this.spyCount; // there can be more than one spy — accuse exactly this many

    var opts = '';
    for (var i = 0; i < this.players.length; i++) {
        var sel = this.selectedVotes.indexOf(i) !== -1;
        opts += '<button class="vote-option' + (sel ? ' selected' : '') + '" data-idx="' + i + '">' + this.nameHtml(i) + '</button>';
    }

    var prompt = (need === 1) ? T().chooseSpy : T().chooseSpiesN(need);
    var hintHtml = (need > 1)
        ? '<p class="vote-progress-hint text-center text-muted" id="vote-hint">' + T().voteProgress(this.selectedVotes.length, need) + '</p>'
        : '';

    var s = this.showScreen(
        '<div class="vote-container">' +
            '<h2 class="text-center">' + T().whoIsSpy + '</h2>' +
            '<p class="text-dim text-center">' + prompt + '</p>' +
            '<div class="vote-grid">' + opts + '</div>' +
            hintHtml +
            '<button class="btn btn-primary" data-action="confirm"' + (this.selectedVotes.length === need ? '' : ' disabled') + '>' + T().confirm + '</button>' +
            '<button class="btn btn-outline btn-sm" data-action="back">' + T().backToGame + '</button>' +
        '</div>',
        false, instant
    );

    var options = s.querySelectorAll('.vote-option');
    var confirmBtn = s.querySelector('[data-action="confirm"]');
    var hint = s.querySelector('#vote-hint');

    for (var j = 0; j < options.length; j++) {
        (function (opt) {
            opt.onclick = function () {
                var idx = parseInt(opt.dataset.idx, 10);
                var pos = self.selectedVotes.indexOf(idx);
                if (pos !== -1) {
                    self.selectedVotes.splice(pos, 1);
                    opt.classList.remove('selected');
                } else {
                    if (self.selectedVotes.length >= need) return; // cap at the number of spies
                    self.selectedVotes.push(idx);
                    opt.classList.add('selected');
                }
                if (hint) hint.textContent = T().voteProgress(self.selectedVotes.length, need);
                confirmBtn.disabled = self.selectedVotes.length !== need;
            };
        })(options[j]);
    }

    confirmBtn.onclick = function () {
        if (self.selectedVotes.length !== need) return;
        var sel = self.selectedVotes.slice().sort(function (a, b) { return a - b; });
        var spies = self.spyIndices.slice().sort(function (a, b) { return a - b; });
        var allCorrect = sel.length === spies.length && sel.every(function (v, i) { return v === spies[i]; });
        if (allCorrect) {
            // All spies correctly identified — they get one last chance to guess the word.
            self.showSpyGuess('caught');
        } else if (need === 1) {
            var accused = self.selectedVotes[0];
            self.showResult('spy', function () { return T().notSpyMsg(self.nameHtml(accused)); });
        } else {
            self.showResult('spy', function () { return T().wrongAccusation; });
        }
    };

    s.querySelector('[data-action="back"]').onclick = function () { self.showPlaying(); };
};

/* ── Spy Guess ── */

SpyGame.prototype.showSpyGuess = function (context) {
    this.stopTimer();
    this.guessContext = context;
    this.selectedWord = -1;
    this.go('spy-guess', this.renderSpyGuess);
};

SpyGame.prototype.renderSpyGuess = function (instant) {
    var self = this;
    var context = this.guessContext;
    var spyNamesStr = this.spyNamesHtml();
    var multi = this.spyIndices.length > 1;

    var title, subtitle;
    if (context === 'caught') {
        title = T().caughtTitle(multi);
        subtitle = T().caughtSubtitle(spyNamesStr, multi);
    } else if (context === 'timeout') {
        title = T().timeoutTitle;
        subtitle = T().timeoutSubtitle(multi);
    } else {
        title = T().revealTitle(multi);
        subtitle = T().revealSubtitle(spyNamesStr, multi);
    }

    // Alphabetical in the current language, so the spy can find a word in a long list.
    var order = [];
    for (var k = 0; k < this.words.length; k++) order.push(k);
    var collator = new Intl.Collator(LANG);
    order.sort(function (a, b) { return collator.compare(wordText(self.words[a]), wordText(self.words[b])); });

    var wordsHtml = '';
    for (var i = 0; i < order.length; i++) {
        var idx = order[i];
        wordsHtml += '<button class="word-option' + (idx === this.selectedWord ? ' selected' : '') + '" data-idx="' + idx + '" dir="auto">' +
            esc(wordText(this.words[idx])) + '</button>';
    }

    var s = this.showScreen(
        '<div class="guess-container">' +
            '<h2 class="text-center">' + title + '</h2>' +
            '<p class="text-dim text-center">' + subtitle + '</p>' +
            '<p class="text-center"><strong>' + spyNamesStr + '</strong>' + T().guessQ + '</p>' +
            '<div class="word-grid">' + wordsHtml + '</div>' +
            '<button class="btn btn-gold" data-action="guess"' + (this.selectedWord === -1 ? ' disabled' : '') + '>' + T().thatsTheWord + '</button>' +
        '</div>',
        false, instant
    );

    var wordBtns = s.querySelectorAll('.word-option');
    var guessBtn = s.querySelector('[data-action="guess"]');

    for (var j = 0; j < wordBtns.length; j++) {
        (function (btn) {
            btn.onclick = function () {
                for (var m = 0; m < wordBtns.length; m++) wordBtns[m].classList.remove('selected');
                btn.classList.add('selected');
                self.selectedWord = parseInt(btn.dataset.idx, 10);
                guessBtn.disabled = false;
                // Scroll confirm button into view
                guessBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            };
        })(wordBtns[j]);
    }

    // After a language change the list is re-sorted: bring the current pick back into view.
    var picked = s.querySelector('.word-option.selected');
    if (instant && picked) picked.scrollIntoView({ block: 'nearest' });

    guessBtn.onclick = function () {
        if (self.selectedWord === -1) return;
        var multiSpies = self.spyIndices.length > 1;
        if (self.selectedWord === self.secretIndex) {
            self.showResult('spy', function () { return T().spyGuessedRightMsg(multiSpies); });
        } else {
            self.showResult('locals', function () { return T().spyGuessedWrongMsg(multiSpies); });
        }
    };
};

/* ── Result ── */

SpyGame.prototype.showResult = function (winner, message) {
    this.stopTimer();
    this.result = { winner: winner, message: message };
    this.go('result', this.renderResult);
    if (winner !== 'spy') this.confetti();
};

SpyGame.prototype.renderResult = function (instant) {
    var self = this;
    var isSpyWin = this.result.winner === 'spy';
    var emoji = isSpyWin ? '🕵️' : '🎉';
    var multi = this.spyIndices.length > 1;
    var title = isSpyWin ? T().spyWinTitle(multi) : T().citizensWinTitle;
    var cls = isSpyWin ? 'text-accent' : 'text-green';

    var s = this.showScreen(
        '<div class="result-container">' +
            '<div class="result-emoji">' + emoji + '</div>' +
            '<h1 class="result-title ' + cls + '">' + title + '</h1>' +
            '<p class="text-dim">' + (this.result.message ? this.result.message() : '') + '</p>' +
            '<div class="result-details">' +
                '<div class="result-detail">' +
                    '<span class="result-label">' + T().spyResultLabel(multi) + '</span>' +
                    '<span class="result-value text-accent">' + this.spyNamesHtml() + '</span>' +
                '</div>' +
                '<div class="result-detail">' +
                    '<span class="result-label">' + T().secretWordLabel + '</span>' +
                    '<span class="result-value text-gold" dir="auto">' + esc(this.secretWordText()) + '</span>' +
                '</div>' +
            '</div>' +
            '<div class="result-actions">' +
                '<button class="btn btn-primary btn-lg" data-action="again">' + T().newGame + '</button>' +
                '<button class="btn btn-outline btn-sm" data-action="home">' + T().home + '</button>' +
            '</div>' +
        '</div>',
        true, instant
    );

    // Same players and spy count, but a brand-new random word and spies.
    s.querySelector('[data-action="again"]').onclick = function () { self.startGame(); };

    s.querySelector('[data-action="home"]').onclick = function () {
        self.playerCount = 4;
        self.players = [];
        self.spyCount = 1;
        self.showHome();
    };
};

/* ── Confetti ── */

SpyGame.prototype.confetti = function () {
    var container = document.createElement('div');
    container.className = 'confetti-container';
    document.body.appendChild(container);

    var colors = ['#e94560', '#fbbf24', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
    for (var i = 0; i < 60; i++) {
        var piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = Math.random() * 100 + '%';
        piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        piece.style.animationDuration = (Math.random() * 2 + 1.5) + 's';
        piece.style.animationDelay = Math.random() * 0.6 + 's';
        piece.style.width = (Math.random() * 8 + 5) + 'px';
        piece.style.height = (Math.random() * 8 + 5) + 'px';
        container.appendChild(piece);
    }
    setTimeout(function () { container.remove(); }, 4500);
};

/* ── Init ── */

var game = new SpyGame();
