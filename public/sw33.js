// Keep match requests, voice, account data and versioned game files on the network.
// Only provide an offline page when the navigation itself fails.
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).origin!==self.location.origin)return
 event.respondWith(fetch(event.request).catch(()=>new Response(
  `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DDay Judgement</title>
  <style>body{background:#0a1118;color:#eee;margin:0;text-align:center;display:grid;place-content:center;min-height:100vh;font:16px system-ui;padding:0 20px}h1{color:#f5d599;font-family:Georgia}button{margin:12px auto;font:inherit;background:#eab961;color:#191109;padding:10px 26px;border:0;border-radius:4px}</style>
  <h1>DDay Judgement</h1><p>Không thể kết nối máy chủ. Kiểm tra mạng rồi thử lại.</p><button onclick="location.reload()">Thử lại</button></html>`,
  {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'},status:503}
 )))
})
