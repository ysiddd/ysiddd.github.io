import {findPlayer, playerSearchIndex} from "./search.mjs";
import {createStadium, SHOTS} from "./stadium.mjs";
import {createSoundboard} from "./game-audio.mjs";
import {apiOrigin} from "./hosting-config.mjs";

const byId = id => document.getElementById(id);
const elements = Object.fromEntries([...document.querySelectorAll("[id]")].map(node => [node.id, node]));
const outcomeText = {wrong: "Dot ball", timeout: "W · Timed out", skipped: "W · Gave up"};
const runLabel = runs => `${runs} ${runs === 1 ? "run" : "runs"}`;
const isWicket = attempt => attempt && (attempt.outcome === "timeout" || attempt.outcome === "skipped");
const shotFor = attempt => isWicket(attempt) ? "wicket" : attempt?.runs ? String(attempt.runs) : "dot";
const litShots = new Set(["4", "6", "wicket"]);
const dateLabel = date => new Intl.DateTimeFormat("en-IN", {day: "numeric", month: "short", year: "numeric",
  timeZone: "UTC"}).format(new Date(date + "T00:00:00Z"));
const sound = createSoundboard();
let soundEnabled = localStorage.getItem("stadiumSound") !== "off";
let run;
let index = playerSearchIndex([]);
let playersById = new Map();
let exactDraft = null;
let correction = null;
let requestPending = false;
let timerUntil = 0;
let lastSecond;
let retryAt = 0;
let pendingDraft = Promise.resolve();
let draftTarget = null;
let draftVersion = 0;
let showingScore = false;
let waitingForShot = false;
let strikePlayed = false;
let home;
let resetAt = 0;
let resetTimer;
let playerIndexLoaded = false;
const sessionKey = `crickillionSession:${apiOrigin}`;
let pagesSession = apiOrigin ? sessionStorage.getItem(sessionKey) : null;
let googleLibrary;

function showShot(shot, animate = false, caption = SHOTS[shot].caption) {
  elements["shot-title"].textContent = SHOTS[shot].title;
  elements["shot-caption"].textContent = caption;
  elements["shot-call"].dataset.shot = shot;
  elements["shot-call"].hidden = false;
  elements["shot-call"].classList.toggle("is-playing", animate);
  if (animate && litShots.has(shot)) {
    elements["score-flash"].dataset.shot = shot;
    elements["score-flash"].hidden = false;
  }
}

const stadium = createStadium(elements["pitch-scene"], ({shot, hit, call, caption}) => {
  if (hit && !strikePlayed) {
    strikePlayed = true;
    sound.strike(shot);
    elements.outcome.textContent = shot === "wicket" ? "The ball beats the bat…" : "Ball in play…";
  }
  if (call && waitingForShot) {
    showShot(shot, true, caption);
    revealBall(run.attempts.at(-1));
    sound.call(shot);
  }
});

function resetScene() {
  stadium.reset();
  waitingForShot = false;
  strikePlayed = false;
  elements["shot-call"].hidden = true;
  elements["shot-call"].classList.remove("is-playing");
  elements["score-flash"].hidden = true;
}

elements["score-flash"].addEventListener("animationend", () => {
  elements["score-flash"].hidden = true;
});

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

async function api(path, data, signal) {
  const headers = new Headers();
  if (pagesSession) headers.set("Authorization", `Bearer ${pagesSession}`);
  const options = {headers, signal, credentials: apiOrigin ? "omit" : "same-origin"};
  if (data !== undefined) {
    headers.set("Content-Type", "application/json");
    Object.assign(options, {method: "POST", body: JSON.stringify(data)});
  }
  const response = await fetch(apiOrigin + path, options);
  const body = await response.json();
  if (!response.ok) {
    if (apiOrigin && response.status === 401 && path !== "/api/google") {
      pagesSession = null;
      sessionStorage.removeItem(sessionKey);
    }
    const error = new Error(body.error || "The game could not load.");
    error.status = response.status;
    throw error;
  }
  return body;
}

function showError(message = "") {
  elements.error.textContent = message;
  elements.error.hidden = !message;
}

function loadGoogle() {
  googleLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      if (window.google?.accounts?.id) resolve(window.google.accounts.id);
      else reject(new Error("Google sign-in could not load. Try refreshing the page."));
    };
    script.onerror = () => reject(new Error("Google sign-in could not load. Try refreshing the page."));
    document.head.append(script);
  });
  return googleLibrary;
}

