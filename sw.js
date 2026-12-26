/* Canvas 8.2 — cache only our own app's assets, never another site's caches. */
const CACHE='canvas-v1001-adaptive-paper';
const PREFIX='canvas-';
const ASSETS=[
  './world-forest.webp','./world-lunar.webp','./world-mountain.webp','./world-ocean.webp','./world-solar.webp','./world-woodland.webp',
  './','./index.html','./manifest.webmanifest','./icon.svg',
  './app-style.js','./app-style.css','./blueprint-glass.css','./blueprint-glass.js',
  './fonts/manrope-latin.woff2','./fonts/fraunces-latin.woff2','./fonts/space-grotesk-latin.woff2','./fonts/outfit-latin.woff2',
  './fonts/manrope-OFL.txt','./fonts/fraunces-OFL.txt','./fonts/space-grotesk-OFL.txt','./fonts/outfit-OFL.txt',
  './blueprint-reminders.mjs','./blueprint-cloud-backup.mjs','./sync/planner-sync.mjs','./sync/firebase-planner-store.mjs','./sync/planner-pilot.mjs',
  './sync/full-sync-merge.mjs','./sync/full-sync-codec.mjs','./sync/full-sync-store.mjs','./sync/full-sync-engine.mjs','./sync/full-sync-local.mjs','./sync/full-sync-ui.mjs',
  './drawing-archive.js','./blueprint-sheet.js','./blueprint-sheet.css','./v74.js','./v74.css','./polish.css','./v76.js','./v76.css',
  './v77.js','./v77.css','./polish-v81.css','./polish-v81.js',
  './polish-v82.css','./polish-v82.js','./fluid-navigation-v94.js','./fluid-navigation-v94.css','./ipad-v84.css','./ipad-v84.js','./video-v86.css','./video-v86.js','./week-events-v87.js','./week-events-v87.css','./ipad-polish-v88.css','./ipad-polish-v88.js','./device-workspace-v892.css','./device-workspace-v892.js','./pencilkit-entry-v92.js','./blueprint-notes-v93.css','./workspace-header-v98.css','./plan-layout-v910.css','./navigation-icons-v911.css','./notes-toolbar-v912.css','./today-compact-v915.css','./layout-habits-v916.css','./today-responsive-v917.css','./today-responsive-v917.js','./weekly-blueprint-v918.css','./weekly-blueprint-v918.js','./project-overview-v919.css','./project-overview-v919.js','./library-order-v923.css','./library-order-v923.js','./drag-preview-v950.js','./today-card-order-v950.js','./card-reorder-v950.css','./workflow-integration-v951.js','./workflow-integration-v951.css','./goal-habits-v927.css','./local-storage-health-v926.js','./notes-workspace-v928.css','./notes-workspace-v928.js','./pencilkit-inline-v936.js','./areas-v939.js','./areas-v939.css','./project-appearance-v964.js','./project-appearance-v964.css'
];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))
    .then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(
    names.filter(name=>name.startsWith(PREFIX)&&name!==CACHE)
      .map(name=>caches.delete(name))
  )).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  // Never fall back to a stale Firebase project configuration.
  if(new URL(request.url).pathname.endsWith('/firebase-client.json'))return;
  // Don't cache data downloads or requests from other GitHub Pages app paths.
  if(!new URL(request.url).pathname.startsWith(new URL(self.registration.scope).pathname))return;
  event.respondWith(fetch(request).then(response=>{
    if(response.ok){
      const copy=response.clone();
      caches.open(CACHE).then(cache=>cache.put(request,copy)).catch(()=>{});
    }
    return response;
  }).catch(async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(request);
    if(cached)return cached;
    // A missing JS/image file is NOT an HTML document.
    if(request.mode==='navigate')return (await cache.match('./index.html'))||Response.error();
    return Response.error();
  }));
});
