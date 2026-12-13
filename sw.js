const CACHE_NAME = "collector-v2.4.0";
const STATIC_ASSETS = [
	"./",
	"./index.html",
	"./css/style.css",
	"./js/main.js",
	"./js/sw-update.js",
	"./js/push.js",
	"./manifest.json",
	"./assets/opengraph/icon-192.png",
	"./assets/opengraph/icon-512-maskable.png",
	"./assets/opengraph/icon-512.png",
	"./assets/opengraph/logo.png",
	"./assets/icons/arrows-clockwise.svg",
	"./assets/icons/calendar-blank.svg",
	"./assets/icons/caret-left.svg",
	"./assets/icons/caret-right.svg",
	"./assets/icons/check-circle.svg",
	"./assets/icons/clock-counter-clockwise.svg",
	"./assets/icons/cloud-check.svg",
	"./assets/icons/cloud-slash.svg",
	"./assets/icons/coins.svg",
	"./assets/icons/copy-simple.svg",
	"./assets/icons/eye-slash.svg",
	"./assets/icons/eye.svg",
	"./assets/icons/gear-six.svg",
	"./assets/icons/house.svg",
	"./assets/icons/link-simple.svg",
	"./assets/icons/lock-simple.svg",
	"./assets/icons/magnifying-glass.svg",
	"./assets/icons/moon.svg",
	"./assets/icons/paper-plane-tilt.svg",
	"./assets/icons/pencil-simple.svg",
	"./assets/icons/plus.svg",
	"./assets/icons/receipt.svg",
	"./assets/icons/sign-out.svg",
	"./assets/icons/sun.svg",
	"./assets/icons/trash.svg",
	"./assets/icons/trophy.svg",
	"./assets/icons/user-circle.svg",
	"./assets/icons/users-three.svg",
	"./assets/icons/warning-circle.svg",
	"./assets/icons/x.svg",
	"./typography/Outfit-Bold.woff2",
	"./typography/Outfit-Regular.woff2",
	"./typography/Outfit-SemiBold.woff2",
];

// Core files needed to render the app: if these fail, the install fails
const CORE_ASSETS = STATIC_ASSETS.slice(0, 7);

// Install
self.addEventListener("install", (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE_NAME);
			// Skip the HTTP cache so a new version never stores old files
			const fresh = (url) => new Request(url, { cache: "reload" });
			await cache.addAll(CORE_ASSETS.map(fresh));

			// The rest is best effort, one missing file must not block the update
			await Promise.allSettled(
				STATIC_ASSETS.slice(CORE_ASSETS.length).map((url) => cache.add(fresh(url))),
			);
		})(),
	);
});

// The page asks the waiting version to take over
self.addEventListener("message", (event) => {
	if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

// Activate
self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
			)
			.then(() => self.clients.claim()),
	);
});

// Fetch (cache-first for the app files, the API is never cached)
self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);

	if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

	// Read only from this version's cache, never from an older one
	event.respondWith(
		caches.open(CACHE_NAME).then(async (cache) => {
			const cached = await cache.match(event.request);
			if (cached) return cached;
			return fetch(event.request).catch(() => {
				if (event.request.mode === "navigate") return cache.match("./index.html");
				return Response.error();
			});
		}),
	);
});

// Web push: the server sends the premium notice and the app only shows it
self.addEventListener("push", (event) => {
	let data = {};
	try {
		data = event.data?.json() ?? {};
	} catch {
		data = {};
	}

	event.waitUntil(
		self.registration.showNotification(data.title || "Collector", {
			body: data.body,
			tag: data.tag,
			renotify: Boolean(data.tag),
			icon: "./assets/opengraph/icon-192.png",
			badge: "./assets/opengraph/icon-192.png",
		}),
	);
});

self.addEventListener("notificationclick", (event) => {
	event.notification.close();

	event.waitUntil(
		(async () => {
			const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
			if (windows.length > 0) await windows[0].focus();
			else await clients.openWindow(self.registration.scope);
		})(),
	);
});
