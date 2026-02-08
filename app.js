const els = {
  score: document.getElementById("score"),
  streak: document.getElementById("streak"),
  roundPoints: document.getElementById("roundPoints"),

  oppImg: document.getElementById("oppImg"),
  oppName: document.getElementById("oppName"),

  yourImg: document.getElementById("yourImg"),
  yourName: document.getElementById("yourName"),

  placeholder: document.getElementById("placeholder"),

  msg: document.getElementById("msg"),
  roundStatus: document.getElementById("roundStatus"),

  loadingOverlay: document.getElementById("loadingOverlay"),

  newBtn: document.getElementById("newBtn"),
  revealBtn: document.getElementById("revealBtn"),
  submitBtn: document.getElementById("submitBtn"),
  guessInput: document.getElementById("guessInput"),

  hintGenBtn: document.getElementById("hintGenBtn"),
  hintTypeBtn: document.getElementById("hintTypeBtn"),
  hintDexBtn: document.getElementById("hintDexBtn"),

  hintGen: document.getElementById("hintGen"),
  hintTypes: document.getElementById("hintTypes"),
  hintDex: document.getElementById("hintDex"),

  revealName: document.getElementById("revealName"),
  revealTypes: document.getElementById("revealTypes"),
  statsBars: document.getElementById("statsBars")
};

const MAX_ID = 1025;
const ROUND_START = 100;

let scoreVal = 0;
let streakVal = 0;
let roundPts = ROUND_START;

let answerId = null;
let answerName = "";
let answerTypes = [];
let answerStats = [];
let hintUsed = { g:false, t:false, d:false };

// cache species so we don't fetch twice
let speciesCache = null;

function updateUI(){
  els.score.textContent = String(scoreVal);
  els.streak.textContent = String(streakVal);
  els.roundPoints.textContent = String(roundPts);
}

function setLoading(on){
  els.loadingOverlay.classList.toggle("hidden", !on);
  els.newBtn.disabled = on;
  els.submitBtn.disabled = on;
  els.revealBtn.disabled = on;
  els.hintGenBtn.disabled = on || hintUsed.g || !answerId;
  els.hintTypeBtn.disabled = on || hintUsed.t || !answerId;
  els.hintDexBtn.disabled = on || hintUsed.d || !answerId;
}

function normalize(s){
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g,"")
    .replace(/\s+/g," ")
    .trim();
}

function titleCase(s){
  return String(s || "")
    .split(" ")
    .map(w => w ? w[0].toUpperCase() + w.slice(1) : "")
    .join(" ");
}

function setMessage(t){
  els.msg.textContent = t;
}

function resetHintsUI(){
  els.hintGen.textContent = "—";
  els.hintTypes.textContent = "—";
  els.hintDex.textContent = "—";
  els.revealName.textContent = "—";
  els.revealTypes.textContent = "—";
  els.statsBars.innerHTML = "";
}

