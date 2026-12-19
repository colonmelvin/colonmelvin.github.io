import {
  $,
  $$,
  TAU,
  phi,
  sin,
  cos,
  max,
  min,
  floor,
  clamp,
  mix,
  smooth,
  step,
  hash,
} from "./tools.js";
export function initPractices({
  forest,
  portal,
  request,
  metrics,
  resetClock,
  afterReturn,
  reduced,
  chime,
  updateSound,
}) {
  // The same golden angle that gathers the fireflies opens into the breathing guide.
  const rhythms = [
    {
      title: "Guided sigh",
      rounds: 3,
      intervals: [
        ["Inhale", 2.5, 0, 0.74],
        ["Sip in", 1, 0.74, 1],
        ["Exhale", 7, 1, 0],
      ],
    },
    {
      title: "Box breathing",
      rounds: 4,
      intervals: [
        ["Inhale", 4, 0, 1],
        ["Hold", 4, 1, 1],
        ["Exhale", 4, 1, 0],
        ["Hold", 4, 0, 0],
      ],
    },
  ];
  let practice = null,
    elapsed = 0,
    waiting = false,
    closing = false,
    enteredAt = 0,
    exitingAt = 0,
    breathLast = 0,
    petals = 0;
  const caption = $("#words h1"),
    rounds = $("#round"),
    description = $("#instruction");
  function note(heading, word, extra) {
    if (caption.textContent !== word) caption.textContent = word;
    if (rounds.textContent !== heading) rounds.textContent = heading;
    if (description.textContent !== extra) description.textContent = extra;
  }
  function petalFrame(amount, turn, cycle, unfold) {
    const { W, H, flat, small, portalY, seedSize, starlight } = metrics();
    const pen = $("#bloom").getContext("2d");
    pen.clearRect(0, 0, W, H);
    const cx = W / 2,
      cy = H * (flat ? 0.42 : small ? 0.43 : 0.44),
      m = min(W * 0.452, H * (flat ? 0.34 : 0.317));
    const scale = reduced ? 0.84 : 0.785 + 0.215 * amount;
    const R = m * scale,
      inner = min(R * 0.83, max(R * 0.67, min(W * 0.29, H * 0.191)));
    pen.save();
    pen.translate(cx, mix(portalY, cy, unfold));
    const shadow = pen.createRadialGradient(0, 0, 0, 0, 0, m * 1.23);
    shadow.addColorStop(0, "#04161280");
    shadow.addColorStop(0.58, "#051d1552");
    shadow.addColorStop(1, "#051d1500");
    pen.globalAlpha = unfold;
    pen.fillStyle = shadow;
    pen.fillRect(-m * 1.3, -m * 1.3, m * 2.6, m * 2.6);
    const size = flat ? 233 : small ? 377 : 610;
    // The original 144 seeds lift from the disc. The outer rows appear
    // as the petals separate to leave room for the breathing cue.
    for (let i = 0; i < size; i++) {
      const u = i / size,
        a = i * phi + mix(-0.12, turn * 0.041, unfold);
      const origin = seedSize * 0.209 * Math.sqrt(min(1, (i + 0.45) / 144));
      const target = inner + (R - inner) * u + (reduced ? 0 : sin(5 * a + turn * 0.6) * m * 0.009);
      const r = mix(origin, target, unfold);
      const intensity = 0.34 + 0.58 * (0.5 + 0.5 * sin(a * 3.0 + u * 2.5 + turn * 0.45));
      const width = mix(
        seedSize * 0.0105,
        (0.38 + 0.58 * sin(u * Math.PI)) * min(2.15, m / 122),
        unfold,
      );
      pen.globalAlpha = mix(
        i < 144 ? 0.95 : 0,
        intensity * (practice ? 0.95 : 0.77),
        i < 144 ? step(0.1, 0.78, unfold) : step(0.12, 0.83, unfold),
      );
      pen.fillStyle = i % 5 === 1 ? "#ffbe53" : "#fff4cf";
      pen.beginPath();
      pen.ellipse(cos(a) * r, sin(a) * r, width * 1.58, width, a + u, 0, TAU);
      pen.fill();
    }
    pen.globalAlpha = 0.6 * step(0.6, 1, unfold);
    pen.lineWidth = 0.8;
    pen.strokeStyle = "#fff6d565";
    pen.beginPath();
    pen.arc(0, 0, R + 7, 0, TAU);
    pen.stroke();
    if (practice && unfold === 1) {
      const a = -Math.PI / 2,
        r = R + 7,
        angle = a + TAU * cycle;
      pen.strokeStyle = "#ffe3a0";
      pen.lineWidth = 1.4;
      pen.globalAlpha = 0.86;
      pen.beginPath();
      pen.arc(0, 0, r, a, angle);
      pen.stroke();
      pen.translate(-cx, -cy);
      pen.drawImage(starlight, cx + cos(angle) * r - 24, cy + sin(angle) * r - 24, 48, 48);
    }
    pen.restore();
    if (!reduced) {
      for (let i = 0; i < 50; i++) {
        const x = hash(i + 32) * W + cos(turn * 0.19 + i) * W * 0.034,
          y = (hash(i + 164) * 0.77 + 0.1) * H + sin(turn * 0.38 + i) * H * 0.055;
        if (Math.hypot(x - cx, y - cy) < R + 10) continue;
        const size = 5 + hash(i * 15) * 12;
        pen.globalAlpha = unfold * (0.51 + 0.41 * sin(i + turn * 1.37)) * (practice ? 0.39 : 0.77);
        pen.drawImage(starlight, x - size, y - size, size * 2, size * 2);
      }
      pen.globalAlpha = 1;
    }
  }

  // Additional practices use the same guide, pause handling and exit path.
  const guides = {
    stop: {
      title: "STOP",
      steps: [
        ["Stop", "Pause before you act."],
        ["Breathe", "Take a breath. Feel your feet on the ground."],
        ["Observe", "What are you feeling? What story are you telling yourself?"],
        ["Proceed", "Choose your next move."],
      ],
    },
    senses: {
      title: "Grounding",
      steps: [
        ["See", "Name five things you can see."],
        ["Hear", "Listen for four different sounds."],
        ["Feel", "Notice three things you can feel."],
        ["Smell", "Find two scents around you."],
        ["Taste", "Notice one taste in your mouth."],
      ],
    },
    body: {
      title: "Body scan",
      seconds: 5,
      steps: [
        ["Face", "Notice your forehead and jaw."],
        ["Neck", "Let your shoulders settle."],
        ["Chest", "Feel the rise and fall of your chest."],
        ["Belly", "Notice your belly as you breathe."],
        ["Hips", "Feel the support beneath you."],
        ["Legs", "Notice your thighs and calves."],
        ["Feet", "Feel the soles of your feet."],
      ],
    },
  };
  let position = 0,
    lastItem = "timer";
  const words = $("#words");
  function view(id, focus) {
    forest.dataset.view = id;
    for (const panel of ["practices", "during", "library", "durations", "stepper"])
      $("#" + panel).hidden = id !== panel;
    words.hidden = id === "library";
    words.toggleAttribute("data-guide", Boolean(practice?.steps));
    words.toggleAttribute("data-count", Boolean(practice?.duration));
    caption.setAttribute("aria-live", practice?.duration ? "off" : "polite");
    if (focus) $(focus).focus({ preventScroll: true });
    request();
  }
  function rest(complete = false) {
    practice = null;
    elapsed = 0;
    waiting = false;
    view("practices", complete ? ".choice" : null);
    note(
      complete ? "Practice complete" : "In the clearing",
      complete ? "Rest" : "Breathe",
      complete ? "Stay here as long as you like." : "Stay a while or choose a practice.",
    );
    if (complete) chime(true);
  }
  function library() {
    practice = null;
    elapsed = 0;
    waiting = false;
    view("library", '[data-start="' + lastItem + '"]');
  }
  function begin(item) {
    if (closing) return;
    practice = item;
    waiting = false;
    elapsed = 0;
    position = 0;
    breathLast = performance.now();
    if (item.steps && !item.seconds) {
      view("stepper", "#forward");
      showStep();
    } else {
      $("#hold").textContent = "Pause";
      view("during", "#hold");
    }
    chime(false);
  }
  function showStep() {
    const { steps, title } = practice;
    const [word, detail] = steps[position];
    note(title + " · " + (position + 1) + " / " + steps.length, word, detail);
    $("#previous").disabled = position === 0;
    $("#forward").textContent = position === steps.length - 1 ? "Finish" : "Next";
    request();
  }
  function finishEarly() {
    if (practice?.intervals) {
      rest();
      $(".choice").focus({ preventScroll: true });
    } else library();
  }
  function practiceFrame(now) {
    const dt = breathLast ? max(0, (now - breathLast) / 1000) : 0;
    breathLast = now;
    if (!waiting) {
      if (!reduced) petals += dt;
      if (practice) elapsed += dt;
    }
    let cycle = 0,
      amp = 0.53 + 0.34 * sin(petals * 0.78);
    if (practice?.duration) {
      const left = Math.ceil(practice.duration - elapsed);
      cycle = clamp(elapsed / practice.duration);
      if (left <= 0) rest(true);
      else
        note(
          "Meditation",
          waiting ? "Paused" : floor(left / 60) + ":" + String(left % 60).padStart(2, "0"),
          waiting ? "Resume when ready" : "Breathe at your own pace.",
        );
    } else if (practice?.steps) {
      const { steps, title, seconds } = practice;
      if (seconds) {
        position = floor(elapsed / seconds);
        cycle = clamp(elapsed / (seconds * steps.length));
        if (position >= steps.length) rest(true);
        else {
          const [word, detail] = steps[position];
          note(
            title + " · " + (position + 1) + " / " + steps.length,
            waiting ? "Paused" : word,
            waiting ? "Resume when ready" : detail,
          );
        }
      } else cycle = (position + 1) / steps.length;
    } else if (practice) {
      const { intervals, title, rounds: n } = practice,
        total = intervals.reduce((s, it) => s + it[1], 0);
      const round = floor(elapsed / total);
      if (round >= n) rest(true);
      else {
        let t = elapsed % total;
        cycle = t / total;
        for (const [word, seconds, from, to] of intervals) {
          if (t < seconds) {
            amp = mix(from, to, smooth(t / seconds));
            const heading = title + "  ·  " + (round + 1) + " / " + n;
            note(
              heading,
              waiting ? "Paused" : word,
              waiting ? "Resume when ready" : Math.ceil(seconds - t) + " s",
            );
            break;
          }
          t -= seconds;
        }
      }
    }
    const unfold = reduced
      ? 1
      : min(step(105, 1180, now - enteredAt), closing ? 1 - step(0, 880, now - exitingAt) : 1);
    petalFrame(amp, petals, cycle, unfold);
  }
  function openForest() {
    if (forest.open || closing) return;
    enteredAt = performance.now();
    breathLast = enteredAt;
    petals = 0;
    forest.style.setProperty("--origin", metrics().portalY + "px");
    rest();
    forest.showModal();
    forest.getBoundingClientRect();
    forest.classList.add("in");
    forest.querySelector(".return").focus({ preventScroll: true });
    updateSound();
    request();
  }
  function leave() {
    if (closing) return;
    exitingAt = performance.now();
    closing = true;
    practice = null;
    waiting = false;
    forest.classList.remove("in");
    updateSound();
    setTimeout(
      () => {
        forest.close();
        portal.focus({ preventScroll: true });
        closing = false;
        afterReturn();
        request();
      },
      reduced ? 0 : 1120,
    );
  }
  portal.onclick = openForest;
  forest.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  $(".return").onclick = leave;
  $$(".choice").forEach((b, i) => (b.onclick = () => begin(rhythms[i])));
  $("#more").onclick = library;
  $("#back").onclick = () => {
    rest();
    $("#more").focus({ preventScroll: true });
  };
  $("#all").onclick = library;
  $$("[data-start]").forEach(
    (button) =>
      (button.onclick = () => {
        lastItem = button.dataset.start;
        if (lastItem === "timer") {
          view("durations", "[data-minutes]");
          note("Meditation", "Stillness", "Choose a duration.");
        } else begin(guides[lastItem]);
      }),
  );
  $$("[data-minutes]").forEach(
    (button) => (button.onclick = () => begin({ duration: Number(button.dataset.minutes) * 60 })),
  );
  $("#previous").onclick = () => {
    if (position > 0) position--;
    showStep();
    if (!position) $("#forward").focus();
  };
  $("#forward").onclick = () => {
    if (++position === practice.steps.length) rest(true);
    else showStep();
  };
  $("#endSteps").onclick = finishEarly;
  $("#hold").onclick = () => {
    waiting = !waiting;
    $("#hold").textContent = waiting ? "Resume" : "Pause";
    breathLast = performance.now();
    request();
  };
  $("#end").onclick = finishEarly;
  document.addEventListener("visibilitychange", () => {
    resetClock();
    breathLast = 0;
    if (document.hidden && practice && !waiting && forest.dataset.view === "during")
      $("#hold").click();
    updateSound();
    request();
  });

  return {
    practiceFrame,
    get waiting() {
      return waiting;
    },
    get active() {
      return Boolean(practice) && !waiting && forest.dataset.view === "during";
    },
    get inside() {
      return forest.open && !closing;
    },
  };
}
