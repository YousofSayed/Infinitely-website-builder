/**
 * Infinitely Studio canvas benchmark harness.
 *
 * This is intended for development/profiling only.
 * It generates synthetic heavy pages and measures frame timing,
 * long tasks and memory where available.
 */

const round = (value, digits = 2) =>
  Number.isFinite(value) ? Number(value.toFixed(digits)) : null;

class FrameMeter {
  constructor(win) {
    this.win = win || window;
    this.durations = [];
    this.longTasks = [];
    this.running = false;
    this.raf = 0;
    this.observer = null;
  }

  start() {
    this.running = true;
    this.durations = [];
    this.longTasks = [];

    let last = null;

    const loop = (now) => {
      if (!this.running) return;

      if (last != null) {
        this.durations.push(now - last);
      }

      last = now;
      this.raf = this.win.requestAnimationFrame(loop);
    };

    this.raf = this.win.requestAnimationFrame(loop);

    try {
      this.observer = new this.win.PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.longTasks.push({
            name: entry.name,
            startTime: entry.startTime,
            duration: entry.duration,
          });
        }
      });

      this.observer.observe({ entryTypes: ["longtask"] });
    } catch {
      this.observer = null;
    }
  }

  stop() {
    this.running = false;

    if (this.raf && this.win.cancelAnimationFrame) {
      this.win.cancelAnimationFrame(this.raf);
    }

    if (this.observer) {
      try {
        this.observer.disconnect();
      } catch {
        // Ignore observer failures.
      }
    }

    return this.compute();
  }

  compute() {
    const durations = this.durations;

    if (!durations.length) {
      return {
        frames: 0,
        avgFps: null,
        onePercentLowFps: null,
        droppedFrames: 0,
        worstFrames: 0,
        longTasks: this.longTasks.length,
        longTaskTotalMs: 0,
        maxLongTaskMs: 0,
        jsHeapUsedMB: null,
      };
    }

    const total = durations.reduce((sum, value) => sum + value, 0);
    const avgFrameMs = total / durations.length;
    const avgFps = 1000 / avgFrameMs;

    const sorted = [...durations].sort((a, b) => a - b);
    const p99Index = Math.min(
      sorted.length - 1,
      Math.floor(sorted.length * 0.99)
    );

    const p99FrameMs = sorted[p99Index];
    const onePercentLowFps = 1000 / p99FrameMs;

    const droppedFrames = durations.filter((value) => value > 33.4).length;
    const worstFrames = durations.filter((value) => value > 100).length;

    const longTaskTotalMs = this.longTasks.reduce(
      (sum, task) => sum + task.duration,
      0
    );

    const maxLongTaskMs = this.longTasks.length
      ? Math.max(...this.longTasks.map((task) => task.duration))
      : 0;

    const memory = this.win.performance?.memory;

    return {
      frames: durations.length,
      avgFps: round(avgFps),
      onePercentLowFps: round(onePercentLowFps),
      droppedFrames,
      worstFrames,
      longTasks: this.longTasks.length,
      longTaskTotalMs: round(longTaskTotalMs),
      maxLongTaskMs: round(maxLongTaskMs),
      jsHeapUsedMB: memory
        ? round(memory.usedJSHeapSize / 1048576)
        : null,
    };
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nextFrame(win) {
  return new Promise((resolve) => {
    win.requestAnimationFrame(() => resolve());
  });
}

async function simulateScroll(
  win,
  { duration = 3000, direction = "down" } = {}
) {
  const doc = win.document;

  const maxScroll = Math.max(
    1,
    doc.documentElement.scrollHeight - win.innerHeight
  );

  const steps = Math.max(1, Math.floor(duration / 16));

  for (let i = 0; i <= steps; i += 1) {
    const progress = i / steps;

    const y =
      direction === "down"
        ? progress * maxScroll
        : (1 - progress) * maxScroll;

    win.scrollTo(0, y);

    await nextFrame(win);
  }
}

function injectBenchmarkStyles(canvasDoc) {
  if (!canvasDoc || !canvasDoc.head) return;

  if (canvasDoc.querySelector("style[data-inf-bench]")) return;

  const style = canvasDoc.createElement("style");
  style.dataset.infBench = "true";

  style.textContent = `
    @keyframes infBenchFloat {
      0% { transform: translateY(0px); }
      50% { transform: translateY(8px); }
      100% { transform: translateY(0px); }
    }

    @keyframes infBenchPulse {
      0% { opacity: 0.85; }
      50% { opacity: 1; }
      100% { opacity: 0.85; }
    }

    .inf-bench-card {
      border-radius: 12px;
      padding: 16px;
      background: linear-gradient(135deg, #0f172a, #1e293b);
      color: white;
      min-height: 120px;
    }

    .inf-bench-anim {
      animation:
        infBenchFloat 1.8s ease-in-out infinite,
        infBenchPulse 2.4s ease-in-out infinite;
    }

    .inf-bench-effect {
      box-shadow:
        0 20px 60px rgba(0, 0, 0, 0.45),
        0 0 20px rgba(37, 99, 235, 0.45),
        inset 0 0 12px rgba(255, 255, 255, 0.08);
    }
  `;

  canvasDoc.head.appendChild(style);
}

function cardHtml(index, className) {
  return `
    <div class="inf-bench-card ${className}">
      <h3>Card ${index}</h3>
      <p>Benchmark card content for Infinitely Studio performance testing.</p>
      <span>span-a-${index}</span>
      <span>span-b-${index}</span>
      <span>span-c-${index}</span>
    </div>
  `;
}

function buildScenarioHtml(scenario = "dom", count = 1000) {
  /*
    Each card has approximately 6 elements:
    div, h3, p, span, span, span
  */
  const elementsPerCard = 6;
  const cards = Math.max(1, Math.ceil(count / elementsPerCard));

  const className =
    scenario === "animations"
      ? "inf-bench-anim"
      : scenario === "effects"
        ? "inf-bench-effect"
        : scenario === "combined"
          ? "inf-bench-anim inf-bench-effect"
          : "";

  const items = [];

  for (let i = 0; i < cards; i += 1) {
    items.push(cardHtml(i, className));
  }

  return `
    <section
      class="inf-bench-grid"
      style="display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; padding: 24px;"
    >
      ${items.join("")}
    </section>
  `;
}

export function installInfPerfBenchmark(editor) {
  if (!editor || editor.__infPerfBenchmarkInstalled) return;

  editor.__infPerfBenchmarkInstalled = true;

  function hasCommand(name) {
    try {
      return Boolean(editor.Commands?.get?.(name));
    } catch {
      return false;
    }
  }

  if (!editor.Commands) return;

  if (!hasCommand("inf:perf:generate-scenario")) {
    editor.Commands.add("inf:perf:generate-scenario", {
      run: (ed, sender, opts = {}) => {
        const scenario = opts.scenario || "dom";
        const count = Number(opts.count) || 1000;

        const canvasDoc = ed.Canvas?.getDocument?.();
        const wrapper = ed.getWrapper?.();

        if (!canvasDoc || !wrapper) {
          console.warn("[inf-perf] Canvas is not ready.");
          return;
        }

        injectBenchmarkStyles(canvasDoc);

        const html = buildScenarioHtml(scenario, count);

        try {
          wrapper.append(html);
        } catch {
          try {
            ed.addComponents(html);
          } catch (error) {
            console.error("[inf-perf] Could not generate benchmark page.", error);
          }
        }

        console.info(
          `[inf-perf] Generated scenario "${scenario}" with approximately ${count} elements.`
        );
      },
    });
  }

  if (!hasCommand("inf:perf:benchmark-current")) {
    editor.Commands.add("inf:perf:benchmark-current", {
      run: async (ed, sender, opts = {}) => {
        const win = ed.Canvas?.getWindow?.();

        if (!win) {
          console.warn("[inf-perf] Canvas window is not ready.");
          return null;
        }

        const duration = Number(opts.duration) || 3000;
        const direction = opts.direction || "down";
        const shouldScroll = opts.scroll !== false;

        const meter = new FrameMeter(win);

        meter.start();

        if (shouldScroll) {
          await simulateScroll(win, { duration, direction });
        } else {
          await sleep(duration);
        }

        const results = meter.stop();

        console.info("[inf-perf] Benchmark results:");
        console.table(results);

        return results;
      },
    });
  }

  if (!hasCommand("inf:perf:benchmark-generated-scenario")) {
    editor.Commands.add("inf:perf:benchmark-generated-scenario", {
      run: async (ed, sender, opts = {}) => {
        ed.runCommand("inf:perf:generate-scenario", opts);

        await sleep(500);

        const results = await ed.runCommand(
          "inf:perf:benchmark-current",
          opts
        );

        return results;
      },
    });
  }
}