function censorPokemonName(text, name){
  if(!text || !name) return text;

  const base = name.replace(/-/g, " ").trim();
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\b${escaped}\\b('s)?`, "gi");
  return text.replace(re, "██████");
}

async function fetchJSON(url){
  const res = await fetch(url);
  if(!res.ok) throw new Error("HTTP " + res.status);
  return await res.json();
}

function renderStats(stats){
  els.statsBars.innerHTML = "";
  const maxForDisplay = 200;

  for(const st of stats){
    const row = document.createElement("div");
    row.className = "statRow";

    const name = document.createElement("div");
    name.className = "statName";
    name.textContent = String(st.name).toUpperCase();

    const track = document.createElement("div");
    track.className = "statTrack";

    const fill = document.createElement("div");
    fill.className = "statFill";
    const pct = Math.max(0, Math.min(100, (st.value / maxForDisplay) * 100));
    fill.style.width = pct.toFixed(1) + "%";
    track.appendChild(fill);

    const val = document.createElement("div");
    val.className = "statVal";
    val.textContent = String(st.value);

    row.appendChild(name);
    row.appendChild(track);
    row.appendChild(val);

    els.statsBars.appendChild(row);
  }
}

function pickRandomId(){
  return 1 + Math.floor(Math.random() * MAX_ID);
}

async function loadPokemon(id){
  const p = await fetchJSON(`https://pokeapi.co/api/v2/pokemon/${id}`);
  const name = p.name;

  const types = (p.types || []).map(t => t?.type?.name).filter(Boolean);
  const stats = (p.stats || []).map(s => ({
    name: s?.stat?.name || "stat",
    value: s?.base_stat ?? 0
  }));

  const front = p?.sprites?.front_default || p?.sprites?.other?.["official-artwork"]?.front_default || null;
  const back = p?.sprites?.back_default || p?.sprites?.other?.["official-artwork"]?.front_default || p?.sprites?.front_default || null;

  return { id, name, types, stats, front, back };
}

async function ensureSpecies(){
  if(speciesCache) return speciesCache;
  if(!answerId) return null;

  const s = await fetchJSON(`https://pokeapi.co/api/v2/pokemon-species/${answerId}`);
  speciesCache = s;
  return s;
}

async function newRound(){
  setLoading(true);
  setMessage("");
  els.roundStatus.textContent = "Loading…";

  // reset round state
  roundPts = ROUND_START;
  hintUsed = { g:false, t:false, d:false };
  speciesCache = null;
  answerId = null;
  answerName = "";
  answerTypes = [];
  answerStats = [];

  resetHintsUI();
  updateUI();

  // hide sprites until loaded
  els.placeholder.style.display = "block";
  els.yourImg.classList.add("hiddenSprite");
  els.oppImg.classList.add("hiddenSprite");
  els.yourName.textContent = "???";
  els.oppName.textContent = "—";

  try{
    // pick ids
    const yourId = pickRandomId();
    let oppId = pickRandomId();
    if(oppId === yourId) oppId = pickRandomId();

    const [you, opp] = await Promise.all([loadPokemon(yourId), loadPokemon(oppId)]);

    // store answer
    answerId = you.id;
    answerName = you.name;
    answerTypes = you.types;
    answerStats = you.stats;

    // set sprites
    els.yourImg.onload = () => {};
    els.oppImg.onload = () => {};

    els.yourImg.src = you.back;
    els.oppImg.src = opp.front;

    // show sprites
    els.placeholder.style.display = "none";
    els.yourImg.classList.remove("hiddenSprite");
    els.oppImg.classList.remove("hiddenSprite");

    // silhouette ON
    els.yourImg.classList.add("silhouette");

    // opponent visible
    els.oppName.textContent = titleCase(opp.name.replace(/-/g, " ")).toUpperCase();

    els.roundStatus.textContent = "Guess your Pokémon!";
    setLoading(false);
  } catch(e){
    setLoading(false);
    els.roundStatus.textContent = "Load failed";
    setMessage("Could not load Pokémon. Try New Round again.");
  }
}

function submitGuess(){
  if(!answerName){
    setMessage("Click New Round to start.");
    return;
  }

  const g = normalize(els.guessInput.value);
  if(!g){
    setMessage("Type a guess first.");
    return;
  }

  const ans = normalize(answerName.replace(/-/g," "));
  if(g === ans){
    scoreVal += roundPts;
    streakVal += 1;
    updateUI();
    setMessage(`Correct! +${roundPts} points.`);
    reveal();
    els.roundStatus.textContent = `Correct! Streak: ${streakVal}`;
  } else {
    streakVal = 0;
    updateUI();
    setMessage("Wrong guess!");
    els.roundStatus.textContent = "Wrong guess. Streak reset.";
  }
}

function reveal(){
  if(!answerName) return;

  els.yourImg.classList.remove("silhouette");
  els.yourName.textContent = "???";

  const pretty = titleCase(answerName.replace(/-/g," "));
  els.revealName.textContent = pretty;
  els.revealTypes.textContent = answerTypes.length ? answerTypes.map(t => titleCase(t)).join(", ") : "—";
  renderStats(answerStats);

  // show your name on the field after reveal
  els.yourName.textContent = pretty.toUpperCase();
}

async function hintGen(){
  if(hintUsed.g || !answerId) return;
  hintUsed.g = true;
  roundPts = Math.max(0, roundPts - 10);
  updateUI();
  setLoading(true);

  try{
    const s = await ensureSpecies();
    const gen = s?.generation?.name ? s.generation.name.toUpperCase().replace("-", " ") : "UNKNOWN";
    els.hintGen.textContent = gen;
    setMessage("Generation hint used (-10).");
  } catch(e){
    els.hintGen.textContent = "ERROR";
    setMessage("Could not load generation hint.");
  }

  setLoading(false);
}

function hintType(){
  if(hintUsed.t || !answerId) return;
  hintUsed.t = true;
  roundPts = Math.max(0, roundPts - 15);
  updateUI();

  els.hintTypes.textContent = answerTypes.length
    ? answerTypes.map(t => titleCase(t)).join(", ")
    : "—";

  setMessage("Type hint used (-15).");
}

async function hintDex(){
  if(hintUsed.d || !answerId) return;
  hintUsed.d = true;
  roundPts = Math.max(0, roundPts - 20);
  updateUI();
  setLoading(true);

  try{
    const s = await ensureSpecies();

    const entries = (s?.flavor_text_entries || []).filter(e => e?.language?.name === "en");
    let txt = "No Pokédex text available.";
    if(entries.length){
      const pick = entries[Math.floor(Math.random() * entries.length)];
      txt = (pick?.flavor_text || txt).replace(/\f|\n/g," ").replace(/\s+/g," ").trim();
    }

    txt = censorPokemonName(txt, answerName);
    els.hintDex.textContent = txt;
    setMessage("Pokédex hint used (-20).");
  } catch(e){
    els.hintDex.textContent = "ERROR";
    setMessage("Could not load Pokédex hint.");
  }

  setLoading(false);
}

els.newBtn.onclick = newRound;
els.submitBtn.onclick = submitGuess;
els.revealBtn.onclick = reveal;
els.hintGenBtn.onclick = hintGen;
els.hintTypeBtn.onclick = hintType;
els.hintDexBtn.onclick = hintDex;

els.guessInput.addEventListener("keydown", (e) => {
  if(e.key === "Enter") submitGuess();
});

updateUI();
resetHintsUI();
setLoading(false);