async function showGoogle(clientId) {
  const google = await loadGoogle();
  const hex = bytes => [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  const proof = hex(crypto.getRandomValues(new Uint8Array(32)));
  const nonce = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(proof))));
  google.initialize({
    client_id: clientId, nonce, use_fedcm_for_button: true,
    callback: ({credential}) => runRequest(async () => {
      const result = await api("/api/google", {credential, proof});
      pagesSession = result.session;
      sessionStorage.setItem(sessionKey, pagesSession);
      await lobby();
    }),
  });
  const mount = elements["pages-google"];
  mount.replaceChildren();
  google.renderButton(mount, {type: "standard", size: "large", theme: "outline", text: "signin_with"});
}

function show(name) {
  const changing = document.body.dataset.view !== name;
  for (const section of ["lobby", "game", "results"]) elements[section].hidden = name !== section;
  document.body.dataset.view = name;
  elements["over-hud"].hidden = name !== "game";
  if (changing) window.scrollTo(0, 0);
}

async function runRequest(action) {
  if (requestPending) return;
  requestPending = true;
  updateSubmit();
  showError();
  try {
    await action();
  } catch (error) {
    if ((error.status === 401 && home?.canPlay) || error.status === 410) {
      elements["history-dialog"].close();
      try { await lobby(); } catch { /* Keep the original request error. */ }
    }
    showError(error.message);
  } finally {
    requestPending = false;
    updateSubmit();
  }
}

async function lobby(loaded) {
  home = loaded || await api("/api/home");
  watchReset(home);
  run = undefined;
  draftVersion++;
  sessionStorage.removeItem("activeOver");
  resetScene();
  const {daily, date, account, canPlay, googleEnabled, localPlaytest} = home;
  elements.edition.textContent = dateLabel(date);
  syncFieldScore({balls: 6, attempts: [], score: 0, wickets: 0});
  elements["daily-title"].textContent = daily?.title || "There’s no daily over scheduled today.";
  elements.daily.hidden = !canPlay;
  elements.daily.disabled = !daily;
  elements.daily.textContent = ({complete: "View scorecard", feedback: "Continue today’s over",
    answering: "Continue today’s over"})[daily?.status] ?? "Play today";
  elements["google-sign-in"].hidden = !!apiOrigin || canPlay || !googleEnabled;
  elements["pages-google"].hidden = !apiOrigin || canPlay || !googleEnabled;
  elements.history.hidden = !canPlay;
  elements["account-actions"].hidden = !account;
  elements["account-name"].textContent = account?.name || "";
  const note = localPlaytest ? "Local playtest · scores saved in this browser"
    : !canPlay ? (googleEnabled ? "Sign in to play and save your scores." : "Google sign-in is unavailable.") : "";
  elements["account-note"].textContent = note;
  elements["account-note"].hidden = !note;
  show("lobby");
  if (!elements["pages-google"].hidden) await showGoogle(home.googleClientId);
}

function watchReset(status) {
  clearTimeout(resetTimer);
  const delay = Math.max(0, (status.nextResetAt - status.serverTime) * 1000) + 350;
  resetAt = Date.now() + delay;
  resetTimer = setTimeout(checkReset, delay);
}

function checkReset() {
  if (document.body.dataset.view !== "lobby" || Date.now() < resetAt) return;
  if (requestPending) {
    resetTimer = setTimeout(checkReset, 500);
    return;
  }
  runRequest(async () => {
    try {
      await lobby();
    } catch (error) {
      resetTimer = setTimeout(checkReset, 15000);
      throw error;
    }
  });
}

async function loadPlayers() {
  if (playerIndexLoaded) return;
  const {players} = await api("/api/players");
  index = playerSearchIndex(players);
  playersById = new Map(players.map(player => [player.id, player]));
  playerIndexLoaded = true;
}

function action(command, data = {}) {
  if (!run) return;
  return runRequest(async () => {
    await pendingDraft;
    render(await api(`/api/runs/${run.id}/${command}`, {ball: run.ball, ...data}));
  });
}

