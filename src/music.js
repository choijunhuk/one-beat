// 음악: 라단조, 한 마디 16칸. 위험할수록 북과 현이 겹친다
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORD = [[38, 62, 65, 69], [34, 58, 62, 65], [31, 58, 62, 67], [33, 57, 61, 64]], RIFF = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 3, 1, 2];
export const track = {
  length: (scene) => scene === "king" ? .118 : scene === "title" ? .17 : .138,
  play(v, i, t, heat, scene) {
    const s = i % 16, bar = Math.floor(i / 16) % 8, c = CHORD[bar >> 1], [root, ...up] = c;
    if (s === 0 && bar % 2 === 0) v.pad(up.map((n) => hz(n - 12)), t, .028 + heat * .012, scene === "title" ? 5 : 4, 420 + heat * 900);
    if (scene === "title") { if (s % 8 === 0) v.bass(hz(root), t, .1, .9); if ([0, 6, 10].includes(s) && bar % 2) v.bell(hz(up[(s + bar) % 3] + 12), t, .035, 2); return; }
    if (s % 4 === 0) { v.wood(s === 0 ? 1250 : 980, t, .05); v.drum(s === 0 ? 46 : 58, t, s === 0 ? .32 : .12 + heat * .1); } // 한 박자마다 나무를 친다
    if ([0, 3, 6, 8, 11, 14].includes(s)) v.bass(hz(root + (s === 14 ? 7 : 0)), t, .13, .16);
    if (scene === "doors") { if (s % 4 === 2) v.bell(hz(up[(s >> 2) % 3] + 12), t, .03, 1.4); return; }
    if (heat > .18 && s % 2 === 1) v.tick(t, .02 + heat * .03); if (heat > .3 && (s === 6 || s === 10 || s === 13)) v.drum(96, t, .1 * heat + .04, .16);
    if (heat > .22 || bar > 3) v.pluck(hz(up[RIFF[(s + bar * 3) % 16] % 3] + (RIFF[s] > 2 ? 12 : 0)), t, .02 + heat * .035, .22, 900 + heat * 2600);
    if (heat > .6 && s % 8 === 4) v.tick(t, .12, 1900, .12);
    if (scene === "king") { if (s === 0 || s === 10) v.pluck(hz(root + 12), t, .11, .5, 700); if (s % 2 === 0) v.drum(s % 8 === 0 ? 40 : 74, t, .16, .18); if (bar % 4 === 3 && s > 11) v.drum(60 + s * 6, t, .16, .12); }
  },
};
