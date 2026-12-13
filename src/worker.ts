const ch2: Record<string, string> = {};

export default <T>(c: string, id: number, msg: unknown, cb: (err: Error, msg: T) => void) => {
  const w = new Worker(ch2[id] ||= URL.createObjectURL(
    new Blob([
      c + ';addEventListener("error",function(e){e.preventDefault();e=e.error;postMessage({$e$:[e.message,e.code,e.stack]})})'
    ], { type: 'text/javascript' })
  ));
  w.onmessage = e => {
    const d = e.data, ed = d.$e$;
    if (ed) {
      const err = new Error(ed[0]) as Error & { code: number };
      err['code'] = ed[1];
      err.stack = ed[2];
      cb(err, null);
    } else cb(null, d);
  }
  // fires when the worker cannot run at all, e.g. under a CSP without worker-src blob:
  let done = false;
  w.onerror = e => {
    e.preventDefault();
    if (!done) cb(new Error('worker failed to start: ' + ((e as ErrorEvent).message || 'blocked or unavailable')), null);
  }
  w.postMessage(msg);
  // error events queued before terminate() still fire, but must not reach the callback
  w.terminate = () => {
    done = true;
    Worker.prototype.terminate.call(w);
  }
  return w;
}