function syncDraft() {
  if (requestPending || run?.status !== "answering" || performance.now() >= timerUntil) return;
  const playerId = exactDraft?.id ?? null;
  if (playerId === draftTarget) return;
  const {id, ball} = run;
  const version = ++draftVersion;
  draftTarget = playerId;
  pendingDraft = pendingDraft.then(async () => {
    if (version !== draftVersion) return;
    const result = await api(`/api/runs/${id}/draft`, {ball, playerId}, AbortSignal.timeout(2500));
    if (!result.saved && version === draftVersion) draftTarget = undefined;
  }).catch(() => {
    if (version === draftVersion) draftTarget = undefined;
  });
}

function render(state) {
  const old = run;
  run = state;
  const complete = state.status === "complete";
  const newAttempt = old?.id === state.id && old.attempts.length < state.attempts.length;
  showingScore = complete && newAttempt;
  resetScene();
  if (old?.id !== state.id && !complete) stadium.setField();
  const answering = state.status === "answering";
  if (!newAttempt) syncFieldScore(state);
  if (complete && !showingScore) {
    draftVersion++;
    renderResults(state);
    return;
  }
  sessionStorage.setItem("activeOver", state.id);
  // The server uses Unix seconds for the deadline. Keep the same local clock on a rejected guess.
  if (!answering || old?.id !== state.id || old?.ball !== state.ball || old.deadline !== state.deadline) {
    timerUntil = answering ? performance.now() + (state.deadline - state.serverTime) * 1000 : 0;
    lastSecond = undefined;
    elements["time-warning"].textContent = "";
  }
  retryAt = 0;
  show("game");
  elements.ball.textContent = `Ball ${state.ball} of ${state.balls}`;
  elements.prompt.textContent = state.prompt;
  elements.guess.hidden = !answering;
  elements.feedback.hidden = answering;
  if (answering && (state.rejected || old?.id !== state.id || old?.ball !== state.ball || old?.status !== state.status)) {
    draftVersion++;
    draftTarget = state.draftPlayerId ?? null;
    exactDraft = playersById.get(draftTarget) ?? null;
    elements.player.value = exactDraft?.name ?? "";
    clearCorrection();
    elements.player.focus({preventScroll: true});
    if (state.rejected) {
      byId("search-note").textContent = state.rejected;
      byId("search-note").classList.add("rejected");
    }
  }
  if (!answering) {
    draftVersion++;
    const attempt = state.attempts.at(-1);
    elements.next.textContent = showingScore ? "View scorecard" : "Next ball";
    elements.player.blur();
    if (newAttempt) {
      waitingForShot = true;
      elements.next.hidden = true;
      elements.outcome.removeAttribute("data-shot");
      elements.outcome.setAttribute("data-pending", "");
      elements.outcome.textContent = "Bowler running in…";
      stadium.play(shotFor(attempt));
    } else {
      showShot(shotFor(attempt));
      revealBall(attempt);
    }
  }
  updateClock();
}

function revealBall(attempt) {
  waitingForShot = false;
  syncFieldScore(run);
  elements.outcome.removeAttribute("data-pending");
  elements.outcome.dataset.shot = shotFor(attempt);
  elements.outcome.textContent = attempt.outcome === "correct"
    ? `${attempt.name} · ${runLabel(attempt.runs)}`
    : `${outcomeText[attempt.outcome]}${attempt.name ? ` · ${attempt.name}` : ""}`;
  elements.next.hidden = false;
  updateSubmit();
  elements.next.focus({preventScroll: true});
}

function renderScorecard(element, state) {
  element.replaceChildren(...Array.from({length: state.balls}, (_, index) => {
    const attempt = state.attempts[index];
    const wicket = isWicket(attempt);
    const dot = node("li", wicket ? "W" : attempt?.runs ?? "·");
    const label = wicket ? "wicket" : attempt ? runLabel(attempt.runs) : "unplayed";
    dot.setAttribute("aria-label", `Ball ${index + 1}, ${label}`);
    if (attempt) dot.dataset.shot = shotFor(attempt);
    if (state.status === "answering" && state.ball === index + 1) dot.setAttribute("data-current", "");
    return dot;
  }));
}

function syncFieldScore(state) {
  elements["field-runs"].textContent = String(state.score).padStart(2, "0");
  elements["field-wickets"].textContent = state.wickets;
  renderScorecard(elements.scorecard, state);
}

