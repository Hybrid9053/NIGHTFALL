/**
 * Minimal headless-Chrome driver over the Chrome DevTools Protocol (Node's built-in WebSocket).
 * Used to test real-browser (JavaScript) behaviour such as inline form errors, without adding
 * Playwright as a dependency. Chrome binary: $CHROME_PATH or google-chrome / chromium on PATH.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

export class Browser {
  private ws!: WebSocket;
  private id = 0;
  private pending = new Map<number, Pending>();
  private constructor(
    private proc: ChildProcess,
    private dir: string,
  ) {}

  static async launch(): Promise<Browser> {
    const bin = process.env.CHROME_PATH ?? "google-chrome";
    const dir = mkdtempSync(join(tmpdir(), "nf-chrome-"));
    const proc = spawn(bin, ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "about:blank"], {
      stdio: "ignore",
    });
    let port = "";
    for (let i = 0; i < 100 && !port; i++) {
      await sleep(100);
      try {
        port = readFileSync(join(dir, "DevToolsActivePort"), "utf8").split("\n")[0];
      } catch {
        /* not ready yet */
      }
    }
    if (!port) throw new Error(`Chrome did not start (${bin})`);
    const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Array<{ type: string; webSocketDebuggerUrl: string }>;
    const page = targets.find((t) => t.type === "page")!;
    const b = new Browser(proc, dir);
    b.ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      b.ws.onopen = res;
      b.ws.onerror = rej;
    });
    b.ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: unknown; error?: { message: string } };
      if (msg.id && b.pending.has(msg.id)) {
        const p = b.pending.get(msg.id)!;
        b.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      }
    };
    await b.send("Page.enable");
    await b.send("Runtime.enable");
    return b;
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  async eval<T = unknown>(expression: string): Promise<T> {
    const r = (await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })) as {
      result: { value: T };
      exceptionDetails?: { text: string };
    };
    if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.text}`);
    return r.result.value;
  }

  async goto(url: string) {
    await this.send("Page.navigate", { url });
    await this.waitFor("document.readyState === 'complete'");
  }

  async waitFor(condition: string, timeout = 10_000): Promise<void> {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await this.eval<boolean>(`(() => { try { return !!(${condition}); } catch { return false } })()`).catch(() => false)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for: ${condition}`);
  }

  /** Wait until the hydrated form exists, then set field values (uncontrolled inputs). */
  async fill(fields: Record<string, string>) {
    for (const [name, value] of Object.entries(fields)) {
      // Wait for React hydration (props attached), otherwise a submit would be a native no-JS post.
      await this.waitFor(`Object.keys(document.querySelector('[name="${name}"]') ?? {}).some((k) => k.startsWith("__reactProps"))`);
      await this.eval(`(() => {
        const el = document.querySelector('[name="${name}"]');
        const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
    }
  }

  async clickSubmit(containingField: string) {
    await this.eval(`document.querySelector('[name="${containingField}"]').form.requestSubmit()`);
  }

  text(): Promise<string> {
    return this.eval<string>("document.body.innerText");
  }

  url(): Promise<string> {
    return this.eval<string>("location.pathname + location.search");
  }

  /** Copy cookies from a test cookie jar (same host). */
  async setCookies(cookies: Map<string, string>, url: string) {
    for (const [name, value] of cookies) await this.send("Network.setCookie", { name, value, url });
  }

  async close() {
    try {
      this.ws.close();
    } catch {
      /* ignore */
    }
    this.proc.kill("SIGKILL");
    await sleep(200);
    rmSync(this.dir, { recursive: true, force: true });
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
