import {apiOrigin} from "../hosting-config.mjs";
import {createSession} from "../session.mjs";
import {createSoundboard} from "../game-audio.mjs";

const el = id => document.getElementById(id);
const {api, mountGoogle, signOut} = createSession(apiOrigin);
const sound = createSoundboard();
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat("en-IN");
const calendar = new Intl.DateTimeFormat("en-IN", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
const singular = {runs: "run", wickets: "wicket", sixes: "six", matches: "match"};
const formatDate = date => calendar.format(new Date(date + "T00:00:00Z"));
const base = "/api/higher-lower";
const activeKey = "crickillion-active-comparison";
const stageSections = {lobby: el("lobby"), round: el("round-view"), score: el("score-view")};
let home;
let run;
let busy = false;
let focusAfter;
let resetAt;
let retryAt = 0;
let soundOn = localStorage.getItem("stadiumSound") !== "off";
el("sound").setAttribute("aria-pressed", String(soundOn));

function node(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

function present(view) {
  const previous = document.body.dataset.view;
  document.body.dataset.view = view;
  for (const [name, section] of Object.entries(stageSections)) section.hidden = name !== view;
  if (previous !== view) window.scrollTo({top: 0, behavior: "instant"});
}

function message(error) {
  el("error").textContent = error || "";
  el("error").hidden = !error;
}

function controls() {
  el("start").disabled = busy;
  el("next").disabled = busy;
  el("history").disabled = busy;
  el("retry").disabled = busy;
  el("today").disabled = busy;
  el("logout").disabled = busy;
  el("higher").disabled = busy || run?.phase !== "guess";
  el("lower").disabled = busy || run?.phase !== "guess";
}

async function perform(action) {
  if (busy) return;
  busy = true;
  message();
  controls();
  try {
    await action();
  } catch (error) {
    if (error.status === 410 || error.status === 401 && home?.canPlay) {
      el("history-dialog").close();
      try { await lobby(); } catch { /* Display the original request error. */ }
    }
    message(error.message);
    if (!home) el("retry").hidden = false;
  } finally {
    busy = false;
    controls();
    focusAfter?.focus({preventScroll: true});
    focusAfter = null;
  }
}

function updateHome(status) {
  home = status;
  resetAt = performance.now() + Math.max(0, (status.nextResetAt - status.serverTime) * 1000);
  el("history").hidden = !status.canPlay;
  el("account").textContent = status.account?.name || "";
  el("seasons").textContent = `IPL career stats · ${status.seasons.join("–")}`;
}

async function lobby(status) {
  updateHome(status || await api(base + "/home"));
  run = null;
  sessionStorage.removeItem(activeKey);
  el("retry").hidden = true;
  el("edition").textContent = `Daily #${home.edition} · ${formatDate(home.date)}`;
  el("metric").textContent = home.metric.label;
  el("start").hidden = !home.canPlay;
  el("start").textContent = home.daily?.status === "complete" ? "View scorecard"
    : home.daily?.status === "playing" ? "Resume today’s puzzle" : "Play today";
  el("google-button").hidden = home.canPlay || !home.googleEnabled;
  el("account-note").hidden = home.canPlay;
  el("account-note").textContent = home.googleEnabled ? "Sign in to play and save your score." : "Google sign-in is unavailable.";
  present("lobby");
  if (!el("google-button").hidden) {
    await mountGoogle(el("google-button"), home.googleClientId, authenticate => perform(async () => {
      await authenticate();
      await lobby();
    }));
  }
}

function track(target, state, highlight = false) {
  el(target).replaceChildren(...Array.from({length: state.rounds}, (_, index) => {
    const attempt = state.attempts[index];
    const step = document.createElement("li");
    if (attempt) {
      step.className = attempt.correct ? "correct" : "missed";
      step.textContent = attempt.correct ? "✓" : "×";
    } else if (highlight && state.round === index + 1) {
      step.className = "current";
      step.setAttribute("aria-current", "step");
    }
    step.setAttribute("aria-label", `Comparison ${index + 1}: ${attempt ? (attempt.correct ? "correct" : "missed") : "unplayed"}`);
    return step;
  }));
}

function profile(prefix, player, metric) {
  el(prefix + "-name").textContent = player.name;
  el(prefix + "-years").textContent = player.first === player.last ? String(player.first) : `${player.first}–${player.last}`;
  const team = el(prefix + "-team");
  team.textContent = player.team;
  team.hidden = !player.team;
  team.title = player.team ? "Franchise with most IPL appearances" : "";
  const value = el(prefix + "-value");
  value.textContent = player.value === undefined ? "?" : format.format(player.value);
  if (player.value === undefined) value.setAttribute("aria-label", "Hidden total");
  else value.removeAttribute("aria-label");
  el(prefix + "-unit").textContent = metric.unit;
}

function animate(element, frames, timing) {
  if (motion.matches || !element.animate) return;
  element.getAnimations().forEach(animation => animation.cancel());
  element.animate(frames, {easing: "cubic-bezier(.19,1,.22,1)", ...timing});
}

function rollValue(element, value) {
  if (motion.matches) return Promise.resolve();
  return new Promise(resolve => {
    let start;
    const tick = now => {
      start ??= now;
      const amount = Math.min(1, (now - start) / 550);
      element.textContent = format.format(Math.round(value * (1 - (1 - amount) ** 3)));
      if (amount < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

function slideNext(from) {
  const known = el("known-card");
  const to = known.getBoundingClientRect();
  animate(known, [
    {transform: `translate(${from.x - to.x}px,${from.y - to.y}px)`, opacity: .72},
    {transform: "translate(0,0)", opacity: 1},
  ], {duration: 480});
  animate(el("next-card"), [{transform: "translateX(28px)", opacity: .25}, {transform: "translateX(0)", opacity: 1}],
    {duration: 440, delay: 45, fill: "backwards"});
}

async function showRun(state, {reveal = false, from} = {}) {
  run = state;
  if (state.phase === "complete") {
    scorecard(state);
    return;
  }
  const isReveal = state.phase === "reveal";
  const attempt = isReveal ? state.attempts.at(-1) : null;
  el("round-edition").textContent = `Daily #${state.edition} · ${formatDate(state.date)}`;
  el("round-title").textContent = state.metric.label;
  el("round-number").textContent = `Call ${state.round} / ${state.rounds}`;
  track("round-track", state, !isReveal);
  profile("known", state.previous, state.metric);
  profile("next", state.challenger, state.metric);
  el("next-card").dataset.outcome = isReveal ? (attempt.correct ? "correct" : "missed") : "";
  el("next-tag").textContent = isReveal ? "Revealed total" : "Make the call";
  el("question").hidden = isReveal;
  el("question").textContent = `Does ${state.challenger.name} have more or fewer ${state.metric.unit} than ${state.previous.name}?`;
  el("choices").hidden = isReveal;
  el("reveal").hidden = !isReveal;
  el("next").textContent = state.round === state.rounds ? "View scorecard" : "Next comparison";
  if (isReveal) {
    const gap = Math.abs(state.challenger.value - state.previous.value);
    const unit = gap === 1 ? singular[state.metric.unit] : state.metric.unit;
    el("call-result").dataset.outcome = attempt.correct ? "correct" : "missed";
    el("call-result").replaceChildren(node("strong", attempt.correct ? "Correct call." : "Missed call."),
      ` ${state.challenger.name} has ${format.format(gap)} ${attempt.direction === "higher" ? "more" : "fewer"} ${unit}.`);
  }
  sessionStorage.setItem(activeKey, state.id);
  present("round");
  if (from) slideNext(from);
  if (reveal && isReveal) {
    sound.call(attempt.correct ? "4" : "wicket");
    animate(el("next-card"), [{scale: .976, filter: "brightness(1.24)"}, {scale: 1, filter: "brightness(1)"}], {duration: 550});
    await rollValue(el("next-value"), state.challenger.value);
  }
  focusAfter = isReveal ? el("next") : el("round-title");
}

function scorecard(state) {
  run = state;
  sessionStorage.removeItem(activeKey);
  el("score-edition").textContent = `Daily #${state.edition} · ${formatDate(state.date)}`;
  el("score").textContent = state.score;
  el("result-metric").textContent = state.metric.label;
  track("score-track", state);
  el("share-status").textContent = "";
  el("score-players").replaceChildren(...state.players.map((player, index) => {
    const row = document.createElement("li");
    const result = state.attempts[index - 1];
    const mark = node("span", result ? (result.correct ? "✓" : "×") : "–");
    mark.className = result ? (result.correct ? "correct-call" : "missed-call") : "";
    mark.setAttribute("aria-label", result ? (result.correct ? "Correct call" : "Missed call") : "First player");
    row.append(mark, node("span", player.name), node("strong", format.format(player.value)));
    return row;
  }));
  present("score");
  clock();
  animate(el("score-view"), [{transform: "translateY(12px)", opacity: .35}, {transform: "translateY(0)", opacity: 1}], {duration: 420});
  focusAfter = el("score-title");
}

el("start").addEventListener("click", () => perform(async () => {
  const daily = home.daily;
  if (daily?.status === "complete") scorecard(await api(`${base}/runs/${daily.id}/score`));
  else await showRun(daily?.id ? await api(`${base}/runs/${daily.id}`) : await api(base + "/runs", {}));
}));

function pick(choice) {
  if (busy || run?.phase !== "guess" || document.body.dataset.view !== "round") return;
  el(choice).setAttribute("data-selected", "");
  return perform(async () => {
    try {
      sound.strike("1");
      const answer = await api(`${base}/runs/${run.id}/guess`, {round: run.round, pick: choice});
      await showRun(answer, {reveal: true});
    } finally {
      el(choice).removeAttribute("data-selected");
    }
  });
}

el("higher").addEventListener("click", () => pick("higher"));
el("lower").addEventListener("click", () => pick("lower"));
document.addEventListener("keydown", event => {
  if (event.repeat || event.altKey || event.metaKey || event.ctrlKey || document.querySelector("dialog[open]")) return;
  const key = event.key.toLowerCase();
  if ((key === "h" || key === "l") && run?.phase === "guess" && !busy) {
    event.preventDefault();
    pick(key === "h" ? "higher" : "lower");
  }
});
el("next").addEventListener("click", () => perform(async () => {
  const from = el("next-card").getBoundingClientRect();
  const state = await api(`${base}/runs/${run.id}/next`, {round: run.round});
  await showRun(state, {from});
}));

el("today").addEventListener("click", () => perform(() => lobby()));
el("retry").addEventListener("click", () => perform(() => lobby()));
el("help").addEventListener("click", () => el("rules").showModal());
el("history").addEventListener("click", () => perform(async () => {
  const {scores} = await api(base + "/history");
  el("history-empty").hidden = scores.length > 0;
  el("history-list").replaceChildren(...scores.map(score => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.className = "outline";
    const details = node("span", formatDate(score.date));
    details.append(node("small", score.metric));
    button.append(details, node("b", `${score.score}/5`));
    button.addEventListener("click", () => perform(async () => {
      const result = await api(`${base}/runs/${score.id}/score`);
      el("history-dialog").close();
      scorecard(result);
    }));
    row.append(button);
    return row;
  }));
  el("history-dialog").showModal();
}));
el("logout").addEventListener("click", () => perform(async () => {
  await signOut();
  el("history-dialog").close();
  await lobby();
}));

el("share").addEventListener("click", async () => {
  if (run?.phase !== "complete") return;
  const marks = run.attempts.map(a => a.correct ? "🟩" : "🟥").join("");
  const url = new URL("./", window.location.href).href;
  const share = {
    title: "Crickillion · Higher or Lower",
    text: `Higher or Lower #${run.edition} · ${run.score}/5\n${marks}\n${run.metric.label}`,
    url,
  };
  try {
    if (navigator.share) await navigator.share(share);
    else {
      await navigator.clipboard.writeText(`${share.text}\n${url}`);
      el("share-status").textContent = "Result copied.";
    }
  } catch (error) {
    if (error.name !== "AbortError") el("share-status").textContent = "Sharing is unavailable in this browser.";
  }
});

const gesture = new AbortController();
function prime() {
  gesture.abort();
  sound.setEnabled(soundOn).catch(() => {});
}
document.addEventListener("pointerdown", prime, {signal: gesture.signal, capture: true});
document.addEventListener("keydown", prime, {signal: gesture.signal, capture: true});
el("sound").addEventListener("click", async () => {
  soundOn = !soundOn;
  try {
    await sound.setEnabled(soundOn);
  } catch {
    soundOn = false;
  }
  localStorage.setItem("stadiumSound", soundOn ? "on" : "off");
  el("sound").setAttribute("aria-pressed", String(soundOn));
});

function clock() {
  if (resetAt === undefined) return;
  const now = performance.now();
  const seconds = Math.max(0, Math.ceil((resetAt - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const countdown = seconds ? `Next puzzle in ${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds % 60).padStart(2, "0")}s`
    : "The new puzzle is open.";
  if (el("countdown").textContent !== countdown) el("countdown").textContent = countdown;
  if (!seconds && !busy && document.body.dataset.view === "lobby" && now >= retryAt) {
    retryAt = now + 30000;
    perform(() => lobby());
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) clock();
});
setInterval(clock, 1000);

perform(async () => {
  const status = await api(base + "/home");
  updateHome(status);
  if (status.daily?.id === sessionStorage.getItem(activeKey)) {
    await showRun(await api(`${base}/runs/${status.daily.id}`));
  } else await lobby(status);
});
