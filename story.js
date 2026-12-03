/* Beyond China: story page. Group 02, ISOM-575.
   D3 v7, no build step. All data and every formatted number come from
   window.STORY (data.js, generated from data/facts.json). This file holds
   geometry and motion only. */
(function () {
  "use strict";

  var S = window.STORY;
  var REDUCE = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EASE = d3.easeCubicInOut;
  var COLOR = { china: "#D55E00", gainer: "#0072B2", rest: "#BDBDBD" };
  var W = 1280, LEFT = 64, RIGHT = 1216;

  function ms(t) { return REDUCE ? 0 : t; }

  var svg = d3.select("#stage");
  var state = { step: -1, highlight: null, miss: null, d4cat: 0, token: 0 };

  /* ------------------------------------------------------------------
     text helpers
     ------------------------------------------------------------------ */
  function wrap(text, str, width, lineHeight) {
    text.text(null);
    var words = str.split(" "), line = [], n = 0;
    var x = text.attr("x");
    var tspan = text.append("tspan").attr("x", x).attr("dy", 0);
    words.forEach(function (w) {
      line.push(w);
      tspan.text(line.join(" "));
      if (tspan.node().getComputedTextLength() > width && line.length > 1) {
        line.pop();
        tspan.text(line.join(" "));
        line = [w];
        n += 1;
        tspan = text.append("tspan").attr("x", x).attr("dy", lineHeight).text(w);
      }
    });
    return n + 1;
  }

  function lines(text, arr, lineHeight) {
    text.text(null);
    arr.forEach(function (s, i) {
      text.append("tspan").attr("x", text.attr("x")).attr("dy", i ? lineHeight : 0).text(s);
    });
  }

  /* keep labels at least `gap` apart, in a top-to-bottom list */
  function dodge(items, gap, lo, hi) {
    items.sort(function (a, b) { return a.y - b.y; });
    items.forEach(function (d) { d.ly = d.y; });
    for (var i = 1; i < items.length; i++) {
      if (items[i].ly - items[i - 1].ly < gap) items[i].ly = items[i - 1].ly + gap;
    }
    if (items.length && items[items.length - 1].ly > hi) {
      items[items.length - 1].ly = hi;
      for (var j = items.length - 2; j >= 0; j--) {
        if (items[j + 1].ly - items[j].ly < gap) items[j].ly = items[j + 1].ly - gap;
      }
    }
    if (items.length && items[0].ly < lo) {
      items[0].ly = lo;
      for (var k = 1; k < items.length; k++) {
        if (items[k].ly - items[k - 1].ly < gap) items[k].ly = items[k - 1].ly + gap;
      }
    }
    return items;
  }

  /* policy-date labels: each sits beside its line, flips left near the right edge, and steps to
     another row when it would touch a neighbour. Call only once fonts are ready (it measures). */
  function layMarkers(grp, items, xmax, baseY, rowStep) {
    /* two lines per label: the date, then the event in plain words */
    var rows = [];
    items.sort(function (a, b) { return a.x - b.x; });
    items.forEach(function (o) {
      var parts = o.e.label.split(": ");
      var ev = parts.slice(1).join(": ");
      ev = ev.charAt(0).toUpperCase() + ev.slice(1);
      var t = grp.append("text").attr("class", "policy-label halo");
      var t1 = t.append("tspan").attr("class", "pd").text(parts[0]);
      var t2 = t.append("tspan").attr("dy", 19).text(ev);
      var w = Math.max(t1.node().getComputedTextLength(), t2.node().getComputedTextLength());
      var start = o.x + 6 + w <= xmax;
      var a = start ? o.x + 6 : o.x - 6 - w, b = a + w, r = 0;
      while (rows[r] && rows[r].some(function (iv) { return a < iv[1] + 18 && b > iv[0] - 18; })) r++;
      (rows[r] = rows[r] || []).push([a, b]);
      o.ly = baseY + r * rowStep - 19;      /* top line; the event line sits 19px lower */
      var lx = start ? o.x + 6 : o.x - 6;
      t.attr("text-anchor", start ? "start" : "end").attr("y", o.ly);
      t1.attr("x", lx); t2.attr("x", lx);
    });
    return items;
  }

  /* ------------------------------------------------------------------
     page furniture: kicker, headline, dek, source, Back / Next
     ------------------------------------------------------------------ */
  var chrome = svg.append("g").attr("class", "chrome");
  /* the words that change with each step sit in one group so a step change can fade them in */
  var words = chrome.append("g");
  var kicker = words.append("text").attr("class", "kicker").attr("x", LEFT).attr("y", 52);
  var headline = words.append("text").attr("class", "headline").attr("x", LEFT).attr("y", 100);
  var dek = words.append("text").attr("class", "dek").attr("x", LEFT).attr("y", 136);
  var source = words.append("text").attr("class", "source").attr("x", LEFT).attr("y", 674);

  /* progress: one small square per step, grouped by section, an echo of the 100 squares.
     Click a square to jump. The hint shows on the first step only, until someone moves. */
  var prog = chrome.append("g").attr("class", "prog");
  var hint = chrome.append("text").attr("class", "hint").attr("y", 52).attr("text-anchor", "end")
    .text("Arrow keys, space or click");
  function buildProgress(xRight) {
    var SQ = 9, GAP = 5, SEC = 13, xs = [], x = 0;
    S.steps.forEach(function (st, i) {
      if (i > 0) x += (st.section_index !== S.steps[i - 1].section_index ? SEC : GAP);
      xs.push(x); x += SQ;
    });
    var x0 = xRight - x;
    var cell = prog.selectAll("g").data(S.steps).join("g").attr("class", "cell").attr("role", "button").attr("tabindex", 0)
      .attr("aria-label", function (st, i) { return "Go to step " + (i + 1) + ": " + st.name; });
    cell.append("rect").attr("class", "hit").attr("x", function (st, i) { return x0 + xs[i] - 3; }).attr("y", 28)
      .attr("width", SQ + 6).attr("height", 30);
    cell.append("rect").attr("class", "sq").attr("x", function (st, i) { return x0 + xs[i]; }).attr("y", 39)
      .attr("width", SQ).attr("height", SQ);
    cell.append("title").text(function (st, i) { return (i + 1) + ". " + st.name; });
    cell.on("click", function (ev, st) { go(S.steps.indexOf(st)); })
      .on("keydown", function (ev, st) { if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); go(S.steps.indexOf(st)); } });
    hint.attr("x", x0 - 24);
  }

  function navButton(label, xRight, fn) {
    var g = chrome.append("g").attr("class", "nav").attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", label);
    var t = g.append("text").attr("x", xRight).attr("y", 52).attr("text-anchor", "end").text(label);
    var w = t.node().getComputedTextLength();
    g.append("line").attr("class", "under").attr("x1", xRight - w).attr("x2", xRight).attr("y1", 58).attr("y2", 58);
    g.append("rect").attr("class", "hit").attr("x", xRight - w - 12).attr("y", 26).attr("width", w + 24).attr("height", 44);
    g.on("click", function () { fn(); });
    g.on("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); fn(); }
    });
    return g;
  }
  var nextBtn, backBtn;

  function setChrome(i, headlineOverride, fade) {
    var st = S.steps[i];
    if (fade) words.interrupt().attr("opacity", 0).transition().duration(ms(320)).ease(EASE).attr("opacity", 1);
    kicker.text(null);
    kicker.append("tspan").attr("class", "count").text(st.kicker);
    kicker.append("tspan").attr("dx", 14).text(st.name);
    var htext = headlineOverride || st.headline;
    var n = wrap(headline, htext, 1152, 43);
    if (n === 2) {
      /* balance a two-line headline so the second line is never a stray word */
      var lo = 500, hi = 1152;
      while (hi - lo > 8) { var mid = (lo + hi) / 2; if (wrap(headline, htext, mid, 43) > 2) lo = mid; else hi = mid; }
      n = wrap(headline, htext, hi, 43);
    }
    dek.attr("y", 100 + (n - 1) * 43 + 36);
    wrap(dek, st.dek, 1152, 26);
    source.attr("y", 698 - (st.source.length - 1) * 24);
    lines(source, st.source, 24);
    prog.selectAll(".sq").classed("on", function (s2, j) { return j === i; }).classed("done", function (s2, j) { return j < i; });
    backBtn.classed("off", i === 0).attr("aria-disabled", i === 0);
    nextBtn.classed("off", i === S.steps.length - 1).attr("aria-disabled", i === S.steps.length - 1);
  }

  /* ------------------------------------------------------------------
     chart layers
     ------------------------------------------------------------------ */
  var layers = {
    d1: svg.append("g").attr("class", "layer d1"),
    why: svg.append("g").attr("class", "layer why"),
    ribbon: svg.append("g").attr("class", "layer ribbon-layer"),
    d2: svg.append("g").attr("class", "layer d2"),
    d4: svg.append("g").attr("class", "layer d4"),
    close: svg.append("g").attr("class", "layer close")
  };
  Object.keys(layers).forEach(function (k) { layers[k].attr("opacity", 0).style("display", "none"); });

  function showLayer(name, instant) {
    Object.keys(layers).forEach(function (k) {
      var g = layers[k];
      g.interrupt("layer");
      if (k === name) {
        g.style("display", null);
        g.transition("layer").duration(instant ? 0 : ms(350)).ease(EASE).attr("opacity", 1);
      } else {
        g.attr("opacity", 0).style("display", "none");
      }
    });
  }

  /* ==================================================================
     D1. Of every $100: one hundred squares, grouped by supplier
     ================================================================== */
  var D1 = (function () {
    var g = layers.d1, d = S.d1;
    var PITCH = 32, SIZE = 27, COLS = 4, BASE = 622;
    var colW = (COLS - 1) * PITCH + SIZE;
    var stepX = (RIGHT - LEFT - colW) / (d.groups.length - 1);
    var names = d.groups.map(function (o) { return o.name; });
    function gx(gi) { return LEFT + gi * stepX; }
    function sx(o) { return gx(o.g) + (o.slot % COLS) * PITCH; }
    function sy(o) { return BASE - (Math.floor(o.slot / COLS) + 1) * PITCH + (PITCH - SIZE); }
    function topOf(count) { return BASE - Math.ceil(count / COLS) * PITCH + (PITCH - SIZE); }
    function fill(o) { return COLOR[d.groups[o.g].role]; }

    /* object constancy: a square only changes column when its column shrinks */
    var states = [];
    (function () {
      var cur = [];
      names.forEach(function (nm, gi) {
        for (var s = 0; s < d.counts[d.years[0]][nm]; s++) cur.push({ g: gi, slot: s, moved: -1 });
      });
      states.push(cur);
      for (var yi = 1; yi < d.years.length; yi++) {
        var prev = d.counts[d.years[yi - 1]], now = d.counts[d.years[yi]];
        var next = cur.map(function (o) { return { g: o.g, slot: o.slot, moved: -1 }; });
        var leavers = [], openings = [];
        names.forEach(function (nm, gi) {
          var a = prev[nm], b = now[nm], s;
          if (b < a) {
            cur.forEach(function (o, id) { if (o.g === gi && o.slot >= b) leavers.push({ id: id, slot: o.slot }); });
          } else {
            for (s = a; s < b; s++) openings.push({ g: gi, slot: s });
          }
        });
        leavers.sort(function (p, q) { return cur[p.id].g - cur[q.id].g || q.slot - p.slot; });
        leavers.forEach(function (lv, k) {
          next[lv.id] = { g: openings[k].g, slot: openings[k].slot, moved: k };
        });
        states.push(next);
        cur = next;
      }
    })();

    g.append("g").selectAll("line").data(d.groups).join("line").attr("class", "rule")
      .attr("x1", function (o, i) { return gx(i); }).attr("x2", function (o, i) { return gx(i) + colW; })
      .attr("y1", BASE + 8).attr("y2", BASE + 8);

    var ghost = g.append("rect").attr("class", "d1-ghost").attr("opacity", 0);
    var ghostTag = g.append("text").attr("class", "note").attr("opacity", 0);

    var squares = g.append("g").selectAll("rect").data(d3.range(states[0].length)).join("rect")
      .attr("width", SIZE).attr("height", SIZE);

    var labels = g.append("g").selectAll("g").data(d.groups).join("g");
    labels.append("text").attr("class", "d1-name").text(function (o) { return o.name; });
    labels.append("text").attr("class", "d1-count").attr("y", 32);
    labels.filter(function (o) { return o.role === "china"; }).select(".d1-name").classed("strong", true);

    var yearX = gx(2);
    var yearText = g.append("text").attr("class", "d1-year").attr("x", yearX - 5).attr("y", 300);
    var line = g.append("text").attr("class", "d1-line").attr("x", yearX).attr("y", 352).attr("opacity", 0);
    lines(line, d.line, 40);

    function place(yi, dur, stagger) {
      var st = states[yi], yr = d.years[yi];
      squares.interrupt();
      squares.transition().duration(function (id) { return st[id].moved >= 0 ? dur : 0; })
        .delay(function (id) { return st[id].moved >= 0 ? st[id].moved * stagger : 0; })
        .ease(EASE)
        .attr("x", function (id) { return sx(st[id]); })
        .attr("y", function (id) { return sy(st[id]); })
        .attr("fill", function (id) { return fill(st[id]); });
      labels.interrupt();
      labels.transition().duration(dur).ease(EASE)
        .attr("transform", function (o, i) { return "translate(" + gx(i) + "," + (topOf(d.counts[yr][o.name]) - 50) + ")"; });
      labels.select(".d1-count").text(function (o) { return d.labels[yr][o.name]; });
      yearText.text(yr);
    }

    function snap(yi) {
      var st = states[yi], yr = d.years[yi];
      squares.interrupt()
        .attr("x", function (id) { return sx(st[id]); })
        .attr("y", function (id) { return sy(st[id]); })
        .attr("fill", function (id) { return fill(st[id]); });
      labels.interrupt().attr("transform", function (o, i) {
        return "translate(" + gx(i) + "," + (topOf(d.counts[yr][o.name]) - 50) + ")";
      });
      labels.select(".d1-count").text(function (o) { return d.labels[yr][o.name]; });
      yearText.text(yr);
    }

    function closing(on, instant) {
      var t = instant ? 0 : ms(600);
      var top = topOf(d.china_start);
      ghost.attr("x", gx(0) - 6).attr("y", top - 6).attr("width", colW + 12).attr("height", BASE - top + 12);
      ghostTag.attr("x", gx(0) - 6).attr("y", top - 16).text(d.labels[d.years[0]][names[0]] + " in " + d.years[0]);
      ghost.interrupt().transition().duration(t).ease(EASE).attr("opacity", on ? 0.75 : 0);
      ghostTag.interrupt().transition().duration(t).ease(EASE).attr("opacity", on ? 1 : 0);
      line.interrupt().transition().duration(t).delay(on && !instant ? ms(250) : 0).ease(EASE).attr("opacity", on ? 1 : 0);
    }

    function run(token) {
      var yi = 0, last = d.years.length - 1;
      function tick() {
        if (token !== state.token) return;
        yi += 1;
        var movers = states[yi].filter(function (o) { return o.moved >= 0; }).length;
        place(yi, 460, 34);
        if (yi < last) d3.timeout(tick, 520 + movers * 20);
      }
      snap(0);
      d3.timeout(tick, 500);
    }

    return {
      enter: function (stepId, from, token) {
        var last = d.years.length - 1;
        if (stepId === "d1-2017") { snap(0); closing(false, true); }
        else if (stepId === "d1-run") {
          closing(false, from !== "d1-2025");
          if (from === "d1-2017" && !REDUCE) run(token); else snap(last);
        } else { snap(last); closing(true, from !== "d1-run"); }
      }
    };
  })();

  /* ==================================================================
     WHY. Why did the share fall so fast? China's dollars against the total
     ================================================================== */
  var Why = (function () {
    var g = layers.why, d = S.why;
    /* Form: one zero-based dollar axis, one stacked bar per year, China at the base and every other
       supplier on top, with China's share printed under each bar. Chosen over an indexed (2017 = 100)
       pair of lines because a room reads it in one look without first learning what an index is:
       the whole bar is the total, the vermillion block is China, and the row underneath turns the
       two into the share. Dollars and share sit together and there is no second axis. */
    var X0 = 250, X1 = 800, BASE = 560, TOP = 300;
    var n = d.years.length;
    var x = d3.scaleBand().domain(d3.range(n)).range([X0, X1]).paddingInner(0.4).paddingOuter(0.1);
    var bw = x.bandwidth(), step = x.step();
    var y = d3.scaleLinear().domain([0, d3.max(d.total)]).range([BASE, TOP]);
    function cx(i) { return x(i) + bw / 2; }

    g.append("line").attr("class", "rule").attr("x1", X0 - 6).attr("x2", X1 + 6).attr("y1", BASE + 0.5).attr("y2", BASE + 0.5);
    g.append("g").selectAll("text").data(d.years).join("text").attr("class", "axis").attr("text-anchor", "middle")
      .attr("x", function (yr, i) { return cx(i); }).attr("y", BASE + 26).text(function (yr) { return yr; });
    g.append("text").attr("class", "note").attr("x", X0 - 18).attr("y", BASE + 60).attr("text-anchor", "end").text(d.share_label);
    var shares = g.append("g").selectAll("text").data(d.share).join("text").attr("class", "why-share").attr("text-anchor", "middle")
      .attr("x", function (v, i) { return cx(i); }).attr("y", BASE + 60).text(function (v) { return v; })
      .classed("strong", function (v, i) { return i === 0 || i === n - 1; });

    var policy = g.append("g").attr("class", "policy");
    var bars = g.append("g").selectAll("g").data(d.years).join("g");
    var rest = bars.append("rect").attr("x", function (yr, i) { return x(i); }).attr("width", bw).attr("fill", COLOR.rest);
    var china = bars.append("rect").attr("x", function (yr, i) { return x(i); }).attr("width", bw).attr("fill", COLOR.china);
    bars.append("rect").attr("class", "hit").attr("fill", "transparent")
      .attr("x", function (yr, i) { return x(i) - (step - bw) / 2; }).attr("width", step).attr("y", TOP - 30).attr("height", BASE - TOP + 30);
    bars.append("title").text(function (yr, i) { return d.hover[i]; });

    /* end labels: totals above the first and last bars, the two parts beside them */
    var ends = g.append("g");
    function endLabel(i, anchor, dx, yMid, name, val) {
      var t = ends.append("text").attr("class", "why-lab").attr("text-anchor", anchor)
        .attr("x", anchor === "end" ? x(i) - dx : x(i) + bw + dx).attr("y", yMid - 4);
      t.append("tspan").text(name);
      t.append("tspan").attr("class", "v").attr("x", t.attr("x")).attr("dy", 23).text(val);
    }
    var L = d.labels, c0 = d.china[0], c1 = d.china[n - 1], t0 = d.total[0], t1 = d.total[n - 1];
    endLabel(0, "end", 14, (y(t0) + y(c0)) / 2, "All others", L.rest0);
    endLabel(0, "end", 14, (y(c0) + BASE) / 2, "China", L.china0);
    endLabel(n - 1, "start", 14, (y(t1) + y(c1)) / 2, "All other suppliers", L.rest1);
    endLabel(n - 1, "start", 14, (y(c1) + BASE) / 2, "China", L.china1);
    ends.selectAll("text").filter(function () { return d3.select(this).text().indexOf("China") === 0; }).select("tspan").classed("strong", true);
    var tot = g.append("g");
    [[0, L.total0], [n - 1, L.total1]].forEach(function (p) {
      tot.append("text").attr("class", "d2-val now").attr("text-anchor", "middle").attr("x", cx(p[0]))
        .attr("y", y(d.total[p[0]]) - 9).text(p[1]);
    });

    var cap = g.append("text").attr("class", "why-cap").attr("x", 990).attr("y", TOP + 6);
    var read = g.append("text").attr("class", "d4-read halo").attr("text-anchor", "middle").attr("opacity", 0);

    var laid = false;
    function layout() {
      if (laid) return; laid = true;
      wrap(cap, d.caption, RIGHT - 990, 29);
      var evs = S.policy.filter(function (e) { return e.charts.indexOf("why") >= 0; }).map(function (e) {
        var yi = d.years.indexOf(e.year);
        var frac = ((e.month - 1) + (e.day - 1) / 30) / 12;       /* 0 = Jan 1, 1 = Dec 31 */
        return { e: e, x: cx(yi) + (frac - 0.5) * step, yi: yi };
      }).filter(function (o) { return o.yi >= 0; });
      layMarkers(policy, evs, 1180, TOP - 46, -48);
      evs.forEach(function (o) {
        /* stop above the nearest bar top, and above the total label on the first and last bars */
        var floor = d3.min(d.years.map(function (yr, i) {
          if (Math.abs(cx(i) - o.x) > step * 0.75) return BASE;
          return y(d.total[i]) - (i === 0 || i === n - 1 ? 30 : 8);
        }));
        policy.insert("line", ":first-child").attr("class", "policy-line")
          .attr("x1", o.x).attr("x2", o.x).attr("y1", o.ly - 14).attr("y2", floor);
      });
    }

    function hover(i) {
      bars.attr("opacity", function (yr, j) { return i === null || j === i ? 1 : 0.38; });
      shares.classed("strong", function (v, j) { return i === null ? (j === 0 || j === n - 1) : j === i; });
      if (i === null) { read.attr("opacity", 0); tot.attr("opacity", 1); return; }
      tot.attr("opacity", 0);
      read.text(d.hover[i]).attr("x", Math.max(X0 + 90, Math.min(X1 - 40, cx(i)))).attr("y", y(d.total[i]) - 12).attr("opacity", 1);
    }
    bars.on("mouseenter", function (ev, yr) { hover(d.years.indexOf(yr)); }).on("mouseleave", function () { hover(null); });

    function draw(animate) {
      var t = animate && !REDUCE ? 1 : 0;
      china.interrupt().attr("y", BASE).attr("height", 0);
      rest.interrupt().attr("y", BASE).attr("height", 0);
      /* China rises first, then everyone else stacks on top: the order the headline reads in */
      china.transition().duration(t ? 650 : 0).delay(function (yr, i) { return t ? i * 45 : 0; }).ease(EASE)
        .attr("y", function (yr, i) { return y(d.china[i]); })
        .attr("height", function (yr, i) { return BASE - y(d.china[i]); });
      rest.transition().duration(t ? 700 : 0).delay(function (yr, i) { return t ? 650 + i * 45 : 0; }).ease(EASE)
        .attr("y", function (yr, i) { return y(d.total[i]); })
        /* a 2px paper gap between the two parts of each bar */
        .attr("height", function (yr, i) { return Math.max(0, y(d.china[i]) - y(d.total[i]) - 2); });
      [ends, tot, cap, policy].forEach(function (sel) {
        sel.interrupt().attr("opacity", t ? 0 : 1);
        if (t) sel.transition().duration(450).delay(1350).ease(EASE).attr("opacity", 1);
      });
    }

    return { enter: function (stepId, from) { layout(); hover(null); draw(from !== null); } };
  })();

  /* ==================================================================
     D3. Ribbon: rank and share of the nine suppliers, by year
     ================================================================== */
  var Ribbon = (function () {
    var g = layers.ribbon, d = S.ribbon;
    var X0 = 262, X1 = 1012, TOP = 232, BOT = 606, PAD = 9, FLAT = 16;
    var years = d.years, n = d.partners.length;
    var x = d3.scalePoint().domain(years).range([X0, X1]);
    var maxSum = d3.max(years.map(function (y, yi) { return d3.sum(d.partners, function (p) { return p.share[yi]; }); }));
    var k = (BOT - TOP - PAD * (n - 1)) / maxSum;

    var bands = d.partners.map(function () { return []; });
    years.forEach(function (y, yi) {
      var order = d3.range(n).sort(function (a, b) { return d.partners[b].share[yi] - d.partners[a].share[yi]; });
      var cur = TOP;
      order.forEach(function (pi) {
        var h = d.partners[pi].share[yi] * k;
        bands[pi][yi] = { y0: cur, y1: cur + h };
        cur += h + PAD;
      });
    });

    var area = d3.area().curve(d3.curveBumpX)
      .x(function (p) { return p.x; }).y0(function (p) { return p.y0; }).y1(function (p) { return p.y1; });
    function pathFor(pi) {
      var pts = [];
      years.forEach(function (y, yi) {
        var b = bands[pi][yi];
        if (yi > 0) pts.push({ x: x(y) - FLAT, y0: b.y0, y1: b.y1 });
        pts.push({ x: x(y), y0: b.y0, y1: b.y1 });
        if (yi < years.length - 1) pts.push({ x: x(y) + FLAT, y0: b.y0, y1: b.y1 });
      });
      return area(pts);
    }

    /* year ticks */
    var axis = g.append("g");
    axis.selectAll("text").data(years).join("text").attr("class", "axis").attr("text-anchor", "middle")
      .attr("x", function (y) { return x(y); }).attr("y", BOT + 34).text(function (y) { return y; });

    var defs = g.append("defs");
    var clips = defs.selectAll("clipPath").data(d.partners).join("clipPath")
      .attr("id", function (p, i) { return "rb-clip-" + i; })
      .append("rect").attr("x", X0 - 2).attr("y", TOP - 10).attr("height", BOT - TOP + 40).attr("width", X1 - X0 + 4);

    var ribbons = g.append("g").selectAll("path").data(d.partners).join("path").attr("class", "ribbon")
      .attr("d", function (p, i) { return pathFor(i); })
      .attr("stroke", "#FBFAF7").attr("stroke-width", 2).attr("stroke-linejoin", "round")
      .attr("clip-path", function (p, i) { return "url(#rb-clip-" + i + ")"; });

    function side(yi, anchor, xPos) {
      var items = d.partners.map(function (p, pi) {
        return { p: p, pi: pi, y: (bands[pi][yi].y0 + bands[pi][yi].y1) / 2 };
      });
      dodge(items, 23, TOP + 4, BOT + 6);
      var grp = g.append("g");
      var sel = grp.selectAll("g").data(items).join("g");
      sel.append("path").attr("class", "leader").attr("d", function (o) {
        if (Math.abs(o.ly - o.y) < 3) return null;
        var xa = anchor === "end" ? X0 - 3 : X1 + 3, xb = anchor === "end" ? xPos + 5 : xPos - 5;
        return "M" + xa + "," + o.y + "L" + xb + "," + o.ly;
      });
      var t = sel.append("text").attr("class", "rb-label").attr("text-anchor", anchor)
        .attr("x", xPos).attr("y", function (o) { return o.ly + 6; });
      t.append("tspan").attr("class", "nm").text(function (o) { return o.p.name + " "; });
      t.append("tspan").attr("class", "v").text(function (o) { return " " + o.p.label[yi]; });
      return sel;
    }
    var leftLabels = side(0, "end", X0 - 22);
    var rightLabels = side(years.length - 1, "start", X1 + 22);
    rightLabels.select("text").filter(function (o) { return d.rank_notes[o.p.name]; })
      .append("tspan").attr("class", "rk").attr("dx", 12).attr("fill", "#5C5C5C")
      .text(function (o) { return d.rank_notes[o.p.name]; });

    var missNote = g.append("text").attr("class", "note").attr("x", RIGHT).attr("y", TOP - 22).attr("text-anchor", "end");

    /* exact values for the hovered ribbon */
    var detail = g.append("g").attr("opacity", 0).style("pointer-events", "none");
    var detailText = detail.selectAll("text").data(years).join("text").attr("class", "rb-detail halo")
      .attr("text-anchor", "middle").attr("x", function (y) { return x(y); });

    function roleOf(p) {
      if (p.role === "china") return "china";
      if (state.highlight) return p.name === state.highlight ? "gainer" : "rest";
      return p.role;
    }
    function paint(hover) {
      ribbons.attr("fill", function (p) { return COLOR[roleOf(p)]; })
        .attr("opacity", function (p) {
          if (hover) return p.name === hover ? 1 : 0.22;
          return 1;
        });
      if (state.highlight && !hover) ribbons.filter(function (p) { return p.name === state.highlight; }).raise();
      var strong = function (o) {
        return hover ? o.p.name === hover : (o.p.role === "china" || o.p.name === state.highlight);
      };
      leftLabels.select("text .nm").classed("strong", strong);
      rightLabels.select("text .nm").classed("strong", strong);
      missNote.text(state.miss ? state.miss + " is not one of these nine suppliers." : "");
    }

    ribbons.on("mouseenter", function (ev, p) {
      var pi = d.partners.indexOf(p);
      paint(p.name);
      d3.select(this).raise();
      detailText.text(function (y, yi) { return p.detail[yi]; })
        .attr("y", function (y, yi) { return Math.max(TOP - 6, bands[pi][yi].y0 - 8); })
        .attr("opacity", function (y, yi) { return yi === 0 || yi === years.length - 1 ? 0 : 1; });
      detail.raise().attr("opacity", 1);
    }).on("mouseleave", function () { paint(null); detail.attr("opacity", 0); });
    ribbons.append("title").text(function (p) { return p.name; });

    function draw(animate) {
      clips.interrupt();
      rightLabels.interrupt();
      var full = X1 - X0 + 4;
      if (!animate) { clips.attr("width", full); rightLabels.attr("opacity", 1); return; }
      var rank = { china: 0, gainer: 1, rest: 2 };
      var seen = { china: 0, gainer: 0, rest: 0 };
      var delay = d.partners.map(function (p) {
        var j = seen[p.role]++;
        return [0, 900 + j * 220, 2300 + j * 160][rank[p.role]];
      });
      clips.attr("width", 0).transition().duration(1700).delay(function (p, i) { return delay[i]; })
        .ease(EASE).attr("width", full);
      rightLabels.attr("opacity", 0).transition().duration(500)
        .delay(function (o) { return delay[o.pi] + 1500; }).ease(EASE).attr("opacity", 1);
    }

    return {
      enter: function (stepId, from) { paint(null); draw(!REDUCE && from !== null && (from === "why" || from.indexOf("d1") === 0)); },
      repaint: function () { paint(null); }
    };
  })();

  /* ==================================================================
     D2. Inside Taiwan's surge: six categories, then machinery by HS line
     ================================================================== */
  var D2 = (function () {
    var g = layers.d2, d = S.d2;
    var BX = 412, BW = 620, BAR = 19, GAP = 3, ROW0 = 226, PITCH = 66;
    var PROW0 = 328, PPITCH = 72;
    var maxV = d3.max(d.cats, function (c) { return Math.max(c.v0, c.v1); });
    var x = d3.scaleLinear().domain([0, maxV]).range([0, BW]);
    var focusIndex = d.cats.findIndex(function (c) { return c.focus; });
    var focus = d.cats[focusIndex];
    function rowY(i) { return ROW0 + i * PITCH; }
    function prowY(i) { return PROW0 + i * PPITCH; }

    g.append("line").attr("class", "rule").attr("x1", BX).attr("x2", BX).attr("y1", ROW0 - 12).attr("y2", rowY(d.cats.length - 1) + 2 * BAR + GAP + 12);

    /* ---- category view ---- */
    var cats = g.append("g");
    var rows = cats.selectAll("g").data(d.cats).join("g")
      .attr("transform", function (c, i) { return "translate(0," + rowY(i) + ")"; });
    rows.append("text").attr("class", "d2-cat").attr("x", LEFT).attr("y", 16).text(function (c) { return c.name; })
      .classed("strong", function (c) { return c.focus; });
    rows.append("text").attr("class", "d2-sub").attr("x", LEFT).attr("y", 39).text(function (c) { return c.hs; });
    rows.append("rect").attr("class", "b0").attr("x", BX).attr("y", 0).attr("height", BAR).attr("fill", COLOR.rest)
      .attr("width", function (c) { return Math.max(1, x(c.v0)); })
      .append("title").text(function (c) { return c.name + ", " + d.year0 + ": " + c.l0; });
    rows.append("rect").attr("class", "b1").attr("x", BX).attr("y", BAR + GAP).attr("height", BAR).attr("fill", COLOR.gainer)
      .append("title").text(function (c) { return c.name + ", " + d.year1 + ": " + c.l1; });
    rows.append("text").attr("class", "d2-val v0").attr("y", BAR - 3)
      .attr("x", function (c) { return BX + Math.max(1, x(c.v0)) + 10; })
      .text(function (c) { return c.focus ? d.year0 + ": " + c.l0 : c.l0; });
    rows.append("text").attr("class", "d2-val now v1").attr("y", 2 * BAR + GAP - 3)
      .text(function (c) { return c.focus ? d.year1 + ": " + c.l1 : c.l1; });

    /* the solid 2025 machinery bar is drawn as its four parts, so it can open later */
    var acc = 0;
    var segs = d.parts.map(function (p) { var a = Math.round(acc); acc += x(p.v1); return { p: p, x0: a, w: Math.round(acc) - a }; });
    var segLayer = g.append("g");
    var ghostSegs = segLayer.selectAll("rect.d2-ghost").data(segs).join("rect").attr("class", "d2-ghost")
      .attr("x", function (s) { return BX + s.x0 + 0.5; }).attr("y", rowY(focusIndex) + BAR + GAP + 0.5)
      .attr("width", function (s) { return Math.max(0, s.w - 1); }).attr("height", BAR - 1).attr("opacity", 0);
    var segRects = segLayer.selectAll("rect.seg").data(segs).join("rect").attr("class", "seg")
      .attr("fill", COLOR.gainer).attr("height", BAR).attr("shape-rendering", "crispEdges");
    segRects.append("title").text(function (s) { return s.p.name + ", " + d.part_year1 + ": " + s.p.l1; });

    /* annotation for the category view */
    var note = cats.append("g");
    var NX = 760, NY = rowY(1) + 44;
    note.append("path").attr("class", "leader")
      .attr("d", "M" + (NX - 14) + "," + (NY - 8) + "H" + (NX - 34) + "V" + (rowY(focusIndex) + 2 * BAR + GAP + 6));
    var gain = note.append("text").attr("class", "d2-caption").attr("x", NX).attr("y", NY);
    lines(gain, d.gain_note, 31);
    var share = note.append("text").attr("class", "note").attr("x", NX).attr("y", NY + 72);
    wrap(share, d.share_note, RIGHT - NX, 25);

    /* ---- product line view ---- */
    var parts = g.append("g").attr("opacity", 0);
    var prow = parts.selectAll("g").data(segs).join("g")
      .attr("transform", function (s, i) { return "translate(0," + prowY(i) + ")"; });
    prow.append("text").attr("class", "d2-cat").attr("x", LEFT).attr("y", 16).text(function (s) { return s.p.name; });
    prow.append("text").attr("class", "d2-sub").attr("x", LEFT).attr("y", 39)
      .text(function (s) { return s.p.code || s.p.note; });
    prow.filter(function (s) { return s.p.code && s.p.note; }).append("text").attr("class", "d2-sub")
      .attr("x", LEFT).attr("y", 61).text(function (s) { return s.p.note; });
    var p0 = prow.append("rect").attr("x", BX).attr("y", 0).attr("height", BAR).attr("fill", COLOR.rest);
    p0.append("title").text(function (s) { return s.p.name + ", " + d.part_year0 + ": " + s.p.l0; });
    prow.append("text").attr("class", "d2-val").attr("y", BAR - 3)
      .attr("x", function (s) { return BX + x(s.p.v0) + 10; })
      .text(function (s, i) { return i === 0 ? d.part_year0 + ": " + s.p.l0 : s.p.l0; });
    prow.append("text").attr("class", "d2-val now").attr("y", 2 * BAR + GAP - 3)
      .attr("x", function (s) { return BX + s.w + 10; })
      .text(function (s, i) { return i === 0 ? d.part_year1 + ": " + s.p.l1 : s.p.l1; });
    var total = parts.append("text").attr("class", "d2-val").attr("x", BX).attr("y", rowY(focusIndex) + 2 * BAR + GAP + 26)
      .text("Machinery from Taiwan: " + d.total0 + " in " + d.part_year0 + ", " + d.total1 + " in " + d.part_year1 + ".");
    /* right column, below the long first bar: what the codes say, the same line for scale,
       and the one outside estimate (PIIE), worded as consistent with, not proof */
    var CX = 790, cy = prowY(1) + 4;
    d.caption.forEach(function (sentence) {
      var t = parts.append("text").attr("class", "d2-caption").attr("x", CX).attr("y", cy);
      cy += wrap(t, sentence, RIGHT - CX, 30) * 30 + 10;
    });
    var ctx = parts.append("text").attr("class", "d2-ctx").attr("x", CX).attr("y", cy);
    cy += wrap(ctx, d.context, RIGHT - CX, 24) * 24 + 12;
    parts.append("line").attr("class", "rule").attr("x1", CX).attr("x2", CX + 40).attr("y1", cy - 10).attr("y2", cy - 10);
    var out = parts.append("text").attr("class", "d2-ctx out").attr("x", CX).attr("y", cy + 12);
    wrap(out, d.outside, RIGHT - CX, 24);

    function segStacked(sel) {
      sel.attr("x", function (s) { return BX + s.x0; }).attr("y", rowY(focusIndex) + BAR + GAP)
        .attr("width", function (s) { return s.w; });
    }
    function segOpen(sel) {
      sel.attr("x", BX).attr("y", function (s, i) { return prowY(i) + BAR + GAP; })
        .attr("width", function (s) { return s.w; });
    }

    function showCats(animate, growBars) {
      var t = animate ? ms(450) : 0;
      g.selectAll("*").interrupt();
      parts.transition().duration(t).ease(EASE).attr("opacity", 0);
      ghostSegs.transition().duration(t).attr("opacity", 0);
      rows.transition().duration(t).ease(EASE).attr("opacity", 1);
      rows.select(".v0").attr("opacity", 1);
      rows.select(".b0").attr("opacity", 1);
      note.transition().duration(t).ease(EASE).attr("opacity", 1);
      segRects.transition().duration(t).ease(EASE).call(segStacked);
      var others = rows.filter(function (c) { return !c.focus; });
      var b1 = rows.select(".b1"), v1 = rows.select(".v1");
      v1.attr("x", function (c) { return BX + Math.max(1, x(c.v1)) + 10; });
      /* the focus row's 2025 bar is the four segments; keep its own rect empty */
      rows.filter(function (c) { return c.focus; }).select(".b1").attr("width", 0);
      if (growBars && !REDUCE) {
        /* 2025 bars start at the 2017 length and extend: the motion is the change */
        others.select(".b1").attr("width", function (c) { return Math.max(1, x(c.v0)); })
          .transition().duration(800).delay(function (c, i) { return 250 + i * 70; }).ease(EASE)
          .attr("width", function (c) { return Math.max(1, x(c.v1)); });
        var clipW = x(focus.v0);
        segRects.interrupt().call(segStacked)
          .attr("width", function (s) { return Math.max(0, Math.min(s.w, clipW - s.x0)); })
          .transition().duration(900).delay(250).ease(EASE)
          .attrTween("width", function (s) {
            var i = d3.interpolateNumber(clipW, x(focus.v1));
            return function (u) { return Math.max(0, Math.min(s.w, i(u) - s.x0)); };
          });
        v1.attr("opacity", 0).transition().duration(400).delay(1000).attr("opacity", 1);
        note.attr("opacity", 0).transition().duration(500).delay(1200).ease(EASE).attr("opacity", 1);
      } else {
        b1.filter(function (c) { return !c.focus; }).attr("width", function (c) { return Math.max(1, x(c.v1)); });
        v1.attr("opacity", 1);
      }
    }

    function showParts(animate) {
      g.selectAll("*").interrupt();
      var others = rows.filter(function (c) { return !c.focus; });
      var frow = rows.filter(function (c) { return c.focus; });
      if (!animate || REDUCE) {
        others.attr("opacity", 0); note.attr("opacity", 0);
        frow.attr("opacity", 1); frow.select(".v0").attr("opacity", 0); frow.select(".v1").attr("opacity", 0);
        frow.select(".b0").attr("opacity", 0);
        ghostSegs.attr("opacity", 1);
        segRects.call(segOpen);
        p0.attr("width", function (s) { return x(s.p.v0); });
        parts.attr("opacity", 1); parts.selectAll("text").attr("opacity", 1);
        return;
      }
      /* 1. clear the stage around the machinery bar */
      others.transition().duration(450).ease(EASE).attr("opacity", 0);
      note.transition().duration(450).ease(EASE).attr("opacity", 0);
      frow.select(".v0").transition().duration(300).attr("opacity", 0);
      frow.select(".v1").transition().duration(300).attr("opacity", 0);
      frow.select(".b0").transition().duration(300).attr("opacity", 0);
      /* 2. the bar separates into its four product lines and each drops to its own row */
      segRects.call(segStacked);
      ghostSegs.attr("opacity", 0).transition().duration(300).delay(450).attr("opacity", 1);
      segRects.transition().duration(350).delay(450).ease(EASE)
        .attr("x", function (s) { return BX + s.x0 + 2; }).attr("width", function (s) { return Math.max(0, s.w - 4); })
        .transition().duration(750).delay(function (s, i) { return 150 + i * 130; }).ease(EASE)
        .call(segOpen);
      /* 3. labels, then the 2024 bars for comparison */
      parts.attr("opacity", 1);
      parts.selectAll("text").attr("opacity", 0).transition().duration(500).delay(1900).ease(EASE).attr("opacity", 1);
      p0.attr("width", 0).transition().duration(700).delay(function (s, i) { return 2000 + i * 90; }).ease(EASE)
        .attr("width", function (s) { return x(s.p.v0); });
    }

    return {
      enter: function (stepId, from) {
        if (stepId === "d2-cats") showCats(from === "d2-parts", from !== "d2-parts" && from !== null);
        else showParts(from === "d2-cats");
      }
    };
  })();

  /* ==================================================================
     D4. The pulse: China's monthly share, with a category switch
     ================================================================== */
  var D4 = (function () {
    var g = layers.d4, d = S.d4;
    var PX0 = 118, PX1 = 1040, PY0 = 268, PY1 = 606;
    var n = d.months.length;
    var x = d3.scaleLinear().domain([0, n - 1]).range([PX0, PX1]);
    var y = d3.scaleLinear().range([PY1, PY0]);

    /* category switch */
    var tabs = g.append("g");
    var tx = LEFT;
    var tab = tabs.selectAll("g").data(d.cats).join("g").attr("class", "tab").attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", function (c) { return "Show " + c.label; });
    tab.each(function (c) {
      var s = d3.select(this);
      var t = s.append("text").attr("x", tx).attr("y", 222).text(c.label);
      t.style("font-weight", 600);
      var w = t.node().getComputedTextLength();
      t.style("font-weight", null);
      s.append("line").attr("class", "under").attr("x1", tx).attr("x2", tx + w).attr("y1", 230).attr("y2", 230);
      s.append("rect").attr("class", "hit").attr("x", tx - 8).attr("y", 198).attr("width", w + 16).attr("height", 40);
      tx += w + 22;
    });
    tab.on("click", function (ev, c) { setCat(d.cats.indexOf(c), true); })
      .on("keydown", function (ev, c) {
        if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); setCat(d.cats.indexOf(c), true); }
      });

    var grid = g.append("g");
    var xAxis = g.append("g");

    /* policy dates: thin dotted lines, short neutral labels near the floor of the plot.
       Timing only; the dek and the source line say so. Laid out on first show (it measures text). */
    var policy = g.append("g").attr("class", "policy");
    var policyLaid = false;
    function layPolicy() {
      if (policyLaid) return; policyLaid = true;
      var evs = S.policy.filter(function (e) { return e.charts.indexOf("d4") >= 0; }).map(function (e) {
        var mi = d.months.indexOf(e.year + "-" + (e.month < 10 ? "0" : "") + e.month);
        var dim = new Date(e.year, e.month, 0).getDate();
        return { e: e, x: x(mi + (e.day - 1) / dim), ok: mi >= 0 };
      }).filter(function (o) { return o.ok; });
      evs.forEach(function (o) {
        policy.append("line").attr("class", "policy-line").attr("x1", o.x).attr("x2", o.x).attr("y1", PY0).attr("y2", PY1);
      });
      layMarkers(policy, evs, PX1 + 16, PY1 - 12, -48);
    }
    d.months.forEach(function (m, i) {
      var mm = m.slice(5);
      if (mm === "01" || mm === "07") {
        xAxis.append("line").attr("class", "rule").attr("x1", x(i)).attr("x2", x(i)).attr("y1", PY1).attr("y2", PY1 + 6);
        xAxis.append("text").attr("class", "axis").attr("text-anchor", "middle").attr("x", x(i)).attr("y", PY1 + 28)
          .text(d.month_labels[i]);
      }
    });

    var lineGen = d3.line().defined(function (v) { return v !== null; })
      .x(function (v, i) { return x(i); }).y(function (v) { return y(v); }).curve(d3.curveMonotoneX);

    var otherPaths = g.append("g").selectAll("path").data(d.cats[0].others).join("path")
      .attr("fill", "none").attr("stroke", COLOR.rest).attr("stroke-width", 2).attr("stroke-linejoin", "round");
    var dots = g.append("g").selectAll("circle").data(d3.range(n)).join("circle")
      .attr("r", 3.5).attr("fill", COLOR.china).attr("opacity", 0.32).attr("cx", function (i) { return x(i); });
    var chinaPath = g.append("path").attr("fill", "none").attr("stroke", COLOR.china).attr("stroke-width", 3.5)
      .attr("stroke-linejoin", "round").attr("stroke-linecap", "round");
    var endDot = g.append("circle").attr("r", 5.5).attr("fill", COLOR.china).attr("stroke", "#FBFAF7").attr("stroke-width", 2)
      .attr("cx", x(n - 1));
    var ends = g.append("g");

    /* hover readout */
    var hair = g.append("line").attr("class", "leader").attr("y1", PY0).attr("y2", PY1).attr("opacity", 0);
    var read = g.append("text").attr("class", "d4-read halo").attr("y", PY0 - 8).attr("opacity", 0);
    g.append("rect").attr("x", PX0 - 10).attr("y", PY0).attr("width", PX1 - PX0 + 20).attr("height", PY1 - PY0)
      .attr("fill", "transparent")
      .on("mousemove", function (ev) {
        var i = Math.max(0, Math.min(n - 1, Math.round(x.invert(d3.pointer(ev, g.node())[0]))));
        var c = d.cats[state.d4cat];
        hair.attr("x1", x(i)).attr("x2", x(i)).attr("opacity", 1);
        var s = d.month_labels[i] + ": China " + c.china_raw_label[i];
        if (c.china_avg_label[i]) s += " that month, " + c.china_avg_label[i] + " 3-month average";
        read.text(s).attr("opacity", 1)
          .attr("text-anchor", i > n * 0.6 ? "end" : "start").attr("x", x(i) + (i > n * 0.6 ? -8 : 8));
      })
      .on("mouseleave", function () { hair.attr("opacity", 0); read.attr("opacity", 0); });

    function setCat(ci, animate) {
      state.d4cat = ci;
      var c = d.cats[ci];
      var t = animate ? ms(650) : 0;
      var top = d3.max(c.china_raw.concat.apply(c.china_raw, c.others.map(function (o) { return o.avg; })));
      y.domain([0, top]).nice(5);
      tab.classed("on", function (cc) { return cc === c; }).attr("aria-pressed", function (cc) { return cc === c; });

      var ticks = y.ticks(5);
      var fmt = d3.format(".0%");
      grid.selectAll("g").data(ticks, function (v) { return v; }).join(
        function (en) {
          var e = en.append("g").attr("opacity", 0).attr("transform", function (v) { return "translate(0," + y(v) + ")"; });
          e.append("line").attr("class", "rule").attr("x1", PX0 - 10).attr("x2", PX1 + 10);
          e.append("text").attr("class", "axis").attr("x", PX0 - 20).attr("y", 6).attr("text-anchor", "end").text(fmt);
          return e;
        },
        function (up) { return up; },
        function (ex) { return ex.transition().duration(t).attr("opacity", 0).remove(); }
      ).transition().duration(t).ease(EASE).attr("opacity", 1)
        .attr("transform", function (v) { return "translate(0," + y(v) + ")"; });

      otherPaths.data(c.others).transition().duration(t).ease(EASE).attr("d", function (o) { return lineGen(o.avg); });
      chinaPath.transition().duration(t).ease(EASE).attr("d", lineGen(c.china_avg));
      dots.transition().duration(t).ease(EASE).attr("cy", function (i) { return y(c.china_raw[i]); });
      endDot.transition().duration(t).ease(EASE).attr("cy", y(c.china_avg[n - 1]));

      var items = [{ name: "China", label: c.latest_label, y: y(c.china_avg[n - 1]), china: true }]
        .concat(c.others.map(function (o) { return { name: o.name, label: o.latest_label, y: y(o.avg[n - 1]) }; }));
      dodge(items, 24, PY0, PY1);
      var e = ends.selectAll("g").data(items, function (o) { return o.name; }).join(function (en) {
        var gg = en.append("g").attr("transform", function (o) { return "translate(0," + o.ly + ")"; });
        gg.append("path").attr("class", "leader");
        gg.append("text").attr("x", PX1 + 24).attr("y", 6);
        return gg;
      });
      e.select("text").attr("class", function (o) { return "d4-end" + (o.china ? " china" : ""); })
        .text(function (o) { return o.name + "  " + o.label; });
      e.select("path").attr("d", function (o) {
        return Math.abs(o.ly - o.y) < 3 ? null : "M" + (PX1 + 8) + "," + (o.y - o.ly) + "L" + (PX1 + 19) + ",0";
      });
      e.transition().duration(t).ease(EASE).attr("transform", function (o) { return "translate(0," + o.ly + ")"; });

      if (S.steps[state.step] && S.steps[state.step].chart === "d4") setChrome(state.step, c.headline);
    }

    return {
      enter: function () { layPolicy(); setCat(state.d4cat, false); },
      setCat: setCat,
      count: d.cats.length
    };
  })();

  /* ==================================================================
     CLOSE. What it means for a sourcing director: one reading per kind of category
     ================================================================== */
  var Close = (function () {
    var g = layers.close, d = S.close;
    var ROW0 = 252, PITCH = 132, BL = 340, BX = 612, BWID = 220, BAR = 18, BP = 30, RX = 880;
    var x = d3.scaleLinear().domain([0, 1]).range([0, BWID]);
    var rows = g.selectAll("g.cl-row").data(d.rows).join("g").attr("class", "cl-row")
      .attr("transform", function (r, i) { return "translate(0," + (ROW0 + i * PITCH) + ")"; });
    rows.filter(function (r, i) { return i > 0; }).append("line").attr("class", "rule")
      .attr("x1", LEFT).attr("x2", RIGHT).attr("y1", -32).attr("y2", -32);
    var names = rows.append("text").attr("class", "cl-name").attr("x", LEFT).attr("y", 4);
    var hs = rows.append("text").attr("class", "d2-sub").attr("x", LEFT);
    var reads = rows.append("text").attr("class", "cl-read").attr("x", RX).attr("y", 4);

    var bar = rows.selectAll("g.cl-bar").data(function (r) { return r.bars; }).join("g").attr("class", "cl-bar")
      .attr("transform", function (b, j) { return "translate(0," + (j * BP - 10) + ")"; });
    bar.append("text").attr("class", "cl-bar-label").attr("x", BL).attr("y", 14).text(function (b) { return b.label; });
    /* a pale track marks 100% of the category, so each bar reads as a share of the whole */
    bar.append("rect").attr("class", "cl-track").attr("x", BX).attr("y", 0).attr("width", BWID).attr("height", BAR);
    var fills = bar.append("rect").attr("x", BX).attr("y", 0).attr("height", BAR)
      .attr("class", function (b) { return b.role === "ghost" ? "cl-ghost" : null; })
      .attr("fill", function (b) { return b.role === "ghost" ? "none" : COLOR[b.role]; });
    fills.append("title").text(function (b) { return b.label + ": " + b.l; });
    var vals = bar.append("text").attr("class", "cl-val").attr("y", 14)
      .attr("x", function (b) { return BX + x(b.v) + 9; }).text(function (b) { return b.l; })
      .classed("soft", function (b) { return b.role === "ghost"; });

    var laid = false;
    function layout() {
      if (laid) return; laid = true;
      names.each(function (r) {
        var nl = wrap(d3.select(this), r.name, BL - LEFT - 28, 25);
        d3.select(this.parentNode).select(".d2-sub").attr("y", 4 + nl * 25);
      });
      hs.text(function (r) { return r.hs; });
      reads.each(function (r) { wrap(d3.select(this), r.text, RIGHT - RX, 27); });
    }

    function draw(animate) {
      var t = animate && !REDUCE;
      fills.interrupt().attr("width", t ? 0 : function (b) { return x(b.v); });
      vals.interrupt().attr("opacity", t ? 0 : 1);
      reads.interrupt().attr("opacity", t ? 0 : 1);
      if (!t) return;
      fills.transition().duration(700).delay(function (b) { return 200 + d.rows.findIndex(function (r) { return r.bars.indexOf(b) >= 0; }) * 260; })
        .ease(EASE).attr("width", function (b) { return x(b.v); });
      vals.transition().duration(300).delay(function (b) { return 800 + d.rows.findIndex(function (r) { return r.bars.indexOf(b) >= 0; }) * 260; }).attr("opacity", 1);
      reads.transition().duration(450).delay(function (r, i) { return 650 + i * 260; }).ease(EASE).attr("opacity", 1);
    }

    return { enter: function (stepId, from) { layout(); draw(from !== null); } };
  })();

  /* ------------------------------------------------------------------
     stepping
     ------------------------------------------------------------------ */
  var charts = { d1: D1, why: Why, ribbon: Ribbon, d2: D2, d4: D4, close: Close };

  function go(i, instant) {
    i = Math.max(0, Math.min(S.steps.length - 1, i));
    var from = state.step >= 0 ? S.steps[state.step] : null;
    if (from && i === state.step && !instant) return;
    state.token += 1;
    state.step = i;
    var st = S.steps[i];
    setChrome(i, null, !!from && !instant);
    if (from) state.moved = true;
    hint.interrupt().transition().duration(ms(300)).attr("opacity", i === 0 && !state.moved ? 1 : 0);
    showLayer(st.chart, !from || from.chart === st.chart);
    charts[st.chart].enter(st.id, instant || !from ? null : from.id, state.token);
    svg.attr("data-step", st.id);
  }

  function next() { go(state.step + 1); }
  function back() { go(state.step - 1); }
  function reset() {
    state.highlight = null; state.miss = null; state.d4cat = 0;
    go(0, true);
  }

  function indexOfStep(id) { return S.steps.findIndex(function (s) { return s.id === id; }); }

  function fromHash() {
    var h = "";
    try { h = decodeURIComponent(window.location.hash.replace(/^#/, "")).trim(); } catch (e) { h = ""; }
    if (!h) return false;
    var key = h.toLowerCase();
    state.highlight = null; state.miss = null;
    /* #step-<id> opens any step directly, for rehearsal and screenshots */
    if (key.indexOf("step-") === 0 && indexOfStep(key.slice(5)) >= 0) { go(indexOfStep(key.slice(5)), true); return true; }
    if (key === "taiwan") { go(indexOfStep("d2-cats"), true); return true; }
    var hit = S.ribbon.partners.filter(function (p) { return p.name.toLowerCase() === key; })[0];
    if (hit) state.highlight = hit.name; else state.miss = h;
    go(indexOfStep("ribbon"), true);
    return true;
  }

  function start() {
    backBtn = navButton("Back", RIGHT - 72, back);
    nextBtn = navButton("Next", RIGHT, next);
    buildProgress(RIGHT - 72 - backBtn.select("text").node().getComputedTextLength() - 30);
    if (!fromHash()) go(0, true);
    svg.attr("data-ready", "1");
  }

  window.addEventListener("keydown", function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var k = ev.key;
    if (k === "ArrowRight" || k === " " || k === "Spacebar" || k === "PageDown") { ev.preventDefault(); next(); }
    else if (k === "ArrowLeft" || k === "PageUp") { ev.preventDefault(); back(); }
    else if (k === "r" || k === "R") { ev.preventDefault(); reset(); }
    else if (S.steps[state.step].chart === "d4" && /^[1-9]$/.test(k) && Number(k) <= D4.count) {
      ev.preventDefault(); D4.setCat(Number(k) - 1, true);
    }
  });
  window.addEventListener("hashchange", fromHash);

  /* wait for the bundled fonts so text can be measured, but never hang on them */
  var started = false;
  function once() { if (!started) { started = true; start(); } }
  if (document.fonts && document.fonts.load) {
    Promise.all([
      document.fonts.load("600 35px 'Source Serif 4'"), document.fonts.load("400 23px 'Source Serif 4'"),
      document.fonts.load("400 18px 'Libre Franklin'"), document.fonts.load("500 18px 'Libre Franklin'"),
      document.fonts.load("600 18px 'Libre Franklin'"),
      document.fonts.load("400 18px 'Libre Franklin Tab'"), document.fonts.load("600 18px 'Libre Franklin Tab'")
    ]).then(once, once);
    window.setTimeout(once, 1500);
  } else { once(); }
})();