function renderResults(state) {
  show("results");
  resetScene();
  syncFieldScore(state);
  sessionStorage.removeItem("activeOver");
  elements["share-status"].textContent = "";
  elements["result-runs"].textContent = state.score;
  elements["result-wickets"].textContent = state.wickets;
  const score = elements["result-score"];
  score.setAttribute("aria-label", `${runLabel(state.score)}, ${state.wickets} wickets`);
  renderScorecard(elements["result-scorecard"], state);
  score.focus({preventScroll: true});
}

function updateSubmit() {
  const locked = requestPending || run?.status !== "answering" || performance.now() >= timerUntil;
  elements.player.readOnly = locked;
  elements.submit.disabled = locked || !elements.player.value.trim();
  elements.skip.disabled = locked;
  elements["edit-answer"].disabled = locked;
  elements.next.disabled = requestPending || waitingForShot;
}

function clearCorrection() {
  correction = null;
  elements.guess.removeAttribute("data-confirming");
  elements["edit-answer"].hidden = true;
  elements.submit.textContent = "Play shot";
  elements["search-note"].replaceChildren();
  elements["search-note"].classList.remove("rejected");
}

function updateTypedName() {
  clearCorrection();
  exactDraft = findPlayer(index, elements.player.value, {allowCorrection: false}).player ?? null;
  syncDraft();
  updateSubmit();
}

function editAnswer() {
  if (!correction || elements.player.readOnly) return;
  elements.player.value = correction.original;
  updateTypedName();
  elements.player.focus({preventScroll: true});
  elements.player.select();
}

elements.player.addEventListener("input", event => {
  if (!event.isComposing) updateTypedName();
});
elements.player.addEventListener("compositionend", updateTypedName);
elements.player.addEventListener("keydown", event => {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === "Escape" && correction) {
    event.preventDefault();
    editAnswer();
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat) playShot();
  }
});
elements["edit-answer"].addEventListener("click", editAnswer);

function playShot() {
  if (elements.submit.disabled || performance.now() >= timerUntil) return;
  if (correction) {
    action("answer", {playerId: correction.player.id});
    return;
  }
  const original = elements.player.value.trim();
  const result = findPlayer(index, original);
  if (result.kind === "exact") {
    action("answer", {playerId: result.player.id});
  } else if (result.kind === "close") {
    correction = {original, player: result.player};
    elements.player.value = result.player.name;
    exactDraft = null;
    syncDraft();
    elements.guess.setAttribute("data-confirming", "");
    elements["edit-answer"].hidden = false;
    elements.submit.textContent = "Confirm player";
    elements["search-note"].classList.remove("rejected");
    elements["search-note"].replaceChildren("Did you mean ", node("strong", result.player.name), "? Press Enter again to confirm.");
    elements.player.focus({preventScroll: true});
  } else {
    elements["search-note"].classList.add("rejected");
    elements["search-note"].textContent = result.kind === "ambiguous"
      ? "That could be more than one player. Type the full name."
      : "No player matched. Check the full name and try again.";
  }
}

elements.guess.addEventListener("submit", event => {
  event.preventDefault();
  playShot();
});

function updateClock() {
  const answering = run?.status === "answering";
  elements.timekeeper.hidden = !answering;
  if (!answering) return;
  const seconds = Math.max(0, (timerUntil - performance.now()) / 1000);
  const remaining = Math.ceil(seconds);
  elements["clock-meter"].value = seconds;
  if (remaining !== lastSecond) {
    elements.timer.textContent = `${remaining}s`;
    elements.timekeeper.dataset.urgency = remaining <= 5 ? "alarm" : remaining <= 8 ? "warning" : "normal";
    if (remaining <= 5 && (lastSecond > 5 || lastSecond === undefined)) {
      elements["time-warning"].textContent = remaining ? `${remaining} seconds left` : "Time up";
    }
    if (remaining <= 5 && !document.hidden) sound.alarm(remaining);
    lastSecond = remaining;
  }
  if (remaining === 0 && !requestPending && performance.now() >= retryAt) {
    retryAt = performance.now() + 2000;
    updateSubmit();
    runRequest(async () => {
      await pendingDraft;
      render(await api(`/api/runs/${run.id}`));
    });
  }
}

