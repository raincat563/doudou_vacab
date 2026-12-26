/* 英语词汇背诵与随机测评系统 V1.2 PWA —— Service Worker
   cache-first 离线缓存站点外壳；用户导出的 PDF/备份走 Blob/分享，不经过这里缓存。 */
"use strict";

var CACHE_NAME = "vocab-pwa-v1.2.0";
var PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon.svg",
  "./icons/icon.svg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(PRECACHE_URLS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(names.map(function (name) {
          return name === CACHE_NAME ? Promise.resolve(false) : caches.delete(name);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url = new URL(request.url);
  // 只处理本站同源请求；跨源、blob:、data: 等一律放行不缓存
  if (url.origin !== self.location.origin) return;

  // 导航请求：优先缓存，离线时回退到 index.html
  if (request.mode === "navigate") {
    event.respondWith(
      caches.match("./index.html", { ignoreSearch: true })
        .then(function (cached) {
          if (cached) return cached;
          return fetch(request).catch(function () {
            return caches.match("./", { ignoreSearch: true });
          });
        })
    );
    return;
  }

  // 静态资源：cache-first，未命中则联网取并回填本站外壳文件
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        var isShellFile = PRECACHE_URLS.some(function (path) {
          return url.pathname.endsWith(path.replace("./", "/"));
        });
        if (response && response.ok && isShellFile) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
