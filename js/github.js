/**
 * github.js — live "GitHub Projects" cards.
 *
 * Fills every [data-github-repos] block with the owner's public repos from
 * the GitHub API: image, name, description, meta and a "View repo" button.
 *
 *   data-user     GitHub account (required)
 *   data-limit    show only the N most recently updated repos (optional)
 *   data-exclude  comma-separated repo names to hide (optional)
 *
 * A repo is shown when it is not a fork, not archived and has a description,
 * so adding a description on GitHub makes a repo appear here.
 * Responses are cached in sessionStorage for an hour (GitHub allows 60
 * unauthenticated requests per hour per visitor).
 * Repo text is third-party data: it is only ever set with textContent.
 */
(function () {
    "use strict";

    const API = "https://api.github.com/users/";
    const CACHE_TTL = 60 * 60 * 1000;
    const TIMEOUT = 10000;
    const IMAGE_TIMEOUT = 8000;
    const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

    /* Optional local screenshots, keyed by repo name (otherwise GitHub's preview) */
    const IMAGE_OVERRIDES = {
        "Tunza-Waleti--ipt-project-": { src: "/assets/images/tunza%20waleti%20image.png", width: 1857, height: 1112 },
        jarvis: { src: "/assets/images/jarvis-wallpaper.png", width: 1400, height: 1050 }
    };

    /* Optional display names, keyed by repo name (otherwise derived from the name) */
    const NAME_OVERRIDES = {
        "Tunza-Waleti--ipt-project-": "Tunza Waleti",
        prnu_forensics: "PRNU Forensics",
        wizzy_inc: "Wizzy Inc",
        portguard: "PortGuard"
    };

    const blocks = document.querySelectorAll("[data-github-repos]");
    if (!blocks.length) return;

    const requests = {};

    function cacheKey(user) {
        return "github-repos:" + user;
    }

    function readCache(user) {
        try {
            const saved = JSON.parse(sessionStorage.getItem(cacheKey(user)));
            if (saved && Date.now() - saved.time < CACHE_TTL) return saved.repos;
        } catch (error) {
            /* storage blocked or corrupt: just fetch */
        }
        return null;
    }

    function writeCache(user, repos) {
        try {
            sessionStorage.setItem(cacheKey(user), JSON.stringify({ time: Date.now(), repos: repos }));
        } catch (error) {
            /* storage full or blocked: not important */
        }
    }

    /* Keep only the fields the cards use (smaller cache, less to trust) */
    function slim(repo) {
        return {
            name: String(repo.name || ""),
            description: repo.description ? String(repo.description) : "",
            url: String(repo.html_url || ""),
            homepage: repo.homepage ? String(repo.homepage) : "",
            language: repo.language ? String(repo.language) : "",
            stars: Number(repo.stargazers_count) || 0,
            pushed: String(repo.pushed_at || ""),
            fork: Boolean(repo.fork),
            archived: Boolean(repo.archived)
        };
    }

    function fetchRepos(user, fresh) {
        if (!fresh) {
            const cached = readCache(user);
            if (cached) return Promise.resolve(cached);
            if (requests[user]) return requests[user];
        }

        const controller = new AbortController();
        const timer = setTimeout(function () { controller.abort(); }, TIMEOUT);
        const url = API + encodeURIComponent(user) + "/repos?per_page=100&sort=pushed";

        requests[user] = fetch(url, {
            headers: { Accept: "application/vnd.github+json" },
            signal: controller.signal
        })
            .then(function (response) {
                if (!response.ok) throw new Error("GitHub responded " + response.status);
                return response.json();
            })
            .then(function (data) {
                if (!Array.isArray(data)) throw new Error("Unexpected GitHub response");
                const repos = data.map(slim);
                writeCache(user, repos);
                return repos;
            })
            .finally(function () {
                clearTimeout(timer);
                delete requests[user];
            });

        return requests[user];
    }

    function pickRepos(repos, exclude, limit) {
        const list = repos
            .filter(function (repo) {
                return !repo.fork && !repo.archived && repo.description.trim() && exclude.indexOf(repo.name) === -1;
            })
            .sort(function (a, b) {
                return Date.parse(b.pushed) - Date.parse(a.pushed);
            });
        return limit > 0 ? list.slice(0, limit) : list;
    }

    function displayName(name) {
        if (NAME_OVERRIDES[name]) return NAME_OVERRIDES[name];
        return name
            .replace(/[-_]+/g, " ")
            .trim()
            .replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
    }

    function isWebUrl(value) {
        try {
            const url = new URL(value);
            return url.protocol === "https:" || url.protocol === "http:";
        } catch (error) {
            return false;
        }
    }

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function icon(name) {
        const i = el("i", "uil " + name);
        i.setAttribute("aria-hidden", "true");
        return i;
    }

    function linkButton(href, label, variant, srText) {
        const a = el("a", "btn " + variant);
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.append(label + " ", icon("uil-external-link-alt"), el("span", "sr-only", " (" + srText + ", opens in a new tab)"));
        return a;
    }

    function metaItem(iconName, text) {
        const li = el("li", "repo-card__meta-item");
        li.append(icon(iconName), " " + text);
        return li;
    }

    /* Branded cover under every image: seen while it loads, kept if it fails */
    /* GitHub's preview service sometimes never answers: a hung image would keep
       the page "loading". Give it IMAGE_TIMEOUT once it may have started
       (lazy images only start loading then), else drop it and keep the cover. */
    const slowHandlers = new WeakMap();
    const imageObserver = "IntersectionObserver" in window
        ? new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                imageObserver.unobserve(entry.target);
                const img = entry.target;
                setTimeout(function () {
                    if (img.isConnected && !(img.complete && img.naturalWidth)) slowHandlers.get(img)();
                }, IMAGE_TIMEOUT);
            });
        }, { rootMargin: "2500px 0px" }) // about where Chrome starts lazy images
        : null;

    function watchSlowImage(img, onSlow) {
        if (!imageObserver) return;
        slowHandlers.set(img, onSlow);
        imageObserver.observe(img);
    }

    function buildCover(repo, name) {
        const cover = el("div", "repo-cover");
        cover.setAttribute("aria-hidden", "true");
        cover.append(icon("uil-github-alt repo-cover__icon"), el("span", "repo-cover__name", name));
        if (repo.language) cover.appendChild(el("span", "repo-cover__lang", repo.language));
        return cover;
    }

    function buildCard(user, repo) {
        const name = displayName(repo.name);
        const card = el("article", "card card--interactive project-card repo-card");

        const media = el("div", "project-card__media repo-card__media");
        const image = IMAGE_OVERRIDES[repo.name] || {
            src: "https://opengraph.githubassets.com/1/" + encodeURIComponent(user) + "/" + encodeURIComponent(repo.name),
            width: 1200,
            height: 600
        };
        const img = document.createElement("img");
        img.src = image.src;
        img.width = image.width;
        img.height = image.height;
        img.alt = name + " repository preview";
        img.loading = "lazy";
        img.decoding = "async";
        /* GitHub's preview service is slow and rate-limits bursts: if it fails,
           drop the image (and media.js's generic placeholder) to show the cover */
        function dropImage() {
            img.removeEventListener("error", dropImage);
            img.src = BLANK; // changing src is what cancels a hung download
            img.remove();
            media.classList.remove("img-fallback");
        }
        img.addEventListener("error", dropImage);
        media.append(buildCover(repo, name), img);
        if (!IMAGE_OVERRIDES[repo.name]) watchSlowImage(img, dropImage);

        const body = el("div", "project-card__body");
        const header = el("div", "project-card__header");
        const badge = el("span", "card__icon");
        badge.setAttribute("aria-hidden", "true");
        badge.appendChild(icon("uil-github-alt"));
        header.append(badge, el("h3", "project-card__title", name));

        const meta = el("ul", "repo-card__meta");
        meta.setAttribute("aria-label", "Repository details");
        if (repo.language) meta.appendChild(metaItem("uil-brackets-curly", repo.language));
        meta.appendChild(metaItem("uil-star", repo.stars + (repo.stars === 1 ? " star" : " stars")));
        const pushed = new Date(repo.pushed);
        if (!isNaN(pushed)) {
            meta.appendChild(metaItem("uil-clock", "Updated " +
                pushed.toLocaleDateString("en-GB", { month: "short", year: "numeric" })));
        }

        const footer = el("div", "project-card__footer actions actions--start");
        if (isWebUrl(repo.url)) footer.appendChild(linkButton(repo.url, "View repo", "btn--primary", name + " on GitHub"));
        if (repo.homepage && isWebUrl(repo.homepage)) {
            footer.appendChild(linkButton(repo.homepage, "Live site", "btn--ghost", name + " live site"));
        }

        body.append(header, el("p", "project-card__desc repo-card__desc", repo.description), meta, footer);
        card.append(media, body);
        return card;
    }

    function buildSkeleton() {
        const card = el("div", "card project-card repo-card repo-card--skeleton");
        card.setAttribute("aria-hidden", "true");
        const body = el("div", "project-card__body");
        body.append(
            el("span", "skeleton skeleton--title"),
            el("span", "skeleton skeleton--line"),
            el("span", "skeleton skeleton--line"),
            el("span", "skeleton skeleton--short")
        );
        card.append(el("div", "project-card__media skeleton"), body);
        return card;
    }

    function setStatus(status, type, text, onRetry) {
        status.textContent = "";
        status.className = "repos__status " + (type ? "notice notice--" + type : "sr-only");
        status.appendChild(el("span", type ? "notice__text" : "", text));
        if (onRetry) {
            const retry = el("button", "btn btn--secondary", "Try again");
            retry.type = "button";
            retry.addEventListener("click", onRetry);
            status.appendChild(retry);
        }
        status.hidden = false;
    }

    function init(block) {
        const user = block.dataset.user;
        const grid = block.querySelector("[data-repos-grid]");
        const status = block.querySelector("[data-repos-status]");
        if (!user || !grid || !status) return;

        const limit = parseInt(block.dataset.limit, 10) || 0;
        const exclude = (block.dataset.exclude || "").split(",").map(function (s) { return s.trim(); });

        function load(fresh) {
            grid.textContent = "";
            for (let i = 0; i < (limit || 3) && i < 3; i++) grid.appendChild(buildSkeleton());
            grid.setAttribute("aria-busy", "true");
            status.hidden = true;

            fetchRepos(user, fresh)
                .then(function (repos) {
                    const list = pickRepos(repos, exclude, limit);
                    grid.textContent = "";
                    if (!list.length) {
                        setStatus(status, "info", "No public projects to show yet. Check back soon.");
                        return;
                    }
                    list.forEach(function (repo) { grid.appendChild(buildCard(user, repo)); });
                    /* after "Try again" the button is gone: keep keyboard focus nearby */
                    if (fresh) grid.querySelector("a").focus();
                    setStatus(status, "", "Showing " + list.length + (list.length === 1 ? " project" : " projects") + " from GitHub.");
                })
                .catch(function () {
                    grid.textContent = "";
                    setStatus(status, "error", "Couldn't load projects from GitHub right now.", function () {
                        load(true);
                    });
                    if (fresh) status.querySelector("button").focus();
                })
                .finally(function () {
                    grid.removeAttribute("aria-busy");
                });
        }

        load(false);
    }

    blocks.forEach(init);
})();
