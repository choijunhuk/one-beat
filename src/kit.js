// 게임의 틀: 화면 층, 점수, 안내, 메뉴, 소리 설정, 정리
import { makeSound } from "./sound.js";
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const touch = matchMedia("(hover: none)").matches;
export const ease = (t) => 1 - (1 - t) ** 3;
export const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; parent?.append(e); return e; };
const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ON = SVG('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'), OFF = SVG('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="m16.5 9.5 5 5m0-5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'), MENU = SVG('<path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');

export function kit(root, id, name, track, { label = name } = {}) {
  root.innerHTML = `<h1 class="sr">${name}</h1><div class="board"></div><div class="hud"></div><div class="foot"><p class="tip" role="status"></p><div class="keys"></div></div><div class="veil" aria-hidden="true"></div><div class="over" hidden></div><div class="corner"><button type="button" class="ic" data-mute></button><button type="button" class="ic" data-menu aria-label="메뉴">${MENU}</button></div>`;
  const q = (s) => root.querySelector(s), off = [], sound = makeSound(track), over = q(".over"), back = [".board", ".hud", ".foot"].map(q);
  const KEY = `best2-${id}`; // 끝없이 버티던 옛 판의 점수와는 비교할 수 없어 따로 적는다
  let best = 0, from = null, alive = true, raf = 0, last = 0, panel = null, menu = null, tremble = !calm;
  try { best = +localStorage.getItem(KEY) || 0; const t = localStorage.getItem("tremble"); if (t) tremble = t === "1"; } catch {}
  const mute = q("[data-mute]"), paintMute = () => { mute.innerHTML = sound.set.mute ? OFF : ON; mute.setAttribute("aria-label", sound.set.mute ? "소리 켜기" : "소리 끄기"); };

  const k = {
    root, sound, id, board: q(".board"), hud: q(".hud"), foot: q(".foot"), veil: q(".veil"), corner: q(".corner"),
    listen(t, type, fn, opt) { t.addEventListener(type, fn, opt); off.push(() => t.removeEventListener(type, fn, opt)); },
    onStop(fn) { off.push(fn); },
    get tremble() { return tremble; }, get best() { return best; },
    record(n) { if (n <= best) return false; best = n; try { localStorage.setItem(KEY, n); } catch {} return true; },
    keep(key, v) { try { if (v === undefined) return localStorage.getItem(`${id}-${key}`); localStorage.setItem(`${id}-${key}`, v); } catch {} return null; },
    tip(t) { const e = q(".tip"); if (e.dataset.t === t) return; e.dataset.t = t; e.innerHTML = t; e.classList.toggle("on", !!t); },
    button(html, fn, cls) { // 마우스로 눌렀으면 키보드 조작을 게임으로 돌려준다
      const b = el("button", cls, q(".keys"), html); b.type = "button"; b.addEventListener("click", (e) => { fn(); if (e.detail) k.focus(); }); return b;
    },
    focus() { q("canvas")?.focus({ preventScroll: true }); },
    /** 판을 가리는 창. 뒤는 누를 수 없고, 닫으면 초점이 게임으로 돌아간다 */
    open({ cls = "", html, esc, wait = 0, first = "button" }) {
      from = panel ? from : document.activeElement; k.close(false); panel = { esc }; q(".banner")?.classList.remove("on"); over.className = "over " + cls; over.innerHTML = html; over.hidden = false; back.forEach((e) => { e.inert = true; }); const box = over.firstElementChild, title = q(".title:not(.off)"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", box.querySelector("h2")?.textContent ?? ""); if (title) title.inert = true; q("[data-menu]").disabled = cls !== "menu"; root.classList.add("covered"); sound.muffle(true);
      const mine = panel, f = () => alive && panel === mine && over.querySelector(first)?.focus({ preventScroll: true }); wait ? setTimeout(f, wait) : f(); return over;
    },
    close(focus = true) { if (!panel) return; panel = null; menu = null; over.hidden = true; over.className = "over"; over.innerHTML = ""; over.onkeydown = null; q("[data-menu]").disabled = false; const title = q(".title:not(.off)"); if (title) title.inert = false; back.forEach((e) => { e.inert = false; }); root.classList.remove("covered"); sound.muffle(false); if (focus) title ? (from?.isConnected ? from : title.querySelector(".btn")).focus({ preventScroll: true }) : k.focus(); },
    get paused() { return !!panel; },
    /** Esc로 여는 메뉴. 게임이 단추를 더할 수 있다 */
    menuItems: () => [],
    menu() {
      if (panel) return; const items = k.menuItems(), s = sound.set, row = (key, text) => `<label class="row"><span>${text}</span><input type="range" min="0" max="100" step="5" value="${Math.round(s[key] * 100)}" data-vol="${key}"></label>`;
      const o = k.open({ cls: "menu", esc: () => k.close(), html: `<div class="sheet"><h2>${label}</h2>${row("music", "음악")}${row("sfx", "효과음")}<label class="row"><span>화면 흔들림</span><input type="checkbox" ${tremble ? "checked" : ""} data-tremble></label><div class="stack"><button type="button" class="btn">계속하기</button>${items.map(([t], i) => `<button type="button" data-i="${i}">${t}</button>`).join("")}</div><a href="https://github.com/choijunhuk/${id}">소스 코드</a></div>`, first: ".btn" }); menu = panel;
      o.querySelector(".btn").onclick = () => k.close(); o.querySelectorAll("[data-i]").forEach((b) => { b.onclick = () => { k.close(); items[b.dataset.i][1](); }; });
      o.querySelectorAll("[data-vol]").forEach((r) => { r.oninput = () => { sound.change(r.dataset.vol, r.value / 100); if (s.mute) { sound.change("mute", false); paintMute(); } }; r.onchange = () => r.dataset.vol === "sfx" && sound.fx((v, t, to) => v.bell(660, t, .2, .6, to)); });
      o.querySelector("[data-tremble]").onchange = (e) => { tremble = e.target.checked; try { localStorage.setItem("tremble", tremble ? 1 : 0); } catch {} };
    },
    /** 매 장면마다 fn(움직임용 dt, 시각, 실제로 흐른 시간). hand(1/30)을 부르면 손으로 한 장면씩 넘긴다(녹화와 시험용) */
    loop(fn) {
      let own = 0, byHand = false; k.hand = (dt) => { byHand = true; own += dt; fn(dt, own, dt); };
      const go = (t) => { if (!alive) return; raf = requestAnimationFrame(go); const real = Math.max(0, t - last) / 1000; last = t; if (document.hidden || byHand) return; own = t / 1000; fn(Math.min(real, .05), own, Math.min(real, .4)); }; // 첫 장면의 시각은 기준보다 앞설 수 있다
      last = performance.now(); raf = requestAnimationFrame(go);
    },
    stop() { alive = false; cancelAnimationFrame(raf); off.forEach((f) => f()); sound.stop(); root.replaceChildren(); },
  };
  mute.addEventListener("click", (e) => { sound.change("mute", !sound.set.mute); paintMute(); sound.fx((v, t, to) => v.bell(660, t, .2, .6, to)); if (e.detail && !panel) k.focus(); }); paintMute();
  q("[data-menu]").addEventListener("click", () => menu === panel && panel ? k.close() : k.menu());
  k.listen(window, "keydown", (e) => { if (e.key !== "Escape" || e.defaultPrevented) return; if (panel) panel.esc?.(); else if (!root.classList.contains("intro")) k.menu(); });
  for (const type of ["pointerdown", "keydown"]) k.listen(window, type, () => sound.wake(), { capture: true });
  k.listen(document, "visibilitychange", () => sound.rest(document.hidden));
  return k;
}