elements.daily.addEventListener("click", () => runRequest(async () => {
  const status = await api("/api/home");
  if (status.date !== home?.date || !status.canPlay || !status.daily) {
    await lobby(status);
    return;
  }
  const {run_id: id, status: gameStatus} = status.daily;
  if (gameStatus !== "complete") await loadPlayers();
  render(id ? await api(`/api/runs/${id}`) : await api("/api/runs", {}));
}));
elements.history.addEventListener("click", () => runRequest(async () => {
  const {scores} = await api("/api/history");
  elements["history-empty"].hidden = !!scores.length;
  elements["history-list"].replaceChildren(...scores.map(score => {
    const row = node("li");
    const button = node("button");
    button.type = "button";
    button.className = "secondary";
    button.append(node("span", dateLabel(score.date)), node("strong", `${score.score}/${score.wickets}`));
    button.addEventListener("click", () => runRequest(async () => {
      const state = await api(`/api/runs/${score.runId}`);
      elements["history-dialog"].close();
      render(state);
    }));
    row.append(button);
    return row;
  }));
  elements["history-dialog"].showModal();
}));
elements["sign-out"].addEventListener("click", () => runRequest(async () => {
  await api("/api/logout", {});
  pagesSession = null;
  sessionStorage.removeItem(sessionKey);
  elements["history-dialog"].close();
  await lobby();
}));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkReset();
});
elements.skip.addEventListener("click", () => action("skip"));
elements.next.addEventListener("click", () => {
  if (showingScore) {
    showingScore = false;
    renderResults(run);
  } else {
    action("next");
  }
});
elements.back.addEventListener("click", () => runRequest(lobby));
byId("home-link").addEventListener("click", () => runRequest(lobby));
elements.help.addEventListener("click", () => elements.rules.showModal());
elements.sound.setAttribute("aria-pressed", soundEnabled);
const soundGesture = new AbortController();
function primeSound() {
  soundGesture.abort();
  sound.setEnabled(soundEnabled).catch(() => {});
}
document.addEventListener("pointerdown", primeSound, {signal: soundGesture.signal});
document.addEventListener("keydown", primeSound, {signal: soundGesture.signal});
elements.sound.addEventListener("click", async () => {
  soundEnabled = !soundEnabled;
  elements.sound.setAttribute("aria-pressed", soundEnabled);
  localStorage.setItem("stadiumSound", soundEnabled ? "on" : "off");
  try {
    await sound.setEnabled(soundEnabled);
  } catch (error) {
    soundEnabled = false;
    elements.sound.setAttribute("aria-pressed", "false");
    showError(error.message);
  }
});
if (window.visualViewport) {
  const updateKeyboard = () => {
    const viewport = window.visualViewport;
    const inset = viewport.scale === 1 ? document.documentElement.clientHeight - viewport.height - viewport.offsetTop : 0;
    document.documentElement.style.setProperty("--keys", `${Math.max(0, inset)}px`);
  };
  window.visualViewport.addEventListener("resize", updateKeyboard);
  window.visualViewport.addEventListener("scroll", updateKeyboard);
}
elements.share.addEventListener("click", async () => {
  if (run?.status !== "complete") return;
  const balls = run.attempts.map(attempt => isWicket(attempt) ? "W" : attempt.runs).join(" · ");
  const score = [`Crickillion · ${dateLabel(run.date)}`,
    `${run.score}/${run.wickets} (1 over)`, balls].join("\n");
  try {
    await navigator.clipboard.writeText(score);
    elements["share-status"].textContent = "Scorecard copied.";
  } catch {
    elements["share-status"].textContent = "Clipboard access is unavailable.";
  }
});
setInterval(updateClock, 100);

runRequest(async () => {
  const status = await api("/api/home");
  home = status;
  const activeRun = sessionStorage.getItem("activeOver");
  if (status.canPlay && activeRun) {
    try {
      const state = await api(`/api/runs/${activeRun}`);
      if (state.status !== "complete") await loadPlayers();
      watchReset(status);
      render(state);
      return;
    } catch {
      sessionStorage.removeItem("activeOver");
    }
  }
  await lobby(status);
  const signIn = new URLSearchParams(location.search).get("signin");
  if (signIn) {
    history.replaceState(null, "", "/");
    showError(signIn === "cancelled" ? "Google sign-in was cancelled."
      : signIn === "unavailable" ? "Google sign-in is unavailable."
        : "Google sign-in could not be completed. Try again.");
  }
});
