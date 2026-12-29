import {apiOrigin} from "./hosting-config.mjs";
import {createSession} from "./session.mjs";
import {playerSearchIndex, findPlayer} from "./search.mjs";

const {api, watch} = createSession(apiOrigin);
watch();
const game = document.body.dataset.game;
const base = "/api/arcade/" + game + "/";
const grid = game === "cross-crease";
const numeric = game === "stat-chase";
const title = document.querySelector("h1").textContent;
const el = id => document.getElementById(id);
const date = text => new Date(text + "T00:00:00Z").toLocaleDateString("en-IN",
  {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
const number = n => n.toLocaleString("en-IN");
let run, players, correction, selected, today, resetTimer;
let busy = false;

function tag(type, text, cls) {
  const node = document.createElement(type);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, click, cls = "outline") {
  const b = tag("button", text, cls);
  b.type = "button";
  b.addEventListener("click", click);
  return b;
}
function notice(text = "", error = false) {
  el("note").textContent = text;
  el("note").classList.toggle("bad", error);
}
function clearCorrection() {
  correction = null;
  el("submit").textContent = "Guess";
}
async function request(task) {
  if (busy) return;
  busy = true;
  el("error").textContent = "";
  el("retry").hidden = true;
  el("panel").setAttribute("aria-busy", "true");
  try {
    await task();
  } catch (error) {
    if (error.status === 401) return location.replace("../?play=" + game + "#sign-in");
    if (error.status === 410) return location.reload();
    if (error.status === 400 && run) {
      notice(error.message, true);
      el("name").select();
    } else {
      el("error").textContent = error.message;
      el("loading").hidden = true;
      el("retry").hidden = false;
    }
  } finally {
    busy = false;
    el("panel").removeAttribute("aria-busy");
  }
}
function send(action, values = {}) {
  return request(async () => {
    const updated = await api(base + run.id, {revision: run.revision, action, ...values});
    render(updated);
    if (run.cells && !run.done) el("name").focus({preventScroll: true});
    else el("board").focus({preventScroll: true});
  });
}
function choose(index, focus) {
  selected = index;
  for (const item of document.querySelectorAll("[data-square]")) {
    item.setAttribute("aria-pressed", String(+item.dataset.square === selected));
  }
  const a = run.axes[Math.floor(index / 3)][2];
  const b = run.axes[3 + index % 3][2];
  el("pair").textContent = a + " + " + b;
  clearCorrection();
  if (focus) {
    notice();
    el("name").focus();
  }
}
function drawGrid(board) {
  const surface = tag("div", undefined, "grid");
  function team([slug, code, full]) {
    const badge = tag("div", undefined, "badge");
    const logo = tag("img");
    logo.src = "../assets/ipl-teams/" + slug + ".webp";
    logo.alt = full;
    badge.title = full;
    badge.append(logo, tag("span",code));
    return badge;
  }
  surface.append(tag("span","×","cross"), ...run.axes.slice(3).map(team));
  run.cells.forEach(({name, hit}, i) => {
    const a = run.axes[Math.floor(i/3)];
    const b = run.axes[3 + i%3];
    if (i%3 === 0) surface.append(team(a));
    const item = name ? tag("span",name,hit ? "tile hit" : "tile missed")
      : button("+", () => choose(i,true), "tile");
    if (!name) {
      item.dataset.square = i;
      item.setAttribute("aria-label",a[2] + " and " + b[2]);
    }
    surface.append(item);
  });
  const pair = tag("p",run.done ? "Unfilled squares show one possible answer each." : "", "pair");
  pair.id = "pair";
  board.append(surface,pair);
  if (!run.done) choose(run.cells[selected] && !run.cells[selected].name ? selected : run.cells.findIndex(c=>!c.name),false);
}
function drawList(board) {
  if (run.team) {
    board.append(tag("p",date(run.matchDate) + " · " + run.stage,"eyebrow"));
    const heading = tag("h2");
    heading.append(tag("em",run.team), run.title.slice(run.team.length));
    board.append(heading);
  } else board.append(tag("h2",run.title));
  const list = tag("div",undefined,"roster");
  for (const {name,hit,hint,rank} of run.cells) {
    const row = tag("div",undefined,"entry" + (hit ? " hit" : name ? " missed" : ""));
    row.append(tag("small",String(rank).padStart(2,"0")),tag("strong",name || (run.team ? hint : "—")));
    if (!run.team) row.append(tag("b",number(hint)));
    list.append(row);
  }
  board.append(list);
}
function drawNames(board) {
  if (grid) drawGrid(board);
  else drawList(board);
  const misses = run.moves.filter(move=>move.cell===-1);
  const last = run.moves.at(-1);
  if (!run.done) {
    const remaining = 4 - misses.length;
    el("status").textContent = remaining + (remaining===1 ? " life" : " lives");
    if (last) notice(last.name + (last.cell < 0 ? (grid ? " didn’t play for both teams." : " isn’t on this list.") : " · Correct!"),last.cell<0);
    if (misses.length) board.append(tag("p","Misses · " + misses.map(m=>m.name).join(", "),"misses"));
    el("actions").append(button(grid ? "End & show examples" : "End & reveal answers",()=>el("end").showModal(),"quiet"));
  }
}
function estimate(board,q) {
  const form = tag("form",undefined,"estimate");
  const slider = tag("input");
  slider.type = "range";
  const field = tag("input");
  field.type = "number";
  field.inputMode = "numeric";
  field.required = true;
  for (const control of [slider,field]) {
    control.min = 0;
    control.max = q.max;
    control.step = 1;
    control.value = Math.round(q.max/2);
    control.setAttribute("aria-label","Your estimate for " + q.label);
  }
  slider.oninput = () => field.value = slider.value;
  field.oninput = () => slider.value = field.value;
  field.onfocus = () => field.select();
  const scale = tag("div",undefined,"scale");
  scale.append(tag("span","0"),tag("span",number(q.max)));
  form.append(tag("label",q.label),field,slider,scale,tag("button","Lock estimate","primary"));
  form.onsubmit = event => {
    event.preventDefault();
    send("guess",{pick:field.valueAsNumber});
  };
  board.append(form);
}
function reveal(q) {
  const row = tag("div",undefined,"summary");
  const description = tag("div");
  const answer = numeric ? q.answer : q.correction;
  const label = numeric ? q.label : q.options[q.answer].label;
  const value = numeric ? number(answer) : number(q.options[q.answer].value) + " → " + number(answer);
  description.append(tag("strong",q.name),tag("p",label + " · " + value));
  description.append(tag("small",numeric ? "Your estimate · " + number(q.pick) + " (off by " + number(Math.abs(q.answer-q.pick)) + ")"
    : "You chose " + q.options[q.pick].label + " · " + number(q.options[q.pick].value)));
  row.append(description,tag("b","+" + q.points,q.points ? "gain" : "bad"));
  return row;
}
function drawRounds(board) {
  const count = run.history.length;
  if (run.done) {
    for (const q of run.history) board.append(reveal(q));
    return;
  }
  el("status").textContent = "Round " + (count + (run.reveal ? 0 : 1)) + "/6";
  const steps = tag("div",undefined,"steps");
  for (let i=0;i<6;i++) {
    const point = run.history[i]?.points;
    steps.append(tag("i",point ?? "·",point === undefined ? "" : point ? "hit" : "missed"));
  }
  board.append(steps);
  if (run.reveal) {
    const last = run.history.at(-1);
    board.append(tag("h2",numeric ? (last.points === 10 ? "Right on the mark!" : last.points + " of 10 points") :
      (last.points ? "Good call!" : "Appeal denied")));
    if (!numeric) {
      const fact = last.options[last.answer];
      board.append(tag("p",fact.label + " was changed from " + number(last.correction) + " to " + number(fact.value) + ".","pair"));
    }
    board.append(reveal(last));
    el("actions").append(button("Next player →",()=>send("next"),"primary"));
  } else {
    const q = run.question;
    board.append(tag("p","IPL career · 2008–2026","eyebrow"),tag("h2",q.name));
    if (numeric) estimate(board,q);
    else {
      const options = tag("div",undefined,"facts");
      q.options.forEach(({label,value},pick)=>{
        const choice = button(label,()=>send("guess",{pick}),"outline fact");
        choice.append(tag("b",number(value)));
        options.append(choice);
      });
      board.append(options);
    }
  }
}
async function share() {
  const url = new URL("./",location.href).href;
  const marks = run.moves.map(m => (run.cells ? m.cell >= 0 : m.points > 0) ? "🟩" : "🟥").join("");
  const text = ["Crickillion · " + title + " · " + date(run.date),run.score + "/" + run.max + " " + marks,url].join("\n");
  try {
    if (navigator.share) await navigator.share({text});
    else {
      await navigator.clipboard.writeText(text);
      notice("Result copied.");
    }
  } catch (error) {
    if (error.name !== "AbortError") notice(text);
  }
}
function render(data) {
  run = data;
  clearCorrection();
  notice();
  el("rules").hidden = run.done;
  el("panel").hidden = el("history").disabled = false;
  el("loading").hidden = true;
  el("date").textContent = date(run.date);
  el("score").textContent = run.score + " / " + run.max;
  el("status").textContent = run.done ? "Final" : "";
  el("name").value = "";
  el("guess").hidden = run.done || !run.cells;
  el("actions").replaceChildren();
  const board = el("board");
  board.replaceChildren();
  if (run.done) {
    board.append(tag("h2",run.score === run.max ? "Perfect game!" : "Final score","eyebrow"),tag("p",run.score + " / " + run.max,"total"));
    el("actions").append(button("Share result",share,"primary"),
      run.date === today ? button("All games",()=>location.assign("../#games")) : button("Today’s puzzle",()=>location.reload()));
  }
  if (run.cells) drawNames(board);
  else drawRounds(board);
}
el("name").oninput = () => { clearCorrection(); notice(); };
el("guess").onsubmit = event => {
  event.preventDefault();
  if (busy || run.done) return;
  const match = findPlayer(players,el("name").value);
  if (!match.player) return notice("Try a full IPL player name. No life lost.",true);
  if (match.kind === "close" && match.player.id !== correction) {
    correction = match.player.id;
    notice("Did you mean " + match.player.name + "? Press Enter to confirm.");
    el("submit").textContent = "Confirm";
    return;
  }
  send("guess",{playerId:match.player.id,cell:selected});
};
el("history").onclick = () => request(async () => {
  const {scores} = await api(base+"history");
  el("list").replaceChildren(...scores.map(s => button(date(s.date) + "  ·  " + s.score + "/" + s.max,()=>{
    el("results").close();
    request(async()=>render(await api(base+s.id)));
  })));
  if (!scores.length) el("list").textContent = "Your first finished game will appear here.";
  el("results").showModal();
});
el("confirm").onclick = () => { el("end").close(); send("finish"); };
el("help").onclick = () => el("info").showModal();
for (const close of document.querySelectorAll("[data-close]")) close.onclick = () => close.closest("dialog").close();
el("retry").onclick = () => location.reload();
request(async()=>{
  const state = await api(base+"today",{});
  today = state.date;
  const delay = (state.nextResetAt - state.serverTime)*1000 + 400;
  const deadline = Date.now() + delay;
  const refresh = () => {
    if (Date.now() < deadline) return;
    if (!busy) location.reload();
    else resetTimer = setTimeout(refresh,1000);
  };
  resetTimer = setTimeout(refresh,delay);
  document.addEventListener("visibilitychange",()=>{if (!document.hidden) refresh();});
  if (state.cells && !state.done) players = playerSearchIndex((await api("/api/players")).players);
  render(state);
});
